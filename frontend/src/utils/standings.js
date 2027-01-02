import { getStages } from "./stages.js";

/** The result, or the live score while the match is played. Null before that. */
function scoreOf(match) {
  if (match.score_home != null && match.score_away != null) return [match.score_home, match.score_away];
  if (match.live_status && match.live_home != null && match.live_away != null) return [match.live_home, match.live_away];
  return null;
}

export const isLive = (match) => Boolean(match.live_status) && match.score_home == null && scoreOf(match) !== null;

/** Wins, goals and points by team name, from the matches between these teams. */
function tally(teams, matches) {
  const rows = Object.fromEntries(
    teams.map((team) => [
      team.name,
      { team, played: 0, won: 0, drawn: 0, lost: 0, scored: 0, conceded: 0, points: 0, live: false },
    ])
  );
  matches.forEach((match) => {
    const home = rows[match.team_home.name];
    const away = rows[match.team_away.name];
    const score = scoreOf(match);
    if (!home || !away || !score) return;

    [[home, score[0], score[1]], [away, score[1], score[0]]].forEach(([row, scored, conceded]) => {
      row.played += 1;
      row.scored += scored;
      row.conceded += conceded;
      if (scored > conceded) row.won += 1;
      else if (scored < conceded) row.lost += 1;
      else row.drawn += 1;
      row.points = row.won * 2 + row.drawn;
      row.live ||= isLive(match);
    });
  });
  return rows;
}

const byGoals = (a, b) => b.scored - b.conceded - (a.scored - a.conceded) || b.scored - a.scored;

/**
 * The table of one group. As in the IHF regulations, teams with equal points
 * are ranked by points, goal difference and goals in the matches between them,
 * and then by goal difference and goals in the whole group.
 */
export function groupTable(teams, matches) {
  const rows = Object.values(tally(teams, matches));
  const between = {};
  rows.forEach(({ points }) => {
    between[points] ??= tally(
      rows.filter((row) => row.points === points).map((row) => row.team),
      matches
    );
  });
  return rows.sort((a, b) => {
    if (a.points !== b.points) return b.points - a.points;
    const [headA, headB] = [a, b].map((row) => between[row.points][row.team.name]);
    return (
      headB.points - headA.points ||
      byGoals(headA, headB) ||
      byGoals(a, b) ||
      a.team.name.localeCompare(b.team.name, "is")
    );
  });
}

function tablesOf(stageMatches, countedMatches) {
  const groups = {};
  stageMatches.forEach((match) => {
    (groups[match.group] ??= []).push(match);
  });
  return Object.keys(groups)
    .sort()
    .map((group) => {
      const teams = {};
      groups[group].forEach(({ team_home, team_away }) => {
        teams[team_home.name] = team_home;
        teams[team_away.name] = team_away;
      });
      return { group, rows: groupTable(Object.values(teams), countedMatches) };
    });
}

// The best three of four go on from the 8 groups of a World Championship,
// the best two from the 6 groups of a European Championship
const ADVANCE_BY_GROUPS = { 6: 2, 8: 3 };

/** Tables for the groups and the main round, and the matches after that. Needs all matches of the competition. */
export function getStandings(matches) {
  const stages = getStages(matches);
  const inGroups = matches.filter((match) => typeof stages[match.id] === "number");
  const inMainRound = matches.filter((match) => stages[match.id] === "main");

  const groups = tablesOf(inGroups, inGroups);
  return {
    groups: groups.map((table) => ({
      ...table,
      advance: table.rows.length === 4 ? ADVANCE_BY_GROUPS[groups.length] ?? 0 : 0,
    })),
    // Teams from the same group do not meet again: that result counts in the main round too
    main: tablesOf(inMainRound, [...inGroups, ...inMainRound]).map((table) => ({
      ...table,
      // Smaller groups are for the places at the bottom
      advance: table.rows.length === 6 ? 2 : 0,
    })),
    knockout: matches.filter((match) => stages[match.id] === "knockout"),
  };
}
