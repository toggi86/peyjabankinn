import { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/client";
import { useCompetition } from "../context/CompetitionContext";
import { useAuth } from "../context/AuthContext";
import LeagueTabs from "../components/LeagueTabs";

// The API only sends `paid` to staff
function PaidBadge({ row, onToggle }) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);
  if (row.paid == null) return null;

  const handleClick = async () => {
    if (row.paid && !window.confirm(t("leaderboard.confirmNotPaid", { username: row.user }))) return;
    setSaving(true);
    await onToggle(row);
    setSaving(false);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={saving}
      aria-pressed={row.paid}
      title={t(row.paid ? "leaderboard.markNotPaid" : "leaderboard.markPaid")}
      className={`ml-2 px-3 py-1 md:px-2 md:py-0.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50 ${
        row.paid
          ? "bg-green-100 text-green-800 hover:bg-green-200"
          : "bg-red-100 text-red-800 hover:bg-red-200"
      }`}
    >
      {t(row.paid ? "leaderboard.paid" : "leaderboard.notPaid")}
    </button>
  );
}

const playerPath = (username) => `/scores/${encodeURIComponent(username)}`;

const MEDALS = ["bg-yellow-300 text-yellow-950", "bg-gray-300 text-gray-900", "bg-orange-300 text-orange-950"];

