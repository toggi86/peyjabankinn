import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "../api/client";

const tabClass = ({ isActive }) =>
  `flex min-h-11 max-w-[14rem] shrink-0 items-center rounded-full px-4 font-semibold transition ${
    isActive ? "bg-blue-600 text-white" : "border border-gray-300 bg-white text-gray-900 hover:bg-blue-50"
  }`;

/** Switches between the leaderboard of everyone and of the user's leagues. */
export default function LeagueTabs({ current }) {
  const { t } = useTranslation();
  const [leagues, setLeagues] = useState([]);

  useEffect(() => {
    api.get("leagues/").then((res) => setLeagues(res.data)).catch((err) => console.error(err));
  }, [current?.name]);

  return (
    <nav aria-label={t("leagues.title")} className="-mx-3 mb-4 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0">
      <NavLink to="/scores" className={tabClass}>{t("leagues.everyone")}</NavLink>
      {leagues.map((league) => (
        <NavLink key={league.id} to={`/leagues/${league.id}`} className={tabClass}>
          <span className="truncate">{league.name}</span>
        </NavLink>
      ))}
      <NavLink
        to="/leagues"
        end
        className="flex min-h-11 shrink-0 items-center whitespace-nowrap px-2 font-semibold text-blue-600 hover:underline"
      >
        + {t("leagues.title")}
      </NavLink>
    </nav>
  );
}
