from io import BytesIO
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase

from api.tests import ApiTestCase
from stats.models import PlayerStat
from stats.report import KEEPER_COLUMNS, PLAYER_COLUMNS, ReportError, read_report

X = {name: 170 + 17 * i for i, name in enumerate(PLAYER_COLUMNS)}


class FakePage:
    """A report page with every value centred under its header, as in the real one."""

    def __init__(self, *lines):
        self.words = []
        for i, (text, values) in enumerate(lines):
            x = 20
            for word in text.split():
                self.add(word, x, x + 5, i)
                x += 7
            for column, value in values.items():
                self.add(value, X[column] - 5, X[column] + 5, i)

    def add(self, text, x0, x1, line):
        self.words.append({"text": text, "x0": x0, "x1": x1, "top": 10 * line})

    def extract_words(self, **kwargs):
        return self.words


def page(team, suspensions="2"):
    return FakePage(
        ("Match Team Statistics Iceland 9 - 5 Japan 15.1.2027. 18:00", {}),
        (team, {}),
        ("Players Goals / shots", {}),
        ("# Surname and name S", {name: name for name in PLAYER_COLUMNS}),
        ("1 HALLGRIMSSON Viktor Gísli S", {}),
        ("4 PÁLMARSSON Aron", {"Tot.": "7/9", "%": "78", "2m": "1"}),
        ("9 VAN DER BERG Jan", {"Tot.": "2/2", "2m": "1", "R": "1"}),
        ("30 ÓNOTAÐUR Jón", {}),
        ("Team / bench", {}),
        ("TOTAL", {"Tot.": "9/11", "2m": suspensions, "R": "1", "B": "0"}),
        ("Goalkeepers", {}),
        ("#. Surname and name", {name: name for name in KEEPER_COLUMNS}),
        ("1 HALLGRIMSSON Viktor Gísli", {"Tot.": "11/16", "7m": "2/3"}),
        ("TOTAL", {"Tot.": "11/16", "7m": "2/3"}),
    )


def pdf(*pages):
    mock = patch("stats.report.pdfplumber.open")
    mock.start().return_value.__enter__.return_value.pages = pages
    return mock


class ReadReportTests(SimpleTestCase):
    def read(self, *pages):
        mock = pdf(*pages)
        self.addCleanup(mock.stop)
        return read_report(BytesIO())

    def test_players_and_goalkeepers(self):
        report = self.read(page("Iceland"), page("Japan"))
        self.assertEqual((report["home"], report["away"], report["date"].day), ("Iceland", "Japan", 15))
        # Not the one who never played
        self.assertEqual(report["teams"]["Iceland"], [
            {"name": "Viktor Gísli Hallgrimsson", "number": 1, "goals": 0, "shots": 0, "saves": 11,
             "shots_faced": 16, "penalty_saves": 2, "suspensions": 0, "red_card": False},
            {"name": "Aron Pálmarsson", "number": 4, "goals": 7, "shots": 9, "saves": 0,
             "shots_faced": 0, "penalty_saves": 0, "suspensions": 1, "red_card": False},
            {"name": "Jan Van Der Berg", "number": 9, "goals": 2, "shots": 2, "saves": 0,
             "shots_faced": 0, "penalty_saves": 0, "suspensions": 1, "red_card": True},
        ])

    def test_totals_must_match(self):
        with self.assertRaisesMessage(ReportError, "totals_differ"):
            self.read(page("Iceland"), page("Japan", suspensions="3"))

    def test_other_files_are_refused(self):
        with self.assertRaisesMessage(ReportError, "not_a_report"):
            read_report(BytesIO(b"hello"))


class UploadReportTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.match = self.game(self.past, 0)
        self.report = {
            "home": "Japan", "away": "Iceland",  # the other way around than in the game
            "date": self.match.match_date.replace(hour=0, minute=0),
            "teams": {"Iceland": [{"name": "Aron", "goals": 7}], "Japan": [{"name": "Yoshida", "goals": 5}]},
        }
        self.client.force_authenticate(self.staff)

    def upload(self):
        with patch("stats.report.read_report", return_value=self.report):
            return self.client.post("/api/match-reports/", {"file": SimpleUploadedFile("r.pdf", b"x")})

    def test_replaces_what_was_there(self):
        for _ in range(2):
            self.assertEqual(self.upload().status_code, 200)
        self.assertEqual(
            sorted(PlayerStat.objects.values_list("game", "team__name", "name", "goals")),
            [(self.match.id, "Iceland", "Aron", 7), (self.match.id, "Japan", "Yoshida", 5)],
        )

    def test_unknown_match(self):
        self.report["home"] = "Norway"
        response = self.upload()
        self.assertEqual((response.status_code, response.data), (400, {"error": "match_not_found"}))

    def test_only_staff(self):
        self.client.force_authenticate(self.user)
        self.assertEqual(self.upload().status_code, 403)
