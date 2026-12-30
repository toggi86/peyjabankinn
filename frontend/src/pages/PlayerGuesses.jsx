import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { compareDesc, format, parseISO } from "date-fns";
import { is, enGB } from "date-fns/locale";
import api from "../api/client";
import Flag from "../components/Flag";
import LiveScore from "../components/LiveScore";
import { useCompetition } from "../context/CompetitionContext";
import { matchPoints, pointsBadgeClass, pointsCardClass } from "../utils/points";
import { getStages, groupLabel } from "../utils/stages";

/** One player's guesses. The API only sends them for matches that have started. */
export default function PlayerGuesses() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language?.startsWith("en") ? enGB : is;
  const { username } = useParams();
  const league = useLocation().state?.league; // when opened from the leaderboard of a league
  const { selectedCompetition } = useCompetition();

  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!selectedCompetition) return;
    let cancelled = false;
    setData(null);
    setFailed(false);

    const query = `?competition=${selectedCompetition}`;
    Promise.all([
      api.get(`matches/${query}`),
      api.get(`scores/${encodeURIComponent(username)}/guesses/${query}`),
      api.get(`scores/${query}`),
    ])
      .then(([matches, guesses, scores]) => {
        if (cancelled) return;
        const now = new Date();
        setData({
          stages: getStages(matches.data),
          // Latest first
          matches: matches.data
            .filter((m) => parseISO(m.match_date) <= now)
            .sort((a, b) => compareDesc(parseISO(a.match_date), parseISO(b.match_date))),
          guesses: Object.fromEntries(guesses.data.map((g) => [g.match, g])),
          score: scores.data.find((s) => s.user === username),
        });
      })
      .catch((err) => {
        console.error(err.response?.data || err.message);
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCompetition, username]);

  const days = {};
  data?.matches.forEach((m) => {
    (days[format(parseISO(m.match_date), "yyyy-MM-dd")] ??= []).push(m);
  });

  return (
    <div className="mx-auto max-w-3xl px-3 py-5 sm:px-4">
      <Link
        to={league ? `/leagues/${league.id}` : "/scores"}
        className="inline-flex min-h-11 items-center gap-1 font-semibold text-blue-600 hover:underline"
      >
        <span aria-hidden="true">←</span> {league?.name ?? t("leaderboard.title")}
      </Link>
      <h1 className="mb-3 break-words text-2xl font-bold">{t("player.guessesOf", { username })}</h1>

      {failed && <p role="alert" className="text-red-700">{t("player.error")}</p>}
      {!failed && !data && <p className="text-gray-600">{t("common.loading")}</p>}

      {data?.score && (
        <dl className="mb-5 grid grid-cols-3 gap-y-3 rounded-xl bg-blue-600 p-4 text-center text-white sm:grid-cols-6">
          {[
            ["total", data.score.points],
            ["matchShort", data.score.match_points],
            ["bonusShort", data.score.bonus_points],
            ["exact", data.score.exact],
            ["oneScore", data.score.one_score],
            ["correctBonus", data.score.correct_bonus],
          ].map(([key, value]) => (
            <div key={key} className="flex flex-col-reverse">
              <dt className="text-xs text-blue-100">{t(`leaderboard.${key}`)}</dt>
              <dd className="text-2xl font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {data?.matches.length === 0 && <p className="text-gray-600">{t("player.none")}</p>}

      {Object.entries(days).map(([day, matches]) => (
        <section key={day} className="mb-6">
          <h2 className="py-2 font-semibold text-gray-700 first-letter:uppercase">
            {format(parseISO(day), "EEEE d. MMMM", { locale })}
          </h2>
          <ul className="space-y-3">
            {matches.map((match) => {
              const guess = data.guesses[match.id];
              const hasGuess = guess?.guess_home != null && guess?.guess_away != null;
              const points = matchPoints(match, guess?.guess_home, guess?.guess_away);
              return (
                <li
                  key={match.id}
                  className={`rounded-xl border border-gray-200 px-4 py-3 shadow-sm ${pointsCardClass(points)}`}
                >
                  <div className="mb-2 flex min-h-6 items-center justify-between gap-3 text-sm text-gray-600">
                    <span>
                      <span className="font-semibold text-gray-900">{format(parseISO(match.match_date), "HH:mm")}</span>
                      {match.group && ` · ${groupLabel(t, match, data.stages[match.id])}`}
                    </span>
                    <LiveScore match={match} />
                    {points !== null && (
                      <span className={`rounded-full px-2.5 py-0.5 font-semibold ${pointsBadgeClass(points)}`}>
                        {t("matches.points", { points })}
                      </span>
                    )}
                    {!hasGuess && <span>{t("player.noGuess")}</span>}
                  </div>
                  <table className="w-full">
                    <thead className="text-xs text-gray-600">
                      <tr>
                        <td />
                        <th scope="col" className="w-14 font-normal">{t("player.guess")}</th>
                        <th scope="col" className="w-14 font-normal">{t("player.score")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        [match.team_home, guess?.guess_home, match.score_home],
                        [match.team_away, guess?.guess_away, match.score_away],
                      ].map(([team, guessed, score]) => (
                        <tr key={team.name}>
                          <th scope="row" className="py-1 text-left font-semibold">
                            <span className="flex items-center gap-2">
                              <Flag team={team} size="sm" />
                              {team.name}
                            </span>
                          </th>
                          <td className="text-center text-xl font-bold tabular-nums">{hasGuess ? guessed : "–"}</td>
                          <td className="text-center text-xl tabular-nums text-gray-600">{score ?? "–"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
