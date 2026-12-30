from django.urls import path, include
from .views import AuthConfigView, GoogleLoginView, LoginView, MeView, RefreshView, RegisterView

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='token_obtain_pair'),
    path('google/', GoogleLoginView.as_view(), name='google_login'),
    path('config/', AuthConfigView.as_view(), name='auth_config'),
    path('refresh/', RefreshView.as_view(), name='token_refresh'),
    path('me/', MeView.as_view(), name='me'),
    path("password-reset/", include("django_rest_passwordreset.urls", namespace="password_reset")),
]

