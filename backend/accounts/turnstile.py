import json
import logging
from urllib.parse import urlencode
from urllib.request import urlopen

from django.conf import settings

logger = logging.getLogger(__name__)

VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"


def enabled():
    return bool(settings.TURNSTILE_SITE_KEY and settings.TURNSTILE_SECRET_KEY)


def passes(token):
    """Whether Cloudflare Turnstile accepts the token. Always true when it is not set up."""
    if not enabled():
        return True
    if not token:
        return False
    data = urlencode({"secret": settings.TURNSTILE_SECRET_KEY, "response": token}).encode()
    try:
        with urlopen(VERIFY_URL, data, timeout=5) as response:
            return json.load(response).get("success") is True
    except (OSError, ValueError):
        # Registration should not stop when Cloudflare is down, and it is still rate limited
        logger.exception("Turnstile could not be reached")
        return True
