import { Link } from "react-router-dom";

/** The team's name, opening its page. Plain text if the team has no country code. */
export default function TeamLink({ team, className = "" }) {
  if (!team.country_code) return <span className={className}>{team.name}</span>;
  return (
    <Link
      to={`/teams/${team.country_code.toUpperCase()}`}
      className={`hover:text-blue-600 hover:underline ${className}`}
    >
      {team.name}
    </Link>
  );
}
