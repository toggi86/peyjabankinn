import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { format, parseISO } from "date-fns";
import { is, enGB } from "date-fns/locale";
import api from "../api/client";
import Flag from "../components/Flag";
import LiveScore from "../components/LiveScore";
import TeamLink from "../components/TeamLink";
import { useCompetition } from "../context/CompetitionContext";
import { byKickoff } from "../utils/live";
import { getStages, groupLabel } from "../utils/stages";

// "–" if the attempts are missing or cannot be right
const percent = (part, total) => (total > 0 && part <= total ? `${Math.round((100 * part) / total)}%` : "–");

const OUTFIELD = [
  { key: "played", value: (p) => p.matches, className: "hidden min-[360px]:table-cell" },
  { key: "goals", value: (p) => p.goals, strong: true },
  { key: "shots", value: (p) => percent(p.goals, p.shots) },
  { key: "suspensions", value: (p) => p.suspensions },
  { key: "redCards", value: (p) => p.red_cards },
];

const GOALKEEPERS = [
  { key: "played", value: (p) => p.matches, className: "hidden min-[360px]:table-cell" },
  { key: "saves", value: (p) => p.saves, strong: true },
  { key: "saveRate", value: (p) => percent(p.saves, p.shots_faced) },
  { key: "penaltySaves", value: (p) => p.penalty_saves },
  { key: "goals", value: (p) => p.goals },
];

const isGoalkeeper = (p) => p.shots_faced > 0 || p.saves > 0;

function PlayerTable({ title, players, columns }) {
  const { t } = useTranslation();
  if (players.length === 0) return null;
  return (
    <div className="mb-4 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <table className="w-full border-collapse text-sm tabular-nums">
        <caption className="bg-blue-600 px-3 py-2 text-left text-base font-bold text-white">{title}</caption>
        <thead className="bg-blue-50 text-xs text-gray-700">
          <tr>
            <th scope="col" className="w-10 py-1.5">
              <span className="sr-only">{t("team.number")}</span>
            </th>
            <th scope="col" className="py-1.5 text-left">{t("team.player")}</th>
            {columns.map(({ key, className = "" }) => (
              <th key={key} scope="col" className={`whitespace-nowrap px-1 py-1.5 text-center last:pr-3 sm:px-3 ${className}`}>
                <abbr title={t(`team.${key}`)} className="no-underline">{t(`team.${key}Short`)}</abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {players.map((player) => (
            <tr key={player.name} className="border-t border-gray-200">
              <td className="py-2.5 text-center text-gray-600">{player.number}</td>
              <th scope="row" className="break-words py-2.5 text-left font-semibold leading-tight text-gray-900">
                {player.name}
              </th>
              {columns.map(({ key, value, strong, className = "" }) => (
                <td
                  key={key}
                  className={`px-1 py-2.5 text-center last:pr-3 sm:px-3 ${
                    strong ? "text-base font-bold text-blue-600" : ""
                  } ${className}`}
                >
                  {value(player)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TeamMatches({ matches, stages, code }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith("en") ? enGB : is;
  return (
    <ul className="divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white shadow-sm">
      {matches.map((match) => {
        const finished = match.score_home != null && match.score_away != null;
        const atHome = match.team_home.country_code?.toUpperCase() === code;
        const opponent = atHome ? match.team_away : match.team_home;
        // The team of the page first
        const score = atHome ? [match.score_home, match.score_away] : [match.score_away, match.score_home];
        return (
          <li key={match.id} className="flex items-center gap-3 px-3 py-2.5">
            <Flag team={opponent} size="sm" />
            <div className="min-w-0 flex-1">
              <TeamLink team={opponent} className="break-words font-semibold text-gray-900" />
              <div className="text-xs text-gray-600">
                {format(parseISO(match.match_date), "d. MMMM HH:mm", { locale })}
                {match.group && ` · ${groupLabel(t, match, stages[match.id])}`}
              </div>
            </div>
            <LiveScore match={match} />
            {finished && (
              <span className={`text-lg tabular-nums ${score[0] > score[1] ? "font-bold" : ""}`}>
                {score[0]}–{score[1]}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** One team in the tournament: what its players have done so far, and its matches. */
export default function Team() {
  const { t } = useTranslation();
  const code = useParams().code.toUpperCase();
  const { selectedCompetition } = useCompetition();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!selectedCompetition) return;
    let current = true;
    setData(null);
    setFailed(false);

    const query = `?competition=${selectedCompetition}`;
    api
      .get(`matches/${query}`)
      .then(async (all) => {
        const matches = all.data
          .filter((m) => [m.team_home, m.team_away].some((team) => team.country_code?.toUpperCase() === code))
          .sort(byKickoff);
        // Unknown teams are not asked for, the API answers 404
        const stats = matches.length
          ? (await api.get(`teams/${encodeURIComponent(code)}/players/${query}`)).data
          : null;
        if (current) setData({ matches, stages: getStages(all.data), stats });
      })
      .catch((err) => {
        console.error(err.response?.data || err.message);
        if (current) setFailed(true);
      });

    return () => {
      current = false;
    };
  }, [selectedCompetition, code]);

  const team = data?.matches
    .flatMap((m) => [m.team_home, m.team_away])
    .find((candidate) => candidate.country_code?.toUpperCase() === code);
  const players = data?.stats?.players ?? [];
  const sum = (field) => players.reduce((total, p) => total + p[field], 0);

  return (
    <div className="mx-auto max-w-3xl px-3 py-5 sm:px-4">
      <Link to="/standings" className="inline-flex min-h-11 items-center gap-1 font-semibold text-blue-600 hover:underline">
        <span aria-hidden="true">←</span> {t("standings.title")}
      </Link>

      {failed && <p role="alert" className="text-red-700">{t("team.error")}</p>}
      {!failed && !data && <p className="text-gray-600">{t("common.loading")}</p>}
      {data && !team && <p className="text-gray-600">{t("team.unknown")}</p>}

      {team && (
        <>
          <div className="mb-4 flex items-center gap-3">
            <Flag team={team} />
            <h1 className="min-w-0 break-words text-2xl font-bold">{team.name}</h1>
          </div>

          <section className="mb-8">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 className="text-lg font-bold text-gray-900">{t("team.title")}</h2>
              {players.length > 0 && (
                <span className="text-sm text-gray-600">{t("team.after", { count: data.stats.matches })}</span>
              )}
            </div>

            {players.length === 0 ? (
              <p className="text-gray-600">{t("team.none")}</p>
            ) : (
              <>
                <dl className="mb-4 grid grid-cols-4 gap-2 rounded-xl bg-blue-600 p-4 text-center text-white">
                  {[
                    ["goals", sum("goals")],
                    ["penaltySaves", sum("penalty_saves")],
                    ["suspensions", sum("suspensions")],
                    ["redCards", sum("red_cards")],
                  ].map(([key, value]) => (
                    <div key={key} className="flex flex-col-reverse justify-end">
                      <dt className="text-xs text-blue-100">{t(`team.${key}`)}</dt>
                      <dd className="text-2xl font-bold tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
                <PlayerTable
                  title={t("team.outfield")}
                  players={players.filter((p) => !isGoalkeeper(p))}
                  columns={OUTFIELD}
                />
                <PlayerTable
                  title={t("team.goalkeepers")}
                  players={players.filter(isGoalkeeper).sort((a, b) => b.saves - a.saves)}
                  columns={GOALKEEPERS}
                />
              </>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-lg font-bold text-gray-900">{t("team.matches")}</h2>
            <TeamMatches matches={data.matches} stages={data.stages} code={code} />
          </section>
        </>
      )}
    </div>
  );
}
