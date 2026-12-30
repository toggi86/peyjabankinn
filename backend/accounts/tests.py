from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.models import GoogleAccount

User = get_user_model()

PASSWORD = "pass-1234-word"


class AccountsTestCase(APITestCase):
    def setUp(self):
        cache.clear()  # attempts are counted in the cache
        self.user = User.objects.create_user("anna", "anna@example.com", PASSWORD)

    def post(self, path, data, **extra):
        return self.client.post(f"/api/auth/{path}/", data, **extra)

    def register(self, username, **data):
        return self.post("register", {
            "username": username, "email": f"{username}@example.com", "password": PASSWORD,
            "full_name": "Test User", **data,
        })

    def me(self, access):
        return self.client.get("/api/auth/me/", HTTP_AUTHORIZATION=f"Bearer {access}")


class LimitTests(AccountsTestCase):
    def test_failed_logins_are_limited_per_address_across_usernames(self):
        def login(username, password, ip="10.0.0.1"):
            return self.post(
                "login", {"username": username, "password": password}, HTTP_X_FORWARDED_FOR=ip
            ).status_code

        self.assertEqual({login(f"user{i}", "wrong") for i in range(50)}, {401})
        self.assertEqual(login("anna", PASSWORD), 429)
        self.assertEqual(login("anna", PASSWORD, ip="10.0.0.2"), 200)

    def test_successful_logins_are_not_counted_per_address(self):
        users = [User.objects.create_user(f"user{i}", password=PASSWORD) for i in range(60)]
        codes = {self.post("login", {"username": u.username, "password": PASSWORD}).status_code for u in users}
        self.assertEqual(codes, {200})

    def test_admin_login_is_limited(self):
        User.objects.create_superuser("boss", "boss@example.com", PASSWORD)

        def login(password):
            return self.client.post("/admin/login/", {"username": "boss", "password": password}).status_code

        self.assertEqual({login("wrong") for _ in range(9)}, {200})
        self.assertEqual(login(PASSWORD), 302)
        self.assertEqual(self.client.get("/admin/").status_code, 200)
        self.assertEqual(login(PASSWORD), 429)

    def test_registrations_are_limited_per_address(self):
        self.assertEqual({self.register(f"user{i}").status_code for i in range(40)}, {201})
        self.assertEqual(self.register("last").status_code, 429)

    def test_password_resets_are_limited_per_mailbox(self):
        codes = [
            self.post("password-reset", {"email": email}).status_code
            for email in ["anna@example.com"] * 5 + ["Anna@example.com", "other@example.com"]
        ]
        self.assertEqual(codes, [200] * 5 + [429, 200])
        self.assertEqual(len(mail.outbox), 5)


class SessionTests(AccountsTestCase):
    def test_refreshing_extends_the_session(self):
        old = RefreshToken.for_user(self.user)
        old.set_exp(lifetime=timedelta(days=1))
        res = self.post("refresh", {"refresh": str(old)})
        self.assertGreater(RefreshToken(res.data["refresh"])["exp"], old["exp"] + 50 * 24 * 3600)
        self.assertEqual(self.me(res.data["access"]).status_code, 200)

    def test_deleted_user_is_logged_out(self):
        token = str(RefreshToken.for_user(self.user))
        self.user.delete()
        self.assertEqual(self.post("refresh", {"refresh": token}).status_code, 401)

    def test_new_password_logs_out_every_device(self):
        tokens = self.post("login", {"username": "anna", "password": PASSWORD}).data
        self.user.set_password("different-pass-1")
        self.user.save()
        self.assertEqual(self.me(tokens["access"]).status_code, 401)
        refreshed = self.post("refresh", {"refresh": tokens["refresh"]}).data
        self.assertEqual(self.me(refreshed["access"]).status_code, 401)


