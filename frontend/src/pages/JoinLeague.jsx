import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";

// Kept while the visitor logs in or signs up. The session storage is not cleared on logout.
const PENDING = "pendingInvite";

/** Brings a visitor who came with an invite link back to it after logging in. */
export function PendingInvite() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const code = sessionStorage.getItem(PENDING);

  if (!user || !code || pathname.startsWith("/join/")) return null;
  return <Navigate to={`/join/${encodeURIComponent(code)}`} replace />;
}

/** Opened with an invite link or a code. Asks before joining. */
export default function JoinLeague() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { code } = useParams();
  const { user, loading } = useAuth();
  const [invite, setInvite] = useState(null);
  const [failed, setFailed] = useState(null);
  const [joining, setJoining] = useState(false);

  const url = `leagues/invite/${encodeURIComponent(code)}/`;

  useEffect(() => {
    sessionStorage.setItem(PENDING, code);
    if (loading) return;
    let cancelled = false;
    setInvite(null);
    setFailed(null);
    api
      .get(url)
      .then((res) => {
        if (cancelled) return;
        if (user) sessionStorage.removeItem(PENDING);
        if (res.data.id) navigate(`/leagues/${res.data.id}`, { replace: true });
        else setInvite(res.data);
      })
      .catch((err) => {
        if (cancelled) return;
        const missing = err.response?.status === 404;
        if (missing || user) sessionStorage.removeItem(PENDING);
        setFailed(missing ? "notFound" : "error");
      });
    return () => {
      cancelled = true;
    };
  }, [code, user, loading]);

  const join = async () => {
    setJoining(true);
    try {
      const res = await api.post(url);
      navigate(`/leagues/${res.data.id}`, { replace: true });
    } catch (err) {
      setFailed(err.response?.status === 404 ? "notFound" : "error");
      setJoining(false);
    }
  };

  const button = "flex min-h-12 w-full items-center justify-center rounded-lg px-5 font-semibold transition";

  return (
    <div className="mx-auto mt-8 max-w-md px-3">
      <div className="rounded-2xl border bg-white p-6 text-center shadow-sm">
        {failed && (
          <>
            <p role="alert" className="mb-4">{t(`leagues.${failed}`)}</p>
            <Link to="/leagues" className="font-semibold text-blue-600 hover:underline">{t("leagues.title")}</Link>
          </>
        )}
        {!failed && !invite && <p className="text-gray-600">{t("common.loading")}</p>}
        {!failed && invite && (
          <>
            <p className="text-gray-600">{t("leagues.invited")}</p>
            <h1 className="my-1 break-words text-3xl font-bold">{invite.name}</h1>
            <p className="mb-6 text-gray-600">
              {t("leagues.members", { count: invite.member_count })}
              {invite.owner && ` · ${t("leagues.ownerIs", { username: invite.owner })}`}
            </p>
            {user ? (
              <button
                type="button"
                onClick={join}
                disabled={joining}
                className={`${button} bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50`}
              >
                {t("leagues.accept")}
              </button>
            ) : (
              <>
                <p className="mb-3">{t("leagues.needAccount")}</p>
                <div className="space-y-2">
                  <Link to="/register" className={`${button} bg-blue-600 text-white hover:bg-blue-700`}>
                    {t("register")}
                  </Link>
                  <Link to="/login" className={`${button} bg-blue-50 text-blue-600 hover:bg-blue-100`}>
                    {t("login")}
                  </Link>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
