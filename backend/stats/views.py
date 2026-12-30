from django.db.models import Count, Max, Q, Sum
from django.http import Http404
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.response import Response

from api.models import Team
from stats.models import PlayerStat
from stats.report import ReportError, save_report

TOTALS = ("goals", "shots", "saves", "shots_faced", "penalty_saves", "suspensions")
MAX_REPORT_SIZE = 5 * 1024 * 1024


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def team_players(request, code):
    """The players of a team with their totals, most goals first."""
    # The same country can be stored twice, under names in two languages
    teams = Team.objects.filter(country_code__iexact=code)
    if not teams.exists():
        raise Http404
    stats = PlayerStat.objects.filter(team__in=teams)
    competition_id = request.query_params.get("competition")
    if competition_id:
        stats = stats.filter(game__competition_id=competition_id)

    players = stats.order_by().values("name").annotate(
        number=Max("number"),
        matches=Count("id"),
        red_cards=Count("id", filter=Q(red_card=True)),
        **{f"total_{field}": Sum(field) for field in TOTALS},
    )
    rows = [
        {
            "name": p["name"],
            "number": p["number"],
            "matches": p["matches"],
            "red_cards": p["red_cards"],
            **{field: p[f"total_{field}"] for field in TOTALS},
        }
        for p in players
    ]
    rows.sort(key=lambda p: (-p["goals"], -p["saves"], p["name"]))
    return Response({
        "matches": stats.values("game").distinct().count(),
        "players": rows,
    })


@api_view(["POST"])
@permission_classes([IsAdminUser])
@parser_classes([MultiPartParser])
def upload_report(request):
    """Staff send IHF's report of a match. The match is found from the teams and the date in it."""
    file = request.FILES.get("file")
    if file is None or file.size > MAX_REPORT_SIZE:
        return Response({"error": "not_a_report"}, status=400)
    try:
        game = save_report(file)
    except ReportError as e:
        return Response({"error": e.code}, status=400)
    return Response({"home": game.team_home.name, "away": game.team_away.name})
