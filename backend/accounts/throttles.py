import hashlib

from rest_framework.throttling import SimpleRateThrottle


def _posted(request, field):
    data = getattr(request, "data", None)
    if data is None:
        data = request.POST  # the admin login is a plain Django view
    value = data.get(field, "") if hasattr(data, "get") else ""
    return str(value).strip().lower()


class _Throttle(SimpleRateThrottle):
    def ident(self, request):
        return self.get_ident(request)

    def get_cache_key(self, request, view):
        return self.cache_format % {
            "scope": self.scope,
            "ident": hashlib.sha256(self.ident(request).encode()).hexdigest(),
        }


class LoginThrottle(_Throttle):
    """
    Limits login attempts per username and IP address.
    Not per IP alone, since many players can share one network.
    """
    scope = "login"

    def ident(self, request):
        return f"{self.get_ident(request)}:{_posted(request, 'username')}"


class FailedLoginThrottle(_Throttle):
    """Limits failed logins per IP address, whatever the username. Successful logins are not counted."""
    scope = "login_failed"

    def throttle_success(self):
        return True  # only record() counts

    @classmethod
    def record(cls, request):
        throttle = cls()
        if throttle.allow_request(request, None):
            throttle.history.insert(0, throttle.now)
            throttle.cache.set(throttle.key, throttle.history, throttle.duration)


class RegisterThrottle(_Throttle):
    scope = "register"


class PasswordResetAddressThrottle(_Throttle):
    scope = "password_reset"


class PasswordResetEmailThrottle(_Throttle):
    """Keeps one mailbox from being flooded, wherever the requests come from."""
    scope = "password_reset_email"

    def ident(self, request):
        return _posted(request, "email")
