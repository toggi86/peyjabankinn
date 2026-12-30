from django.db import IntegrityError, transaction

from api.models import Team
from api.tests import ApiTestCase
from stats.models import PlayerStat


class TeamPlayersTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.client.force_authenticate(self.user)
        self.first = self.game(self.past, -3)
        self.second = self.game(self.past, -1)

    def stat(self, game, name, team=None, **kwargs):
        return PlayerStat.objects.create(game=game, team=team or self.home, name=name, **kwargs)

    def get(self, code="IS", competition=None):
        return self.client.get(f"/api/teams/{code}/players/", {"competition": (competition or self.past).id})

    def test_totals_over_all_matches(self):
        self.stat(self.first, "Ómar", number=11, goals=7, shots=9, suspensions=1)
        self.stat(self.second, "Ómar", number=11, goals=3, shots=6, suspensions=2, red_card=True)
        self.stat(self.first, "Björgvin", number=1, saves=12, shots_faced=35, penalty_saves=2)
        data = self.get().data
        self.assertEqual(data["matches"], 2)
        self.assertEqual([p["name"] for p in data["players"]], ["Ómar", "Björgvin"])
        self.assertEqual(data["players"][0], {
            "name": "Ómar", "number": 11, "matches": 2, "goals": 10, "shots": 15, "saves": 0,
            "shots_faced": 0, "penalty_saves": 0, "suspensions": 3, "red_cards": 1,
        })
        self.assertEqual(data["players"][1]["penalty_saves"], 2)

    def test_other_teams_and_competitions_are_left_out(self):
        self.stat(self.first, "Ómar", goals=7)
        self.stat(self.first, "Yoshida", team=self.away, goals=5)
        self.stat(self.game(self.future, 11), "Ómar", goals=9)
        self.assertEqual([(p["name"], p["goals"]) for p in self.get().data["players"]], [("Ómar", 7)])

    def test_country_code_in_any_case(self):
        self.assertEqual(self.get("is").status_code, 200)
        self.assertEqual(self.get("XX").status_code, 404)

    def test_country_stored_under_two_names(self):
        Team.objects.create(name="Ísland", country_code="IS")
        self.stat(self.first, "Ómar", goals=7)
        self.assertEqual(len(self.get().data["players"]), 1)

    def test_login_is_needed(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.get().status_code, 401)

    def test_a_player_has_one_row_per_match(self):
        self.stat(self.first, "Ómar", goals=7)
        with self.assertRaises(IntegrityError), transaction.atomic():
            self.stat(self.first, "Ómar", goals=1)
