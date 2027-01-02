from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .leagues import LeagueViewSet
from .views import (
    BonusChoicesViewSet,
    BonusQuestionViewSet,
    BonusQuestionChoicesViewSet,
    CompetitionViewSet,
    GameViewSet,
    leaderboard,
    ParticipantViewSet,
    player_guesses,
    TeamViewSet,
    UserBonusAnswerViewSet,
    UserGuessViewSet,
)

router = DefaultRouter()
router.register(r'teams', TeamViewSet, basename='team')
router.register(r'matches', GameViewSet, basename='match')
router.register(r'guesses', UserGuessViewSet, basename='guess')
router.register("bonus-choices", BonusChoicesViewSet)
router.register("bonus-questions", BonusQuestionViewSet)
router.register("bonus-question-choices", BonusQuestionChoicesViewSet)
router.register("bonus-answers", UserBonusAnswerViewSet, basename="bonus-answers")
router.register(r"competitions", CompetitionViewSet, basename="competition")
router.register(r"participants", ParticipantViewSet, basename="participant")
router.register(r"leagues", LeagueViewSet, basename="league")

urlpatterns = [
    path('', include(router.urls)),
    path("scores/", leaderboard),
    path("scores/<str:username>/guesses/", player_guesses),
]

