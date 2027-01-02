from django.contrib import admin

from import_export.admin import ImportExportModelAdmin

from api.models import (
    Team,
    Game,
    UserGuess,
    BonusQuestion,
    BonusQuestionChoices,
    BonusChoices,
    Competition,
    League,
    Participant,
    UserBonusAnswer,
)

from .resources import GameResource

admin.site.register(Team)
admin.site.register(UserGuess)
admin.site.register(BonusQuestion)
admin.site.register(BonusQuestionChoices)
admin.site.register(BonusChoices)
admin.site.register(Competition)
admin.site.register(UserBonusAnswer)

@admin.register(League)
class LeagueAdmin(admin.ModelAdmin):
    list_display = ('name', 'owner', 'code', 'created_at')
    list_select_related = ('owner',)
    search_fields = ('name', 'code', 'owner__username')
    autocomplete_fields = ('owner', 'members')

@admin.register(Participant)
class ParticipantAdmin(admin.ModelAdmin):
    list_display = ('username', 'full_name', 'email', 'competition', 'paid')
    list_editable = ('paid',)
    list_filter = ('competition', 'paid')
    list_select_related = ('user', 'competition')
    list_per_page = 300  # all on one page, so everyone can be ticked off and saved at once
    search_fields = ('user__username', 'user__first_name', 'user__last_name', 'user__email')
    ordering = ('-competition__start_date', 'user__username')
    autocomplete_fields = ('user',)

    @admin.display(ordering='user__username')
    def username(self, obj):
        return obj.user.username

    @admin.display(description='Name', ordering='user__first_name')
    def full_name(self, obj):
        return obj.user.get_full_name()

    @admin.display(ordering='user__email')
    def email(self, obj):
        return obj.user.email

@admin.register(Game)
class GameAdmin(ImportExportModelAdmin):
    resource_class = GameResource
    list_display = ('team_home', 'team_away', 'match_date', 'group', 'competition')
    list_filter = ('competition', 'group', 'match_date')
    search_fields = ('team_home__name', 'team_away__name', 'venue')
