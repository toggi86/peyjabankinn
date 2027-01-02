import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { pointsBadgeClass } from "../utils/points";
import ChipIcon from "../components/ChipIcon";
import PaymentInfo from "../components/PaymentInfo";
import { useAuth } from "../context/AuthContext.jsx";

// Guesses for a match that ends 30–27
const SCORING = [
  { points: 5, rule: "exact", guess: "30–27" },
  { points: 3, rule: "resultPlusOne", guess: "30–25" },
  { points: 1, rule: "result", guess: "28–24" },
  { points: 0, rule: "wrong", guess: "30–32" },
];

/** A numbered step. The texts are under `frontpage` in the locale files. */
function Step({ number, name }) {
  const { t } = useTranslation();
  return (
    <li className="flex gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 font-bold text-white">
        {number}
      </span>
      <div className="min-w-0">
        <p className="font-semibold text-gray-900">{t(`frontpage.${name}.title`)}</p>
        <p className="text-gray-600">{t(`frontpage.${name}.text`)}</p>
      </div>
    </li>
  );
}

export default function Frontpage() {
  const { t } = useTranslation();
  const { user } = useAuth();

  return (
    <div className="flex flex-col items-center pt-5 md:pt-8 pb-8 px-3 sm:px-4">
      {/* Welcome */}
      <div className="mt-2 mb-4 flex w-full max-w-4xl flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 className="min-w-0 break-words text-xl font-bold text-gray-900">
          {user
            ? t("frontpage.welcomeUser", { username: user.username })
            : t("frontpage.welcome")}
        </h1>
        <Link
          to="/tip"
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 font-semibold text-white transition hover:bg-blue-700 sm:w-auto"
        >
          <ChipIcon className="h-7 w-7 shrink-0" />
          {t("frontpage.tip")}
        </Link>
      </div>

      <PaymentInfo username={user?.username} />

      <div className="grid w-full max-w-4xl gap-4 my-4 md:grid-cols-2">
        {/* How to play */}
        <section className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-xl font-bold text-gray-900">{t("frontpage.howTo.title")}</h2>
          <ol className="space-y-4">
            {["guess", "change", "bonus", "pay"].map((step, i) => (
              <Step key={step} number={i + 1} name={`howTo.${step}`} />
            ))}
          </ol>
        </section>

        {/* Scoring, with one example result */}
        <section className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="mb-1 text-xl font-bold text-gray-900">{t("frontpage.rules.title")}</h2>
          <p className="mb-3 text-gray-600">
            {t("frontpage.rules.example")} <strong className="whitespace-nowrap text-gray-900">30–27</strong>
          </p>
          <ul className="divide-y">
            {SCORING.map(({ points, rule, guess }) => (
              <li key={points} className="flex items-center gap-3 py-2.5">
                <span
                  className={`w-16 shrink-0 rounded-full py-1 text-center text-sm font-bold ${pointsBadgeClass(points)}`}
                >
                  {t("matches.points", { points })}
                </span>
                <span className="min-w-0 flex-1 leading-snug text-gray-900">{t(`frontpage.rules.${rule}`)}</span>
                <span className="shrink-0 text-right text-sm text-gray-600">
                  {t("frontpage.rules.youGuess")}
                  <strong className="block text-base tabular-nums text-gray-900">{guess}</strong>
                </span>
              </li>
            ))}
            <li className="flex items-center gap-3 pt-2.5">
              <span className="w-16 shrink-0 rounded-full bg-blue-600 py-1 text-center text-sm font-bold text-white">
                {t("matches.points", { points: 6 })}
              </span>
              <span className="min-w-0 flex-1 leading-snug text-gray-900">{t("frontpage.rules.bonus")}</span>
            </li>
          </ul>
        </section>
      </div>

      {/* Private leagues */}
      <section className="mb-4 w-full max-w-4xl rounded-xl border bg-white p-5 shadow-sm">
        <h2 className="mb-1 text-xl font-bold text-gray-900">{t("leagues.title")}</h2>
        <p className="mb-4 text-gray-600">{t("frontpage.leagues.intro")}</p>
        <ol className="grid gap-4 md:grid-cols-3">
          {["create", "invite", "follow"].map((step, i) => (
            <Step key={step} number={i + 1} name={`leagues.${step}`} />
          ))}
        </ol>
        <Link
          to="/leagues"
          className="mt-5 flex min-h-12 w-full items-center justify-center rounded-lg bg-blue-600 px-6 font-semibold text-white transition hover:bg-blue-700 sm:w-fit"
        >
          {t("frontpage.leagues.open")}
        </Link>
      </section>

      {/* Good to know */}
      <section className="w-full max-w-4xl rounded-xl border bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-xl font-bold text-gray-900">{t("frontpage.goodToKnow.title")}</h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {["others", "tie", "later"].map((item) => (
            <li key={item}>
              <p className="font-semibold text-gray-900">{t(`frontpage.goodToKnow.${item}.title`)}</p>
              <p className="text-gray-600">{t(`frontpage.goodToKnow.${item}.text`)}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
