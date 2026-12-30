import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { compareAsc, format, parseISO } from "date-fns";
import { is, enGB } from "date-fns/locale";
import api from "../api/client";
import MatchCard from "../components/MatchCard";
import ReportUpload from "../components/ReportUpload";
import { useCompetition } from "../context/CompetitionContext";
import { getStages, groupLabel } from "../utils/stages";

const FILTERS = ["missing", "upcoming", "done"];

const toDraft = (match) => ({
  home: match.score_home == null ? "" : String(match.score_home),
  away: match.score_away == null ? "" : String(match.score_away),
});

const getFilter = (match) => {
  if (match.score_home != null && match.score_away != null) return "done";
  return parseISO(match.match_date) <= new Date() ? "missing" : "upcoming";
};

export default function AdminScores() {
  const { t, i18n } = useTranslation();
  const { selectedCompetition } = useCompetition();

  const [matches, setMatches] = useState(null);
  const [drafts, setDrafts] = useState({}); // unsaved scores by match id
  const [status, setStatus] = useState({}); // saving, saved or error by match id
  const [filter, setFilter] = useState("missing");
  const [loadError, setLoadError] = useState(false);
  const timers = useRef([]);

  useEffect(() => {
    if (!selectedCompetition) return;
    let cancelled = false;
    setMatches(null);
    setDrafts({});
    setStatus({});
    setLoadError(false);

    api
      .get(`matches/?competition=${selectedCompetition}`)
      .then((res) => {
        if (cancelled) return;
        const sorted = [...res.data].sort((a, b) =>
          compareAsc(parseISO(a.match_date), parseISO(b.match_date))
        );
        setMatches(sorted);
        // Start on the matches that need a result
        setFilter(FILTERS.find((f) => sorted.some((m) => getFilter(m) === f)) ?? "missing");
      })
      .catch((err) => {
        console.error(err.response?.data || err.message);
        if (!cancelled) setLoadError(true);
      });

    return () => {
      cancelled = true;
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, [selectedCompetition]);

  const setMatchStatus = (id, value) => setStatus((prev) => ({ ...prev, [id]: value }));

  const handleChange = (match, side, value) => {
    setDrafts((prev) => ({
      ...prev,
      [match.id]: { ...(prev[match.id] ?? toDraft(match)), [side]: value },
    }));
    setMatchStatus(match.id, null);
  };

  const saveScore = async (match) => {
    const draft = drafts[match.id];
    const toScore = (value) => (value === "" ? null : Number(value));
    const payload = { score_home: toScore(draft.home), score_away: toScore(draft.away) };

    setMatchStatus(match.id, "saving");
    try {
      await api.patch(`matches/${match.id}/`, payload);
      setMatchStatus(match.id, "saved");
      // Show that it was saved before the match moves to another tab
      timers.current.push(
        setTimeout(() => {
          setMatches((prev) => prev.map((m) => (m.id === match.id ? { ...m, ...payload } : m)));
          setDrafts(({ [match.id]: _, ...rest }) => rest);
          setMatchStatus(match.id, null);
        }, 1200)
      );
    } catch (err) {
      console.error(err.response?.data || err.message);
      setMatchStatus(match.id, "error");
    }
  };

  if (!selectedCompetition)
    return <div className="text-center mt-10 text-gray-600">{t("matches.selectCompetition")}</div>;
  if (loadError)
    return <div role="alert" className="text-center mt-10 text-red-700">{t("tip.errorLoad")}</div>;
  if (!matches) return <div className="text-center mt-10 text-gray-600">{t("common.loading")}</div>;

  const locale = i18n.language?.startsWith("en") ? enGB : is;
  const stages = getStages(matches);
  const visible = matches.filter((m) => getFilter(m) === filter);
  const days = visible.reduce((acc, match) => {
    const day = format(parseISO(match.match_date), "yyyy-MM-dd");
    (acc[day] ??= []).push(match);
    return acc;
  }, {});

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-4 py-5">
      <h1 className="text-2xl font-bold mb-3">{t("adminScores.title")}</h1>

      <div className="mb-3 grid grid-cols-3 gap-1 rounded-xl bg-gray-200 p-1">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={`min-h-12 rounded-lg px-1 text-sm font-semibold leading-tight transition ${
              filter === f ? "bg-white text-blue-600 shadow-sm" : "text-gray-700 hover:bg-gray-100"
            }`}
          >
            {t(`adminScores.${f}`)}
            <span className="block tabular-nums">{matches.filter((m) => getFilter(m) === f).length}</span>
          </button>
        ))}
      </div>

      {visible.length === 0 && (
        <p className="rounded-xl border bg-white p-8 text-center text-gray-600">{t(`adminScores.${filter}Empty`)}</p>
      )}

      {Object.entries(days).map(([day, dayMatches]) => (
        <section key={day} className="mb-6">
          <h2 className="sticky top-0 z-10 bg-gray-100 py-2 font-semibold text-gray-700 first-letter:uppercase">
            {format(parseISO(day), "EEEE d. MMMM", { locale })}
          </h2>
          <div className="space-y-3">
            {dayMatches.map((match) => {
              const saved = toDraft(match);
              const draft = drafts[match.id] ?? saved;
              const state = status[match.id];
              const isDirty = draft.home !== saved.home || draft.away !== saved.away;
              // Both scores, or none to clear a wrong result
              const isValid = (draft.home === "") === (draft.away === "");
              const isBusy = state === "saving" || state === "saved";

              return (
                <MatchCard
                  key={match.id}
                  match={match}
                  home={draft.home}
                  away={draft.away}
                  onChangeHome={(value) => handleChange(match, "home", value)}
                  onChangeAway={(value) => handleChange(match, "away", value)}
                  disabled={isBusy}
                  inputState={{ saved: "justSaved", error: "error" }[state]}
                  info={
                    <>
                      <span className="font-semibold text-gray-900">{format(parseISO(match.match_date), "HH:mm")}</span>
                      {match.group && <span> · {groupLabel(t, match, stages[match.id])}</span>}
                    </>
                  }
                  footer={
                    isDirty && (
                      <div className="mt-3">
                        {state === "error" && (
                          <p role="alert" className="mb-2 text-sm text-red-700">{t("tip.errorSave")}</p>
                        )}
                        <button
                          type="button"
                          onClick={() => saveScore(match)}
                          disabled={isBusy || !isValid}
                          className={`min-h-12 w-full rounded-lg px-4 font-semibold transition ${
                            isValid
                              ? "bg-blue-600 text-white hover:bg-blue-700"
                              : "bg-gray-200 text-gray-600 cursor-not-allowed"
                          }`}
                        >
                          {state === "saved"
                            ? t("matches.saved")
                            : state === "saving"
                            ? t("matches.saving")
                            : !isValid
                            ? t("adminScores.needBoth")
                            : draft.home === ""
                            ? t("adminScores.clear")
                            : t("adminScores.save")}
                        </button>
                      </div>
                    )
                  }
                />
              );
            })}
          </div>
        </section>
      ))}

      <ReportUpload />
    </div>
  );
}
