import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { format, parseISO } from "date-fns";
import { is, enGB } from "date-fns/locale";
import api from "../api/client";
import Flag from "../components/Flag";
import LiveScore from "../components/LiveScore";
import TeamLink from "../components/TeamLink";
import { useCompetition } from "../context/CompetitionContext";
import { byKickoff } from "../utils/live";
import { getStandings } from "../utils/standings";

// The narrowest phones only have room for matches, goal difference and points
const WIDE = "hidden min-[360px]:table-cell";
const COLUMNS = [
  { key: "played" },
  { key: "won", className: WIDE },
  { key: "drawn", className: WIDE },
  { key: "lost", className: WIDE },
  { key: "goals", className: "hidden sm:table-cell" },
  { key: "difference" },
  { key: "points" },
];

const CELLS = {
  goals: (row) => `${row.scored}:${row.conceded}`,
  difference: ({ scored, conceded }) =>
    scored > conceded ? `+${scored - conceded}` : `${scored - conceded}`.replace("-", "−"),
  points: (row) => <strong className="text-base text-blue-600">{row.points}</strong>,
};

function GroupTable({ title, rows, advance }) {
  const { t } = useTranslation();
  const started = rows.some((row) => row.played > 0);
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <table className="w-full border-collapse text-sm tabular-nums">
        <caption className="bg-blue-600 px-3 py-2 text-left text-base font-bold text-white">{title}</caption>
        <thead className="bg-blue-50 text-xs text-gray-700">
          <tr>
            <th scope="col" className="w-9 py-1.5">
              <span className="sr-only">{t("standings.position")}</span>
            </th>
            <th scope="col" className="py-1.5 text-left">{t("standings.team")}</th>
            {COLUMNS.map(({ key, className = "" }) => (
              <th key={key} scope="col" className={`px-1 py-1.5 text-center last:pr-3 sm:px-2 ${className}`}>
                <abbr title={t(`standings.${key}`)} className="no-underline">{t(`standings.${key}Short`)}</abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.team.name} className="border-t border-gray-200">
              <td className="py-2 text-center">
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                    started && i < advance ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-700"
                  }`}
                >
                  {i + 1}
                </span>
              </td>
              <th scope="row" className="py-2 text-left font-semibold text-gray-900">
                <span className="flex items-center gap-2">
                  <Flag team={row.team} size="sm" />
                  <TeamLink team={row.team} className="min-w-0 break-words py-1 leading-tight" />
                  {row.live && (
                    <span
                      role="img"
                      aria-label={t("live.now")}
                      title={t("live.now")}
                      className="h-2 w-2 shrink-0 rounded-full bg-red-600 motion-safe:animate-pulse"
                    />
                  )}
                </span>
              </th>
              {COLUMNS.map(({ key, className = "" }) => (
                <td key={key} className={`whitespace-nowrap px-1 py-2 text-center last:pr-3 sm:px-2 ${className}`}>
                  {CELLS[key]?.(row) ?? row[key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function KnockoutMatch({ match, locale }) {
  const finished = match.score_home != null && match.score_away != null;
  const sides = [
    { team: match.team_home, score: match.score_home, won: finished && match.score_home > match.score_away },
    { team: match.team_away, score: match.score_away, won: finished && match.score_away > match.score_home },
  ];
  return (
    <li className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
      <div className="mb-2 flex min-h-6 items-center justify-between gap-3 text-sm text-gray-600">
        <span>
          {format(parseISO(match.match_date), "d. MMMM HH:mm", { locale })}
          {match.group && ` · ${match.group}`}
        </span>
        <LiveScore match={match} />
      </div>
      {sides.map(({ team, score, won }) => (
        <div key={team.name} className={`flex items-center gap-2 py-1 text-gray-900 ${won ? "font-bold" : ""}`}>
          <Flag team={team} size="sm" />
          <span className="min-w-0 flex-1 break-words">
            <TeamLink team={team} />
          </span>
          {finished && <span className="text-lg tabular-nums">{score}</span>}
        </div>
      ))}
    </li>
  );
}

function Section({ title, notes = [], children }) {
  return (
    <section className="mb-8">
      <h2 className="text-lg font-bold text-gray-900">{title}</h2>
      {notes.filter(Boolean).map((note) => (
        <p key={note} className="text-sm text-gray-600">{note}</p>
      ))}
      <div className="mt-3">{children}</div>
    </section>
  );
}

const GRID = "grid items-start gap-4 lg:grid-cols-2";

/** The tournament itself: how the teams stand, not the players. The latest stage is on top. */
export default function Standings() {
  const { t, i18n } = useTranslation();
  const { selectedCompetition } = useCompetition();
  const [matches, setMatches] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!selectedCompetition) return;
    let current = true;
    setMatches(null);
    setFailed(false);

    const load = async () => {
      try {
        const res = await api.get(`matches/?competition=${selectedCompetition}`);
        if (!current) return;
        setMatches(res.data);
        setFailed(false);
      } catch (err) {
        console.error(err);
        if (current) setFailed(true);
      }
    };
    load();
    const interval = setInterval(load, 15000);
    return () => {
      current = false;
      clearInterval(interval);
    };
  }, [selectedCompetition]);

  // After a failed update the last known standings stay
  if (!matches) {
    return (
      <div className="mt-10 text-center text-gray-600">
        {t(failed ? "standings.error" : "common.loading")}
      </div>
    );
  }

  const locale = i18n.language?.startsWith("en") ? enGB : is;
  const { groups, main, knockout } = getStandings(matches);
  const advanceNote = (tables, key) => {
    const count = tables.find((table) => table.advance)?.advance;
    return count && t(key, { count });
  };

  return (
    <div className="mx-auto max-w-5xl px-3 py-5 sm:px-4">
      <h1 className="mb-4 text-2xl font-bold">{t("standings.title")}</h1>

      {matches.length === 0 && <p className="text-gray-600">{t("standings.none")}</p>}

      {knockout.length > 0 && (
        <Section title={t("stages.knockout")}>
          <ul className={GRID}>
            {[...knockout].sort(byKickoff).map((match) => (
              <KnockoutMatch key={match.id} match={match} locale={locale} />
            ))}
          </ul>
        </Section>
      )}

      {main.length > 0 && (
        <Section
          title={t("standings.mainRound")}
          notes={[advanceNote(main, "standings.advanceKnockout"), t("standings.carried")]}
        >
          <div className={GRID}>
            {main.map(({ group, ...table }) => (
              <GroupTable key={group} title={t("stages.mainGroup", { group })} {...table} />
            ))}
          </div>
        </Section>
      )}

      {groups.length > 0 && (
        <Section title={t("standings.groups")} notes={[advanceNote(groups, "standings.advanceMain")]}>
          <div className={GRID}>
            {groups.map(({ group, ...table }) => (
              <GroupTable key={group} title={t("matches.group", { group })} {...table} />
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}
