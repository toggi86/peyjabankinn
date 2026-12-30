from django.db import models

from api.models import Game, Team


class PlayerStat(models.Model):
    """What one player did in one match."""
    game = models.ForeignKey(Game, on_delete=models.CASCADE, related_name="player_stats")
    team = models.ForeignKey(Team, on_delete=models.CASCADE, related_name="player_stats")
    name = models.CharField(max_length=100, help_text="Spelled the same in every match, or it counts as two players.")
    number = models.PositiveSmallIntegerField(blank=True, null=True)
    goals = models.PositiveSmallIntegerField(default=0)
    shots = models.PositiveSmallIntegerField(default=0)
    # Goalkeepers
    saves = models.PositiveSmallIntegerField(default=0)
    shots_faced = models.PositiveSmallIntegerField(default=0)
    penalty_saves = models.PositiveSmallIntegerField(default=0, help_text="7 m throws saved, also counted in saves.")
    suspensions = models.PositiveSmallIntegerField(default=0, help_text="2 minute suspensions")
    red_card = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["game", "team", "name"], name="one_stat_per_player_and_game"),
        ]
        ordering = ["game", "team", "number", "name"]

    def __str__(self):
        return f"{self.name} ({self.team}) in {self.game}"
