from django.contrib import admin
from django.http import HttpResponse

from .throttles import FailedLoginThrottle, LoginThrottle


def admin_login(request):
    """The admin login page, with the same limits as the login of the app."""
    if request.method != "POST":
        return admin.site.login(request)

    if not all([throttle().allow_request(request, None) for throttle in (LoginThrottle, FailedLoginThrottle)]):
        return HttpResponse("Too many attempts. Try again later.", status=429, content_type="text/plain")

    response = admin.site.login(request)
    if response.status_code == 200:  # the form again, a successful login redirects
        FailedLoginThrottle.record(request)
    return response
