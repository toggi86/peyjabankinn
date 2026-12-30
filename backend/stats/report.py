"""Reads the players' statistics from IHF's "Match Team Statistics" report, a PDF with a table for each team."""
import re
from datetime import datetime, timedelta, timezone as dt_timezone

import pdfplumber
from django.db import transaction

from api.livescore import _is_team
from api.models import Game
from stats.models import PlayerStat

TITLE = re.compile(r"Match Team Statistics\s+(.+?)\s+\d+\s*-\s*\d+\s+(.+?)\s+(\d{1,2}\.\d{1,2}\.\d{4})")
PLAYER_COLUMNS = ["Tot.", "%", "9m", "6m", "Wing", "7m", "FB", "Brk.", "LD", "As.", "PC",
                  "E7", "E2", "TF", "St.", "C7", "Blk", "YC", "2m", "R", "B"]
KEEPER_COLUMNS = ["Tot.", "%", "9m", "6m", "Wing", "7m", "FB", "Brk.", "LD"]


class ReportError(Exception):
    """code is shown to staff in their own language."""

    def __init__(self, code):
        super().__init__(code)
        self.code = code


def _lines(page):
    lines = []
    for word in sorted(page.extract_words(x_tolerance=1.5), key=lambda w: w["top"]):
        if lines and word["top"] - lines[-1][0]["top"] < 3:
            lines[-1].append(word)
        else:
            lines.append([word])
    return [sorted(line, key=lambda w: w["x0"]) for line in lines]


def _center(word):
    return (word["x0"] + word["x1"]) / 2


def _name(words):
    """"ELÍSSON Bjarki Már" is "Bjarki Már Elísson"."""
    surname = []
    while words and words[0] == words[0].upper():
        surname.append(words.pop(0))
    return " ".join(words + [word.title() for word in surname])


def _header(line, names):
    """The centre of each column, or None if this is not the header."""
    texts = [w["text"] for w in line]
    if "Surname" not in texts or "Tot." not in texts:
        return None
    columns = [w for w in line if w["x0"] >= line[texts.index("Tot.")]["x0"]]
    if [w["text"] for w in columns][:len(names)] != names:
        raise ReportError("unknown_format")
    return {name: _center(word) for name, word in zip(names, columns)}


def _row(line, header):
    """(number, name, values by column). Every value is centred under its header."""
    first = header["Tot."] - 14
    left = [w["text"] for w in line if w["x1"] < first]
    right = [w for w in line if w["x1"] >= first]
    values = {}
    for word in right:
        if ":" in word["text"]:
            values["TP"] = word["text"]
            continue
        column = min(header, key=lambda name: abs(header[name] - _center(word)))
        if abs(header[column] - _center(word)) > 8:
            raise ReportError("unknown_format")
        values[column] = word["text"]
    if left and left[-1] == "S":  # in the starting line-up
        left.pop()
    number = int(left.pop(0)) if left and left[0].isdigit() else None
    return number, left, values


def _pair(text):
    made, _, total = (text or "0/0").partition("/")
    return int(made), int(total or 0)


def _count(values, column):
    return int(values.get(column) or 0)


def _table(lines, names):
    """The rows below the header, and the rows for the bench and the total."""
    header, rows, bench = None, [], {}
    for line in lines:
        if header is None:
            header = _header(line, names)
            continue
        number, left, values = _row(line, header)
        if number is not None:
            rows.append((number, _name(left), values))
        elif left[:1] == ["Team"]:
            bench = values
        elif left and left[0] in ("TOTAL", "UKUPNO"):
            return rows, bench, values
        else:
            break
    raise ReportError("unknown_format")


def _team(lines):
    """(team name, players) from one page."""
    starts = [i for i, line in enumerate(lines) if "Surname" in [w["text"] for w in line]]
    players_line = next(
        (i for i, line in enumerate(lines) if [w["text"] for w in line][:2] == ["Players", "Goals"]), None
    )
    if len(starts) != 2 or not players_line:
        raise ReportError("unknown_format")
    team = " ".join(w["text"] for w in lines[players_line - 1])
    rows, bench, total = _table(lines[starts[0]:starts[1]], PLAYER_COLUMNS)
    keeper_rows, _, keeper_total = _table(lines[starts[1]:], KEEPER_COLUMNS)

    players = {}
    for number, name, values in rows:
        goals, shots = _pair(values.get("Tot."))
        players[number] = {
            "name": name, "number": number, "goals": goals, "shots": shots,
            "saves": 0, "shots_faced": 0, "penalty_saves": 0,
            "suspensions": _count(values, "2m"), "red_card": _count(values, "R") > 0,
            "played": bool(values),
        }
    for number, _, values in keeper_rows:
        if number not in players:
            raise ReportError("unknown_format")
        saves, faced = _pair(values.get("Tot."))
        players[number].update(saves=saves, shots_faced=faced, penalty_saves=_pair(values.get("7m"))[0])
        players[number]["played"] |= bool(values)

    # The report's own totals show whether every number was read from the right column
    def add(field):
        return sum(p[field] for p in players.values())

    read = (add("goals"), add("shots"), add("suspensions") + _count(bench, "2m"),
            add("red_card") + _count(bench, "R"), add("saves"), add("shots_faced"), add("penalty_saves"))
    expected = (*_pair(total.get("Tot.")), _count(total, "2m"), _count(total, "R"),
                *_pair(keeper_total.get("Tot.")), _pair(keeper_total.get("7m"))[0])
    if read != expected:
        raise ReportError("totals_differ")
    return team, [
        {k: v for k, v in p.items() if k != "played"} for p in players.values() if p["played"]
    ]


def read_report(file):
    """Returns {"home", "away", "date", "teams": {team name: players}}."""
    try:
        with pdfplumber.open(file) as pdf:
            pages = [_lines(page) for page in pdf.pages[:8]]
    except Exception as e:  # pdfminer has many of its own
        raise ReportError("not_a_report") from e
    text = "\n".join(" ".join(w["text"] for w in line) for line in (pages[0] if pages else []))
    title = TITLE.search(text)
    if not title:
        raise ReportError("not_a_report")
    teams = {}
    for lines in pages:
        if any("Surname" in [w["text"] for w in line] for line in lines):
            name, players = _team(lines)
            teams[name] = players
    if set(teams) != {title[1], title[2]}:
        raise ReportError("unknown_format")
    return {
        "home": title[1], "away": title[2],
        "date": datetime.strptime(title[3], "%d.%m.%Y").replace(tzinfo=dt_timezone.utc),
        "teams": teams,
    }


def _find_game(report):
    # The report has local time, so the day can differ by one
    day = report["date"]
    games = Game.objects.filter(
        match_date__gte=day - timedelta(days=1), match_date__lt=day + timedelta(days=2)
    ).select_related("team_home", "team_away", "competition")
    for game in games:
        for home, away in ((game.team_home, game.team_away), (game.team_away, game.team_home)):
            if _is_team(home, report["home"]) and _is_team(away, report["away"]):
                return game, {report["home"]: home, report["away"]: away}
    raise ReportError("match_not_found")


@transaction.atomic
def save_report(file):
    """Saves the players' statistics of one match, in place of what was there. Returns the match."""
    report = read_report(file)
    game, teams = _find_game(report)
    PlayerStat.objects.filter(game=game).delete()
    PlayerStat.objects.bulk_create(
        PlayerStat(game=game, team=teams[name], **player)
        for name, players in report["teams"].items() for player in players
    )
    return game
