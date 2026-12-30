from django.urls import path

from stats.views import team_players, upload_report

urlpatterns = [
    path("teams/<str:code>/players/", team_players),
    path("match-reports/", upload_report),
]
