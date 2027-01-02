import React, { useRef, useState, useEffect } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useCompetition } from "../context/CompetitionContext";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "./LanguageSwitcher";
import Logo from "./Logo";

function Arrow({ open }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={`h-4 w-4 shrink-0 transition ${open ? "rotate-180" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m5 7.5 5 5 5-5" />
    </svg>
  );
}

export default function Navbar() {
  const { t } = useTranslation();

  const { token, user, logout } = useAuth();
  const { competitions = [], selectedCompetition, setSelectedCompetition } = useCompetition();

  const location = useLocation();
  const navigate = useNavigate();

  const [pickerOpen, setPickerOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navRef = useRef();

  const hideNavbar = location.pathname === "/login" || location.pathname === "/register";

  const closeMenu = () => {
    setPickerOpen(false);
    setMobileMenuOpen(false);
  };

  const handleLogout = () => {
    closeMenu();
    logout();
    setTimeout(() => navigate("/login"), 0);
  };

  useEffect(() => {
    const handler = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) closeMenu();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Newest first: any other competition is an old one
  const current = competitions[0];
  const viewingOld =
    token && current && selectedCompetition !== current.id
      ? competitions.find((c) => c.id === selectedCompetition)
      : null;

  const showPicker = token && competitions.length > 1;
  const selectedName = (viewingOld ?? current)?.name;

  const chooseCompetition = (id) => {
    setSelectedCompetition(id);
    closeMenu();
  };

  const links = [
    { to: "/matches", label: t("matches.title") },
    token && { to: "/scores", label: t("leaderboard.title") },
    { to: "/bonus", label: t("bonus.title") },
    token && { to: "/standings", label: t("standings.title") },
    token && user?.is_staff && { to: "/adminscores", label: t("admin_scores") },
    token && user?.is_staff && { to: "/adminbonus", label: t("admin_bonus") },
  ].filter(Boolean);

  const authLinks = [
    { to: "/login", label: t("auth.login.title") },
    { to: "/register", label: t("auth.register.title") },
  ];

  if (hideNavbar) return <div />;

  return (
    <>
      <nav ref={navRef} className="bg-blue-600 text-white px-4 py-3 flex justify-between items-center relative">
        {/* White, red and white stripe, as on the flag */}
        <div className="absolute inset-x-0 top-full h-2 border-y-2 border-white bg-red-600" aria-hidden="true" />

        {/* LEFT SIDE */}
        <div className="flex items-center space-x-6">
          <Link to="/" onClick={closeMenu} className="flex items-center gap-2 text-xl font-bold tracking-tight">
            <Logo className="h-11 w-11" />
            <span aria-hidden="true">Peyjabankinn</span>
          </Link>

          <div className="hidden xl:flex space-x-4 items-center">
            {links.map(({ to, label }) => (
              <Link key={to} to={to} className="hover:underline">{label}</Link>
            ))}
          </div>
        </div>

        {/* RIGHT SIDE */}
        <div className="hidden xl:flex items-center space-x-5">
          {showPicker && (
            <div className="relative">
              <button
                type="button"
                aria-label={`${t("competition.label")}: ${selectedName}`}
                aria-expanded={pickerOpen}
                onClick={() => setPickerOpen(!pickerOpen)}
                className="flex items-center gap-2 rounded-lg bg-blue-800 px-3 py-1.5"
              >
                {selectedName}
                <Arrow open={pickerOpen} />
              </button>
              {pickerOpen && (
                <div className="absolute right-0 z-50 mt-1 w-52 overflow-hidden rounded-lg border bg-white text-black shadow-lg">
                  {competitions.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={c.id === selectedCompetition}
                      onClick={() => chooseCompetition(c.id)}
                      className={`block w-full px-3 py-2 text-left hover:bg-blue-50 ${
                        c.id === selectedCompetition ? "font-semibold text-blue-600" : ""
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <LanguageSwitcher />

          {token ? (
            <button type="button" onClick={handleLogout} className="hover:underline">{t("logout")}</button>
          ) : (
            authLinks.map(({ to, label }) => (
              <Link key={to} to={to} className="hover:underline">{label}</Link>
            ))
          )}
        </div>

        {/* MOBILE HAMBURGER */}
        <button
          type="button"
          className="xl:hidden bg-blue-800 w-11 h-11 text-xl rounded-lg"
          aria-label={t("menu")}
          aria-expanded={mobileMenuOpen}
          onClick={() => (mobileMenuOpen ? closeMenu() : setMobileMenuOpen(true))}
        >
          {mobileMenuOpen ? "✕" : "☰"}
        </button>

        {/* MOBILE MENU, below the stripe */}
        {mobileMenuOpen && (
          <div className="absolute left-0 top-[calc(100%+0.5rem)] z-40 w-full bg-blue-600 px-4 shadow-lg xl:hidden">
            <div className="divide-y divide-white/20 border-b border-white/20">
              {[...links, ...(token ? [] : authLinks)].map(({ to, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={closeMenu}
                  className={({ isActive }) => `block py-3 text-lg ${isActive ? "font-bold" : ""}`}
                >
                  {label}
                </NavLink>
              ))}

              {/* Last, and folded, since few need it */}
              {showPicker && (
                <div>
                  <button
                    type="button"
                    aria-expanded={pickerOpen}
                    onClick={() => setPickerOpen(!pickerOpen)}
                    className="flex w-full items-center justify-between gap-3 py-3 text-left text-lg"
                  >
                    <span>{t("competition.label")}</span>
                    <span className="flex items-center gap-2 text-base text-blue-100">
                      {selectedName}
                      <Arrow open={pickerOpen} />
                    </span>
                  </button>
                  {pickerOpen && (
                    <div className="mb-3 overflow-hidden rounded-lg bg-white">
                      {competitions.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          aria-pressed={c.id === selectedCompetition}
                          onClick={() => chooseCompetition(c.id)}
                          className={`flex min-h-12 w-full items-center justify-between px-4 text-left ${
                            c.id === selectedCompetition ? "font-semibold text-blue-600" : "text-gray-900"
                          }`}
                        >
                          {c.name}
                          {c.id === selectedCompetition && <span aria-hidden="true">✓</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between py-2">
              <LanguageSwitcher className="min-h-11" />
              {token && (
                <button type="button" onClick={handleLogout} className="min-h-11 hover:underline">
                  {t("logout")}
                </button>
              )}
            </div>
          </div>
        )}
      </nav>

      {viewingOld && (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 bg-blue-100 px-4 py-1 text-blue-900">
          <span>{t("competition.viewing", { name: viewingOld.name })}</span>
          <button
            type="button"
            onClick={() => setSelectedCompetition(current.id)}
            className="min-h-11 font-semibold text-blue-600 underline"
          >
            {t("competition.back", { name: current.name })}
          </button>
        </div>
      )}
    </>
  );
}
