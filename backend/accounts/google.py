from django.conf import settings
from google.auth.exceptions import GoogleAuthError, TransportError
from google.auth.transport import requests
from google.oauth2 import id_token


class GoogleUnavailable(Exception):
    pass


def verify(credential):
    """The claims of an ID token from the Google button, or None if it is not valid for this site."""
    if not settings.GOOGLE_CLIENT_ID:
        return None
    try:
        claims = id_token.verify_oauth2_token(
            credential, requests.Request(), settings.GOOGLE_CLIENT_ID, clock_skew_in_seconds=10
        )
    except TransportError as error:
        raise GoogleUnavailable from error
    except (GoogleAuthError, ValueError):
        return None
    return claims if claims.get("email_verified") is True and claims.get("email") else None
