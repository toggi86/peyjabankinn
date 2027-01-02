import assert from "node:assert/strict";
import test from "node:test";
import { getStandings, groupTable } from "./standings.js";

let id = 0;
const team = (name) => ({ name });
const match = (home, away, score, group = "A", extra = {}) => {
  id += 1;
  return {
    id,
    team_home: team(home),
    team_away: team(away),
    match_date: new Date(Date.UTC(2027, 0, 1, id)).toISOString(),
    score_home: score?.[0] ?? null,
    score_away: score?.[1] ?? null,
    live_home: null,
    live_away: null,
    live_status: "",
    group,
    ...extra,
  };
};
const names = (rows) => rows.map((row) => row.team.name);
const table = (matches) => groupTable(["a", "b", "c", "d"].map(team), matches);

/** Every team of a group beats those after it by one goal more for each step. */
const playGroup = (group, teams) =>
  [[0, 3], [1, 2], [0, 2], [1, 3], [0, 1], [2, 3]].map(([i, j]) =>
    match(teams[i], teams[j], [30, 30 - (j - i)], group)
  );

test("counts wins, draws, losses, goals and points", () => {
  const rows = table([match("a", "b", [30, 25]), match("a", "c", [28, 28]), match("a", "d", null)]);
  const { played, won, drawn, lost, scored, conceded, points } = rows[0];
  assert.equal(rows[0].team.name, "a");
  assert.deepEqual([played, won, drawn, lost, scored, conceded, points], [2, 1, 1, 0, 58, 53, 3]);
});

test("the match between two level teams counts before goal difference", () => {
  const rows = table([
    match("a", "b", [25, 24]), match("a", "c", [20, 30]), match("a", "d", [30, 29]),
    match("b", "c", [40, 20]), match("b", "d", [40, 20]), match("c", "d", [20, 30]),
  ]);
  assert.deepEqual(names(rows), ["a", "b", "d", "c"]);
});

test("three level teams are ranked by the matches between them only", () => {
  const rows = table([
    match("a", "b", [30, 29]), match("b", "c", [30, 25]), match("c", "a", [30, 28]),
    match("a", "d", [50, 10]), match("b", "d", [30, 29]), match("c", "d", [40, 10]),
  ]);
  // Between them: b +4, a -1, c -3
  assert.deepEqual(names(rows), ["b", "a", "c", "d"]);
});

test("goals in the whole group decide when the teams drew", () => {
  const rows = table([match("a", "b", [25, 25]), match("a", "c", [26, 25]), match("b", "c", [30, 20])]);
  assert.deepEqual(names(rows).slice(0, 2), ["b", "a"]);
});

test("a live score counts and is marked, a missing one does not", () => {
  const live = { live_home: 10, live_away: 12, live_status: "first_half" };
  const rows = table([match("a", "b", null, "A", live), match("c", "d", null)]);
  assert.deepEqual([rows[0].team.name, rows[0].points, rows[0].live], ["b", 2, true]);
  assert.equal(rows.find((row) => row.team.name === "c").played, 0);
});

test("results between teams from the same group are carried into the main round", () => {
  const first = "ABCDEFGH".split("").flatMap((g) => playGroup(g, [1, 2, 3, 4].map((n) => g + n)));
  const mainRound = [
    match("A1", "B3", [30, 20], "I"), match("B1", "A2", [30, 20], "I"), match("A3", "B2", [30, 20], "I"),
    match("C1", "D1", null, "II"),
  ];
  const { groups, main, knockout } = getStandings([...first, ...mainRound]);

  assert.equal(groups.length, 8);
  assert.deepEqual([groups[0].advance, names(groups[0].rows)], [3, ["A1", "A2", "A3", "A4"]]);
  // Unchanged by the main round
  assert.equal(groups[0].rows[0].played, 3);

  assert.deepEqual([main[0].group, main[0].advance, main[0].rows.length], ["I", 2, 6]);
  const a1 = main[0].rows.find((row) => row.team.name === "A1");
  // Against A2, A3 and B3, but not A4
  assert.deepEqual([a1.played, a1.points, a1.scored, a1.conceded], [3, 6, 90, 77]);
  assert.equal(knockout.length, 0);
});

test("matches after the main round are knockout matches", () => {
  const rounds = Array.from({ length: 7 }, () => match("a", "b", [30, 20]));
  assert.deepEqual(getStandings(rounds).knockout, [rounds[6]]);
});
