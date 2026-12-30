import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import AuthLayout from "../components/AuthLayout";
import GoogleAuth from "../components/GoogleAuth";
import Turnstile from "../components/Turnstile";
import api from "../api/client";
import { useAuth } from "../context/AuthContext.jsx";
import { useAuthConfig } from "../utils/authConfig";

export default function Register() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { token } = useAuth();
  const { turnstile_site_key: siteKey } = useAuthConfig();

  const [form, setForm] = useState({
    full_name: "",
    username: "",
    email: "",
    password: "",
  });

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [botToken, setBotToken] = useState("");
  const [attempt, setAttempt] = useState(0); // a new bot check for each attempt, a token works once
  const handleBotToken = useCallback((value) => setBotToken(value), []);

  useEffect(() => {
    if (token) {
      navigate("/matches", { replace: true });
    }
  }, [token, navigate]);

  const handleChange = (e) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
    setErrors((prev) => ({ ...prev, [e.target.name]: null }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrors({});

    try {
      await api.post("auth/register/", { ...form, turnstile: botToken });
      navigate("/login");
    } catch (err) {
      const data = err.response?.data;

      setBotToken("");
      setAttempt((n) => n + 1);

      if (err.response?.status === 429) {
        setErrors({ general: t("auth.login.tooMany") });
      } else if (data?.turnstile) {
        setErrors({ general: t("auth.register.botCheck") });
      } else if (data && typeof data === "object") {
        setErrors(data); // DRF field errors
      } else {
        setErrors({ general: t("auth.register.error") });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <GoogleAuth>
      <h1 className="text-3xl font-bold text-center mb-6">
        {t("auth.register.title")}
      </h1>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Full name */}
        <div>
          <input
            name="full_name"
            value={form.full_name}
            placeholder={t("auth.register.fullName")}
            aria-label={t("auth.register.fullName")}
            onChange={handleChange}
            autoComplete="name"
            maxLength={150}
            required
            className="w-full border rounded-lg px-3 py-2.5 focus:ring focus:ring-blue-300 outline-none"
          />
          {errors.full_name && (
            <p className="text-xs text-red-600 mt-1">
              {errors.full_name[0]}
            </p>
          )}
        </div>

        {/* Username */}
        <div>
          <input
            name="username"
            value={form.username}
            placeholder={t("auth.register.username")}
            onChange={handleChange}
            className="w-full border rounded-lg px-3 py-2.5 focus:ring focus:ring-blue-300 outline-none"
          />
          {errors.username && (
            <p className="text-xs text-red-600 mt-1">
              {errors.username[0]}
            </p>
          )}
        </div>

        {/* Email */}
        <div>
          <input
            name="email"
            type="email"
            value={form.email}
            placeholder={t("auth.register.email")}
            onChange={handleChange}
            className="w-full border rounded-lg px-3 py-2.5 focus:ring focus:ring-blue-300 outline-none"
          />
          {errors.email && (
            <p className="text-xs text-red-600 mt-1">
              {errors.email[0]}
            </p>
          )}
        </div>

        {/* Password */}
        <div>
          <input
            name="password"
            type="password"
            value={form.password}
            placeholder={t("auth.register.password")}
            onChange={handleChange}
            className="w-full border rounded-lg px-3 py-2.5 focus:ring focus:ring-blue-300 outline-none"
          />
          {errors.password && (
            <p className="text-xs text-red-600 mt-1">
              {t("auth.passwordRules")}
            </p>
          )}
        </div>

        {siteKey && <Turnstile key={attempt} siteKey={siteKey} onToken={handleBotToken} />}

        {/* General error */}
        {errors.general && (
          <div className="text-sm text-red-600 text-center">
            {errors.general}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || (siteKey && !botToken)}
          className={`w-full min-h-12 rounded-lg font-semibold text-white transition ${
            submitting || (siteKey && !botToken)
              ? "bg-blue-400 cursor-not-allowed"
              : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          {submitting
            ? t("auth.register.submitting")
            : t("auth.register.submit")}
        </button>
      </form>
      </GoogleAuth>
    </AuthLayout>
  );
}
