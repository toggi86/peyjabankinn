import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/client";
import LeagueTabs from "../components/LeagueTabs";
import { useAuth } from "../context/AuthContext";
import { Leaderboard } from "./Scores";

const BUTTON = "min-h-11 whitespace-nowrap rounded-lg px-4 font-semibold transition";
const PRIMARY = `${BUTTON} bg-blue-600 text-white hover:bg-blue-700`;
const SECONDARY = `${BUTTON} bg-blue-50 text-blue-600 hover:bg-blue-100`;
const DANGER = `${BUTTON} bg-red-50 text-red-700 hover:bg-red-100`;

function Invite({ league }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/join/${league.code}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      console.error(err);
    }
  };

  const share = () =>
    navigator
      .share({ text: t("leagues.shareText", { name: league.name }), url: link })
      .catch(() => {}); // closed without sharing

  return (
    <section className="mb-5 rounded-xl border bg-white p-4 shadow-sm sm:flex sm:items-center sm:justify-between sm:gap-6">
      <div>
        <h2 className="font-bold">{t("leagues.invite")}</h2>
        <p className="text-sm text-gray-600">{t("leagues.inviteHelp")}</p>
        {/* Without the clipboard, which needs https, the link has to be copied by hand */}
        {!navigator.clipboard && <p className="mt-1 break-all text-sm">{link}</p>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-0 sm:shrink-0">
        <span className="mr-2 select-all text-xl font-bold tracking-widest" aria-label={t("leagues.code")}>
          {league.code}
        </span>
        {navigator.clipboard && (
          <button type="button" onClick={copy} className={PRIMARY}>
            {t(copied ? "leagues.copied" : "leagues.copyLink")}
          </button>
        )}
        {navigator.share && (
          <button type="button" onClick={share} className={SECONDARY}>{t("leagues.share")}</button>
        )}
      </div>
    </section>
  );
}

function Members({ league, onRemove }) {
  const { t } = useTranslation();
  const [members, setMembers] = useState([]);

  useEffect(() => {
    // The leaderboard of a league has all its members
    api
      .get(`scores/?league=${league.id}`)
      .then((res) => setMembers(res.data.map((row) => row.user).sort((a, b) => a.localeCompare(b, "is"))))
      .catch((err) => console.error(err));
  }, [league.id, league.member_count]);

  return (
    <ul className="divide-y">
      {members
        .filter((username) => username !== league.owner)
        .map((username) => (
          <li key={username} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0 truncate">{username}</span>
            <button
              type="button"
              onClick={() => onRemove(username)}
              aria-label={`${t("leagues.remove")}: ${username}`}
              className={DANGER}
            >
              {t("leagues.remove")}
            </button>
          </li>
        ))}
    </ul>
  );
}

/** One private league: its leaderboard, the invite and what the owner can change. */
export default function League() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const { user } = useAuth();
  const [league, setLeague] = useState(null);
  const [failed, setFailed] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLeague(null);
    setFailed(null);
    api
      .get(`leagues/${id}/`)
      .then((res) => !cancelled && setLeague(res.data))
      .catch((err) => !cancelled && setFailed(err.response?.status === 404 ? "leagueNotFound" : "error"));
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Every change returns the league, except leaving and deleting it
  const run = async (request) => {
    try {
      const res = await request;
      if (res.status === 204) navigate("/leagues");
      else setLeague(res.data);
    } catch (err) {
      console.error(err);
      window.alert(t("leagues.error"));
    }
  };

  const rename = () => {
    const name = window.prompt(t("leagues.renamePrompt"), league.name)?.trim().slice(0, 40);
    if (name && name !== league.name) run(api.patch(`leagues/${id}/`, { name }));
  };
  const newCode = () => {
    if (window.confirm(t("leagues.confirmNewCode"))) run(api.post(`leagues/${id}/new_code/`));
  };
  const remove = (username) => {
    if (window.confirm(t("leagues.confirmRemove", { username })))
      run(api.post(`leagues/${id}/remove_member/`, { username }));
  };
  const destroy = () => {
    if (window.confirm(t("leagues.confirmDelete", { name: league.name }))) run(api.delete(`leagues/${id}/`));
  };
  const leave = () => {
    if (window.confirm(t("leagues.confirmLeave", { name: league.name }))) run(api.post(`leagues/${id}/leave/`));
  };

  return (
    <div className="relative mx-auto max-w-5xl px-3 pb-16 pt-5 sm:px-4 md:pb-5">
      <h1 className="mb-4 break-words text-2xl font-bold">🏆 {league?.name ?? t("leagues.title")}</h1>
      <LeagueTabs current={league} />

      {failed && <p role="alert" className="text-red-700">{t(`leagues.${failed}`)}</p>}
      {!failed && !league && <p className="text-gray-600">{t("common.loading")}</p>}

      {league && (
        <>
          <Invite league={league} />
          <Leaderboard league={league} />

          {league.owner === user?.username ? (
            <details className="mt-6 rounded-xl border bg-white shadow-sm">
              <summary className="min-h-12 cursor-pointer p-4 font-semibold">{t("leagues.manage")}</summary>
              <div className="px-4 pb-4">
                <Members league={league} onRemove={remove} />
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={rename} className={SECONDARY}>{t("leagues.rename")}</button>
                  <button type="button" onClick={newCode} className={SECONDARY}>{t("leagues.newCode")}</button>
                  <button type="button" onClick={destroy} className={DANGER}>{t("leagues.delete")}</button>
                </div>
              </div>
            </details>
          ) : (
            <button type="button" onClick={leave} className={`mt-6 ${DANGER}`}>{t("leagues.leave")}</button>
          )}
        </>
      )}
    </div>
  );
}
