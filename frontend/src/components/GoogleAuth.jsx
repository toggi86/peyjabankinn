import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/client";
import { useAuth } from "../context/AuthContext.jsx";
import { loadScript, useAuthConfig } from "../utils/authConfig";

const SCRIPT = "https://accounts.google.com/gsi/client";
const INPUT = "w-full border rounded-lg px-3 py-2.5 focus:ring focus:ring-blue-300 outline-none";

// Google refuses to log people in inside the browsers of these apps
const IN_APP_BROWSER = /FBAN|FBAV|FB_IAB|Instagram|; wv\)/.test(navigator.userAgent);

function GoogleButton({ clientId, onCredential }) {
  const box = useRef(null);
  const { i18n } = useTranslation();

  useEffect(() => {
    let active = true;
    loadScript(SCRIPT).then(
      () => {
        if (!active) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (res) => onCredential(res.credential),
        });
        box.current.replaceChildren();
        window.google.accounts.id.renderButton(box.current, {
          size: "large",
          text: "continue_with",
          logo_alignment: "center",
          width: Math.min(box.current.offsetWidth, 400),
          locale: i18n.language,
        });
      },
      () => {} // blocked or offline, the form above still works
    );
    return () => {
      active = false;
    };
  }, [clientId, onCredential, i18n.language]);

  return <div ref={box} className="flex min-h-11 justify-center" />;
}

/**
 * Shows the login or registration form with a Google button below it. Google users who are new
 * here, or already have a user with the same email, get one more step in place of the form.
 */
export default function GoogleAuth({ children }) {
  const { t } = useTranslation();
  const { login } = useAuth();
  const { google_client_id: clientId } = useAuthConfig();

  const [credential, setCredential] = useState("");
  const [step, setStep] = useState(null);
  const [form, setForm] = useState({ full_name: "", username: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const reset = (message = "") => {
    setStep(null);
    setError(message);
    setForm({ full_name: "", username: "", password: "" });
  };

  const send = async (data) => {
    setSubmitting(true);
    setError("");
    try {
      const { data: res } = await api.post("auth/google/", data);
      if (res.access) return login(res.access, res.refresh);
      setCredential(data.credential);
      setForm((prev) => ({ ...prev, full_name: res.full_name || "" }));
      setStep(res.step);
    } catch (err) {
      const { status, data: errors } = err.response || {};
      if (status === 429) setError(t("auth.login.tooMany"));
      else if (errors?.password) setError(t("auth.google.wrongPassword"));
      else if (errors?.username) setError(t("auth.google.usernameTaken"));
      else reset(t("auth.google.error")); // the credential may have expired, so start over
    } finally {
      setSubmitting(false);
    }
  };

  // The button keeps its first callback, so it must not depend on the state of this render
  const sendRef = useRef(send);
  sendRef.current = send;
  const [onCredential] = useState(() => (value) => sendRef.current({ credential: value }));

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    const { password, username, full_name } = form;
    send(step === "link" ? { credential, password } : { credential, username, full_name });
  };

  const message = error && <p className="text-sm text-red-600 text-center">{error}</p>;

  if (!step) {
    return (
      <>
        {children}
        {clientId && (
          <div className="mt-5 flex flex-col gap-4">
            <div className="flex items-center gap-3 text-sm text-gray-500">
              <span className="h-px flex-1 bg-gray-300" />
              {t("auth.google.or")}
              <span className="h-px flex-1 bg-gray-300" />
            </div>
            {IN_APP_BROWSER ? (
              <p className="text-sm text-gray-600 text-center">{t("auth.google.inAppBrowser")}</p>
            ) : (
              <GoogleButton clientId={clientId} onCredential={onCredential} />
            )}
            {message}
          </div>
        )}
      </>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold text-center">{t(`auth.google.${step}Title`)}</h1>
      <p className="text-sm text-gray-600 text-center">{t(`auth.google.${step}Text`)}</p>

      {step === "link" ? (
        <>
          <input
            name="password"
            type="password"
            value={form.password}
            onChange={handleChange}
            placeholder={t("auth.login.password")}
            aria-label={t("auth.login.password")}
            autoComplete="current-password"
            required
            autoFocus
            className={INPUT}
          />
          <Link to="/reset-password" className="text-right text-sm text-blue-600 hover:underline">
            {t("auth.login.forgotPassword")}
          </Link>
        </>
      ) : (
        <>
          <input
            name="full_name"
            value={form.full_name}
            onChange={handleChange}
            placeholder={t("auth.register.fullName")}
            aria-label={t("auth.register.fullName")}
            autoComplete="name"
            maxLength={150}
            required
            className={INPUT}
          />
          <input
            name="username"
            value={form.username}
            onChange={handleChange}
            placeholder={t("auth.register.username")}
            aria-label={t("auth.register.username")}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            maxLength={150}
            required
            autoFocus
            className={INPUT}
          />
        </>
      )}

      {message}

      <button
        type="submit"
        disabled={submitting}
        className={`w-full min-h-12 rounded-lg font-semibold text-white transition ${
          submitting ? "bg-blue-400 cursor-not-allowed" : "bg-blue-600 hover:bg-blue-700"
        }`}
      >
        {t(`auth.google.${step}Submit`)}
      </button>
      <button type="button" onClick={() => reset()} className="text-sm text-gray-600 hover:underline">
        {t("auth.google.cancel")}
      </button>
    </form>
  );
}
