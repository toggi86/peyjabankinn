import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/client";

const INPUT = "min-h-12 w-full min-w-0 flex-1 rounded-lg border px-3 outline-none focus:ring focus:ring-blue-300";
const BUTTON =
  "min-h-12 shrink-0 whitespace-nowrap rounded-lg bg-blue-600 px-5 font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50";

/** The user's private leagues, and forms to create one or join with a code. */
export default function Leagues() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [leagues, setLeagues] = useState(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    api
      .get("leagues/")
      .then((res) => setLeagues(res.data))
      .catch((err) => {
        console.error(err);
        setError(true);
      });
  }, []);

  const create = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(false);
    try {
      const res = await api.post("leagues/", { name });
      navigate(`/leagues/${res.data.id}`);
    } catch (err) {
      console.error(err);
      setError(true);
      setSaving(false);
    }
  };

  const join = (e) => {
    e.preventDefault();
    // The whole link can also be pasted
    const entered = code.trim().split("/").filter(Boolean).pop();
    if (entered) navigate(`/join/${encodeURIComponent(entered)}`);
  };

  return (
    <div className="mx-auto max-w-3xl px-3 py-5 sm:px-4">
      <h1 className="mb-2 text-2xl font-bold">{t("leagues.title")}</h1>
      <p className="mb-5 text-gray-600">{t("leagues.intro")}</p>

      {error && <p role="alert" className="mb-4 text-red-700">{t("leagues.error")}</p>}
      {!leagues && !error && <p className="mb-5 text-gray-600">{t("common.loading")}</p>}
      {leagues?.length === 0 && <p className="mb-5 font-semibold">{t("leagues.none")}</p>}

      {leagues?.length > 0 && (
        <ul className="mb-6 space-y-2">
          {leagues.map((league) => (
            <li key={league.id}>
              <Link
                to={`/leagues/${league.id}`}
                className="flex items-center justify-between gap-3 rounded-xl border bg-white p-4 shadow-sm hover:bg-blue-50"
              >
                <span className="min-w-0">
                  <span className="block truncate text-lg font-semibold">{league.name}</span>
                  <span className="block truncate text-sm text-gray-600">
                    {t("leagues.members", { count: league.member_count })}
                    {league.owner && ` · ${t("leagues.ownerIs", { username: league.owner })}`}
                  </span>
                </span>
                <span aria-hidden="true" className="text-xl text-gray-500">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <form onSubmit={create} className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-lg font-bold">{t("leagues.create")}</h2>
          <div className="flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              required
              aria-label={t("leagues.name")}
              placeholder={t("leagues.namePlaceholder")}
              className={INPUT}
            />
            <button type="submit" disabled={saving || !name.trim()} className={BUTTON}>
              {t("leagues.createSubmit")}
            </button>
          </div>
        </form>

        <form onSubmit={join} className="rounded-xl border bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-lg font-bold">{t("leagues.join")}</h2>
          <div className="flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
              autoCapitalize="characters"
              autoCorrect="off"
              autoComplete="off"
              spellCheck="false"
              aria-label={t("leagues.code")}
              placeholder={t("leagues.code")}
              className={INPUT}
            />
            <button type="submit" disabled={!code.trim()} className={BUTTON}>
              {t("leagues.joinSubmit")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