class RegisterTests(AccountsTestCase):
    def test_username_must_be_unique_ignoring_case_and_not_an_email(self):
        for username in ("Anna", "bjorn@example.com"):
            res = self.register(username, email="new@example.com")
            self.assertEqual(res.status_code, 400)
            self.assertIn("username", res.data)

    def test_email_is_required(self):
        res = self.post("register", {"username": "new", "password": PASSWORD, "full_name": "New"})
        self.assertIn("email", res.data)

    @override_settings(TURNSTILE_SITE_KEY="site", TURNSTILE_SECRET_KEY="secret")
    def test_bot_check(self):
        self.assertEqual(self.client.get("/api/auth/config/").data["turnstile_site_key"], "site")
        self.assertIn("turnstile", self.register("new").data)
        with patch("accounts.turnstile.urlopen") as urlopen:
            answer = urlopen.return_value.__enter__.return_value
            answer.read.return_value = b'{"success": false}'
            self.assertIn("turnstile", self.register("new", turnstile="bad").data)
            answer.read.return_value = b'{"success": true}'
            self.assertEqual(self.register("new", turnstile="good").status_code, 201)
            urlopen.side_effect = OSError
            self.assertEqual(self.register("new2", turnstile="good").status_code, 201)


class GoogleTests(AccountsTestCase):
    def google(self, email="anna@example.com", sub="1", **data):
        claims = {"sub": sub, "email": email, "name": "Anna Jónsdóttir"}
        with patch("accounts.google.verify", return_value=claims):
            return self.post("google", {"credential": "x", **data})

    def username(self, res):
        return self.me(res.data["access"]).data["username"]

    def test_existing_user_is_linked_with_the_password_once(self):
        res = self.google("Anna@Example.com")
        self.assertEqual(res.data, {"step": "link"})
        self.assertEqual(self.google(password="wrong").status_code, 400)
        self.assertFalse(GoogleAccount.objects.exists())
        self.assertEqual(self.username(self.google(password=PASSWORD)), "anna")
        # Afterwards Google is enough, also when the email there has changed
        self.assertEqual(self.username(self.google("new@example.com")), "anna")

    def test_password_guesses_when_linking_are_limited(self):
        self.assertEqual({self.google(password="wrong").status_code for _ in range(50)}, {400})
        self.assertEqual(self.google(password=PASSWORD).status_code, 429)

    def test_an_email_of_a_user_cannot_be_registered_again(self):
        self.assertEqual(self.google(username="new", full_name="New").data, {"step": "link"})
        self.assertEqual(User.objects.count(), 1)

    def test_shared_email_and_password_is_not_guessed(self):
        User.objects.create_user("anna2", "anna@example.com", PASSWORD)
        self.assertEqual(self.google(password=PASSWORD).status_code, 400)

    def test_new_user_picks_a_username(self):
        res = self.google("new@gmail.com")
        self.assertEqual(res.data, {"step": "register", "full_name": "Anna Jónsdóttir"})
        self.assertIn("username", self.google("new@gmail.com", username="ANNA", full_name="New").data)

        res = self.google("new@gmail.com", username="new", full_name="New User")
        self.assertEqual(self.username(res), "new")
        user = User.objects.get(username="new")
        self.assertEqual((user.email, user.get_full_name()), ("new@gmail.com", "New User"))
        self.assertFalse(user.has_usable_password())
        self.assertEqual(self.username(self.google("new@gmail.com")), "new")

        # They can add a password by email
        self.post("password-reset", {"email": "new@gmail.com"})
        self.assertEqual(mail.outbox[0].to, ["new@gmail.com"])

    def test_inactive_user_cannot_log_in(self):
        self.google(password=PASSWORD)
        User.objects.update(is_active=False)
        self.assertEqual(self.google().status_code, 400)
        self.assertEqual(self.google(sub="2", password=PASSWORD).status_code, 400)

    def test_invalid_credentials_are_refused(self):
        self.assertEqual(self.post("google", {"credential": "x"}).status_code, 400)  # not set up
        with override_settings(GOOGLE_CLIENT_ID="client"):
            for data in ({}, {"credential": "x"}, {"credential": "a.b.c"}):
                self.assertEqual(self.post("google", data).status_code, 400)
            for claims in ({"email_verified": False}, {}):
                with patch("accounts.google.id_token.verify_oauth2_token",
                           return_value={"sub": "1", "email": "anna@example.com", **claims}):
                    self.assertEqual(self.post("google", {"credential": "x"}).status_code, 400)
