from api.models import League, UserBonusAnswer, UserGuess
from api.tests import ApiTestCase


class LeagueTests(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.client.force_authenticate(self.user)
        self.league = League.objects.get(pk=self.client.post("/api/leagues/", {"name": "Vinnan"}).data["id"])
        self.url = f"/api/leagues/{self.league.id}/"
        self.invite = f"/api/leagues/invite/{self.league.code}/"

    def join(self, user):
        self.client.force_authenticate(user)
        return self.client.post(self.invite)

    def test_creator_is_owner_and_member(self):
        self.assertEqual(self.client.get("/api/leagues/").data, [{
            "id": self.league.id, "name": "Vinnan", "code": self.league.code, "owner": "anna", "member_count": 1,
        }])
        self.assertEqual(self.client.post("/api/leagues/", {"name": "  "}).status_code, 400)

    def test_login_is_required(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/leagues/").status_code, 401)
        self.assertEqual(self.client.post(self.invite).status_code, 401)

    def test_only_members_see_a_league(self):
        for user in (self.other, self.staff):
            self.client.force_authenticate(user)
            self.assertEqual(self.client.get("/api/leagues/").data, [])
            self.assertEqual(self.client.get(self.url).status_code, 404)
            self.assertEqual(self.client.get(f"/api/scores/?league={self.league.id}").status_code, 404)
            self.assertEqual(self.client.post(f"{self.url}new_code/").status_code, 404)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(f"/api/scores/?league={self.league.id}").status_code, 404)

    def test_invite_can_be_seen_before_signing_up(self):
        self.client.force_authenticate(None)
        res = self.client.get(self.invite)
        self.assertEqual(res.data, {"name": "Vinnan", "owner": "anna", "member_count": 1, "id": None})
        self.assertEqual(self.client.get("/api/leagues/invite/WRONG222/").status_code, 404)

    def test_join_ignores_case_and_repeats(self):
        self.invite = self.invite.replace(self.league.code, self.league.code.lower())
        self.assertEqual(self.join(self.other).data["member_count"], 2)
        self.assertEqual(self.join(self.other).data["member_count"], 2)
        self.assertEqual(self.client.get(self.invite).data["id"], self.league.id)

    def test_only_the_owner_can_change_a_league(self):
        self.join(self.other)
        for res in (
            self.client.patch(self.url, {"name": "X"}),
            self.client.delete(self.url),
            self.client.post(f"{self.url}new_code/"),
            self.client.post(f"{self.url}remove_member/", {"username": "anna"}),
        ):
            self.assertEqual(res.status_code, 403)

        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.patch(self.url, {"name": "Y", "code": "AAAA"}).data["code"], self.league.code)
        self.assertEqual(self.client.delete(self.url).status_code, 204)

    def test_leave(self):
        self.join(self.other)
        self.assertEqual(self.client.post(f"{self.url}leave/").status_code, 204)
        self.assertEqual(self.client.get(self.url).status_code, 404)
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.post(f"{self.url}leave/").status_code, 403)

    def test_removed_member_cannot_use_the_old_code(self):
        self.join(self.other)
        self.client.force_authenticate(self.user)
        res = self.client.post(f"{self.url}remove_member/", {"username": "bjorn"})
        self.assertEqual(res.data["member_count"], 1)
        self.assertNotEqual(res.data["code"], self.league.code)
        self.assertEqual(self.join(self.other).status_code, 404)

        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.post(f"{self.url}remove_member/", {"username": "anna"}).status_code, 400)
        self.assertEqual(self.client.post(f"{self.url}remove_member/", {"username": "bjorn"}).status_code, 404)

    def test_league_outlives_its_owner(self):
        self.join(self.other)
        self.user.delete()
        self.assertIsNone(self.client.get(self.url).data["owner"])
        self.assertIsNone(self.client.get(self.invite).data["owner"])

    def test_leaderboard_has_all_members_and_nobody_else(self):
        match = self.game(self.past, -1, score_home=30, score_away=27)
        UserGuess.objects.create(user=self.other, match=match, guess_home=30, guess_away=27)
        UserGuess.objects.create(user=self.staff, match=match, guess_home=30, guess_away=27)
        question, choices = self.question(self.past)
        question.correct_choice = choices[0]
        question.save()
        for user in (self.other, self.staff):
            UserBonusAnswer.objects.create(user=user, question=question, answer=choices[0])
        self.join(self.other)

        res = self.client.get(f"/api/scores/?competition={self.past.id}&league={self.league.id}")
        self.assertEqual([(r["user"], r["points"]) for r in res.data], [("bjorn", 11), ("anna", 0)])
        everyone = self.client.get(f"/api/scores/?competition={self.past.id}").data
        self.assertEqual({r["user"] for r in everyone}, {"bjorn", "admin"})
        self.assertEqual(self.client.get("/api/scores/?league=x").status_code, 404)
