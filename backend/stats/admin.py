from django.contrib import admin

from stats.models import PlayerStat


@admin.register(PlayerStat)
class PlayerStatAdmin(admin.ModelAdmin):
    list_display = (
        "name", "number", "team", "game", "goals", "shots",
        "saves", "shots_faced", "penalty_saves", "suspensions", "red_card",
    )
    list_filter = ("game__competition", "team")
    list_select_related = ("team", "game__team_home", "game__team_away")
    search_fields = ("name", "team__name")
    autocomplete_fields = ("game",)
