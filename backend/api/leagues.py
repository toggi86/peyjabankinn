from django.shortcuts import get_object_or_404
from rest_framework import permissions, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from api.models import League, new_invite_code


class LeagueSerializer(serializers.ModelSerializer):
    owner = serializers.SlugRelatedField("username", read_only=True)
    member_count = serializers.SerializerMethodField()

    class Meta:
        model = League
        fields = ["id", "name", "code", "owner", "member_count"]
        read_only_fields = ["code"]

    def get_member_count(self, league):
        return league.members.count()


class IsLeagueOwnerOrReadOnly(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        return request.method in permissions.SAFE_METHODS or obj.owner_id == request.user.id


class LeagueViewSet(viewsets.ModelViewSet):
    """
    The leagues of the logged-in user. Others are not found, not even for staff.
    Only the owner can change a league.
    """
    serializer_class = LeagueSerializer
    permission_classes = [permissions.IsAuthenticated, IsLeagueOwnerOrReadOnly]
    filter_backends = []

    def get_queryset(self):
        return self.request.user.leagues.select_related("owner").order_by("name", "id")

    def perform_create(self, serializer):
        league = serializer.save(owner=self.request.user)
        league.members.add(self.request.user)

    @action(
        detail=False,
        methods=["get", "post"],
        url_path=r"invite/(?P<code>[0-9A-Za-z]+)",
        permission_classes=[permissions.IsAuthenticatedOrReadOnly],
    )
    def invite(self, request, code=None):
        """
        GET shows whoever has the code what they are invited to, also before they sign up.
        POST joins the league.
        """
        league = get_object_or_404(League.objects.select_related("owner"), code=code.upper())
        if request.method == "POST":
            league.members.add(request.user)
            return Response(self.get_serializer(league).data)
        is_member = request.user.is_authenticated and league.members.filter(pk=request.user.pk).exists()
        return Response({
            "name": league.name,
            "owner": league.owner.username if league.owner else None,
            "member_count": league.members.count(),
            # Only for members, to send them straight to the league
            "id": league.id if is_member else None,
        })

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAuthenticated])
    def leave(self, request, pk=None):
        league = self.get_object()
        if league.owner_id == request.user.id:
            raise PermissionDenied("The owner cannot leave the league, only delete it.")
        league.members.remove(request.user)
        return Response(status=204)

    @action(detail=True, methods=["post"])
    def new_code(self, request, pk=None):
        league = self.get_object()
        return self._replace_code(league)

    @action(detail=True, methods=["post"])
    def remove_member(self, request, pk=None):
        league = self.get_object()
        member = get_object_or_404(league.members, username=str(request.data.get("username", "")))
        if member.pk == league.owner_id:
            raise ValidationError("The owner cannot be removed.")
        league.members.remove(member)
        # Otherwise they could join again with the code they already have
        return self._replace_code(league)

    def _replace_code(self, league):
        league.code = new_invite_code()
        league.save(update_fields=["code"])
        return Response(self.get_serializer(league).data)
