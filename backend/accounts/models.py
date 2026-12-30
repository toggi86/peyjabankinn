from django.conf import settings
from django.db import models


class GoogleAccount(models.Model):
    """The Google account a user signs in with. Google never reuses or changes `sub`, unlike the email."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="google_account")
    sub = models.CharField(max_length=255, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Google account of {self.user}"