function Rank({ index }) {
  return (
    <span
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-bold tabular-nums ${
        MEDALS[index] ?? "bg-gray-100 text-gray-700"
      }`}
    >
      {index + 1}
    </span>
  );
}

// The podium order is 2nd, 1st, 3rd
const PODIUM = [
  { index: 1, block: "h-20 bg-gradient-to-b from-gray-200 to-gray-400 text-gray-900" },
  { index: 0, block: "h-28 bg-gradient-to-b from-yellow-200 to-yellow-500 text-yellow-950" },
  { index: 2, block: "h-14 bg-gradient-to-b from-orange-200 to-orange-400 text-orange-950" },
];

function Podium({ scores, league }) {
  const { t } = useTranslation();
  return (
    <ol className="mx-auto mb-5 grid max-w-xl grid-cols-3 items-end gap-2 border-b-4 border-gray-300 px-1 pt-2">
      {PODIUM.map(({ index, block }) => (
        <li key={index} className="flex min-w-0 flex-col items-center gap-1.5 text-center">
          <Rank index={index} />
          <Link
            to={playerPath(scores[index].user)}
            state={{ league }}
            className="w-full truncate font-semibold text-gray-900 hover:underline"
          >
            {scores[index].user}
          </Link>
          <span className={`flex w-full flex-col items-center justify-center rounded-t-lg ${block}`}>
            <span className="text-2xl font-bold leading-none tabular-nums">{scores[index].points}</span>
            <span className="text-xs">{t("leaderboard.pointsAbbr")}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** The leaderboard of the selected competition, or only of the members of one league. */
export function Leaderboard({ league }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const currentUser = user?.username;

  const [scores, setScores] = useState([]);
  const [loading, setLoading] = useState(true);
  const { selectedCompetition } = useCompetition();

  const myRowRef = useRef(null);

  // Load scores
  const loadScores = async () => {
    if (!selectedCompetition) return;
    setLoading(true);
    try {
      const res = await api.get(`scores/?competition=${selectedCompetition}${league ? `&league=${league.id}` : ""}`);
      setScores(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setScores([]);
    loadScores();
  }, [selectedCompetition, league?.id, league?.member_count]);

  const togglePaid = async ({ participant, paid }) => {
    try {
      const res = await api.patch(`participants/${participant}/`, { paid: !paid });
      setScores((prev) =>
        prev.map((s) => (s.participant === participant ? { ...s, paid: res.data.paid } : s))
      );
    } catch (err) {
      console.error(err);
      window.alert(t("leaderboard.paidError"));
    }
  };

  const myIndex = scores.findIndex((s) => s.user === currentUser);

  const scrollToMyCard = () => {
    myRowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  if (!selectedCompetition)
    return <div className="text-center mt-10 text-gray-600">{t("leaderboard.selectCompetition")}</div>;

  if (loading)
    return <div className="text-center mt-10 text-gray-600">{t("leaderboard.loading")}</div>;

  return (
    <>
      {scores.length >= 3 && scores[0].points > 0 && <Podium scores={scores} league={league} />}

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto border rounded-xl bg-white shadow-sm">
        <table className="w-full border-collapse">
          <thead className="bg-blue-600 text-sm text-white">
            <tr>
              <th rowSpan={2} className="px-2 py-2.5">#</th>
              <th rowSpan={2} className="p-2 text-left min-w-[100px]">{t("leaderboard.player")}</th>
              <th rowSpan={2} className="px-2 py-2.5 text-center">{t("leaderboard.total")}</th>
              <th colSpan={2} className="px-2 py-2.5 text-center">{t("leaderboard.points")}</th>
              <th colSpan={3} className="px-2 py-2.5 text-center">{t("leaderboard.stats")}</th>
            </tr>
            <tr>
              <th className="px-2 py-2.5 text-center">{t("leaderboard.matchPoints")}</th>
              <th className="px-2 py-2.5 text-center">{t("leaderboard.bonusPoints")}</th>
              <th className="px-2 py-2.5 text-center">{t("leaderboard.exact")}</th>
              <th className="px-2 py-2.5 text-center">{t("leaderboard.oneScore")}</th>
              <th className="p-2 text-center">{t("leaderboard.correctBonus")}</th>
            </tr>
          </thead>
          <tbody>
            {scores.map((row, i) => (
              <tr
                key={row.user}
                className={`border-b last:border-b-0 tabular-nums ${
                  row.user === currentUser
                    ? "bg-blue-100 font-semibold"
                    : "hover:bg-gray-50"
                }`}
              >
                <td className="px-2 py-2 text-center"><Rank index={i} /></td>
                <td className="px-2 py-2.5 font-medium">
                  <Link to={playerPath(row.user)} state={{ league }} className="text-blue-600 underline-offset-2 hover:underline">
                    {row.user}
                  </Link>
                  <PaidBadge row={row} onToggle={togglePaid} />
                </td>
                <td className="px-2 py-2.5 text-center text-xl font-bold text-blue-600">{row.points}</td>
                <td className="px-2 py-2.5 text-center">{row.match_points}</td>
                <td className="px-2 py-2.5 text-center">{row.bonus_points}</td>
                <td className="px-2 py-2.5 text-center">{row.exact}</td>
                <td className="px-2 py-2.5 text-center">{row.one_score}</td>
                <td className="px-2 py-2.5 text-center">{row.correct_bonus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile list, tap a player for the guesses */}
      <ul className="md:hidden space-y-2">
        {scores.map((row, i) => {
          const isMe = row.user === currentUser;
          return (
            <li
              key={row.user}
              ref={isMe ? myRowRef : null}
              className={`rounded-xl border shadow-sm ${
                isMe ? "border-blue-600 bg-blue-100" : "border-gray-200 bg-white"
              }`}
            >
              <div className="flex items-center pr-3">
                <Link
                  to={playerPath(row.user)}
                  state={{ league }}
                  className="flex min-w-0 flex-1 items-center gap-3 p-3 text-left"
                >
                  <Rank index={i} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-gray-900">{row.user}</span>
                    <span className="block text-sm tabular-nums text-gray-600">
                      {t("leaderboard.matchShort")} {row.match_points} · {t("leaderboard.bonusShort")} {row.bonus_points}
                    </span>
                  </span>
                  <span className="text-right text-2xl font-bold tabular-nums text-blue-600">{row.points}</span>
                  <svg
                    viewBox="0 0 20 20"
                    className="h-4 w-4 shrink-0 text-gray-500"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m7.5 5 5 5-5 5" />
                  </svg>
                </Link>
                <PaidBadge row={row} onToggle={togglePaid} />
              </div>
            </li>
          );
        })}
      </ul>

      {/* Fixed "Your Position" Card (mobile only, clickable whole card) */}
      {currentUser && myIndex !== -1 && (
        <div
          onClick={scrollToMyCard}
          className="fixed bottom-2 right-2 bg-blue-600 bg-opacity-80 text-white px-3 py-1 rounded-full shadow-lg flex items-center space-x-2 z-50 text-xs md:hidden backdrop-blur-sm cursor-pointer hover:bg-opacity-100 transition"
          style={{ maxWidth: "220px" }}
        >
          <span className="truncate">{t("leaderboard.yourPosition")} #{myIndex + 1} {currentUser}</span>
          <span className="font-semibold">{scores[myIndex].points} {t("leaderboard.pointsAbbr")}</span>
        </div>
      )}
    </>
  );
}

export default function Scores() {
  const { t } = useTranslation();
  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-4 pt-5 pb-16 md:pb-5 relative">
      <h1 className="text-2xl font-bold mb-4">🏆 {t("leaderboard.title")}</h1>
      <LeagueTabs />
      <Leaderboard />
    </div>
  );
}
