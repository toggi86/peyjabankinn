from django.contrib.auth import get_user_model
from django.conf import settings
from django.db import transaction
from rest_framework import generics, permissions, serializers, status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from . import google, turnstile
from .models import GoogleAccount
from .serializers import NewUserSerializer, RegisterSerializer, UserSerializer
from .throttles import FailedLoginThrottle, LoginThrottle, RegisterThrottle

User = get_user_model()


class AuthConfigView(APIView):
    """The public keys the login pages need. Empty when a feature is not set up."""
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({
            "google_client_id": settings.GOOGLE_CLIENT_ID,
            "turnstile_site_key": settings.TURNSTILE_SITE_KEY if turnstile.enabled() else "",
        })


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [RegisterThrottle]

    def perform_create(self, serializer):
        # Last, since each token can only be used once
        if not turnstile.passes(self.request.data.get("turnstile")):
            raise serializers.ValidationError({"turnstile": ["The bot check failed."]})
        serializer.save()


class LoginView(TokenObtainPairView):
    throttle_classes = [LoginThrottle, FailedLoginThrottle]

    def post(self, request, *args, **kwargs):
        try:
            return super().post(request, *args, **kwargs)
        except AuthenticationFailed:
            FailedLoginThrottle.record(request)
            raise


class RefreshView(TokenRefreshView):
    def post(self, request, *args, **kwargs):
        try:
            return super().post(request, *args, **kwargs)
        except User.DoesNotExist:
            raise InvalidToken  # the user has been deleted, so the app should log out


class GoogleLoginView(APIView):
    """
    Log in with the credential from the Google button.

    Known Google accounts get tokens. Otherwise the answer is the next step, and the same
    credential is sent again with what that step asks for:
      - link: a user already has this email. Emails are not verified when registering, so the
        password is needed once before the Google account is linked to that user.
      - register: a new user picks a username.
    """
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [FailedLoginThrottle]

    def post(self, request):
        try:
            claims = google.verify(str(request.data.get("credential", "")))
        except google.GoogleUnavailable:
            return Response({"detail": "Google could not be reached."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        if not claims:
            raise serializers.ValidationError({"credential": ["Invalid Google login."]})

        account = GoogleAccount.objects.select_related("user").filter(sub=claims["sub"]).first()
        if account:
            return self.tokens(account.user)

        users = list(User.objects.filter(email__iexact=claims["email"]))
        return self.link(request, claims, users) if users else self.register(request, claims)

    def link(self, request, claims, users):
        password = request.data.get("password")
        if not password:
            return Response({"step": "link"})

        matches = [user for user in users if user.is_active and user.check_password(str(password))]
        if len(matches) != 1:
            FailedLoginThrottle.record(request)
            raise serializers.ValidationError({"password": ["Wrong password."]})

        GoogleAccount.objects.update_or_create(user=matches[0], defaults={"sub": claims["sub"]})
        return self.tokens(matches[0])

    def register(self, request, claims):
        if "username" not in request.data:
            return Response({"step": "register", "full_name": claims.get("name", "")})

        serializer = NewUserSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            user = serializer.save(email=claims["email"])
            GoogleAccount.objects.create(user=user, sub=claims["sub"])
        return self.tokens(user)

    def tokens(self, user):
        if not user.is_active:
            raise serializers.ValidationError({"credential": ["This user is not active."]})
        refresh = RefreshToken.for_user(user)
        return Response({"access": str(refresh.access_token), "refresh": str(refresh)})


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)
