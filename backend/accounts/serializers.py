from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from rest_framework import serializers

User = get_user_model()

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'first_name', 'last_name', 'is_staff')

def split_name(full_name):
    # The last word is the last name, so get_full_name() gives the whole name back
    first_name, _, last_name = " ".join(full_name.split()).rpartition(" ")
    return (first_name, last_name) if first_name else (last_name, "")


class NewUserSerializer(serializers.ModelSerializer):
    """What every new user picks, whether they register with a password or with Google."""
    full_name = serializers.CharField(write_only=True, max_length=150)

    class Meta:
        model = User
        fields = ('username', 'full_name')

    def validate_username(self, value):
        # Login accepts an email too, so a username must not look like the email of someone else
        if "@" in value:
            raise serializers.ValidationError("The username cannot contain @.")
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("A user with that username already exists.")
        return value

    def validate(self, attrs):
        attrs['first_name'], attrs['last_name'] = split_name(attrs.pop('full_name'))
        return attrs

    def create(self, validated_data):
        # Without a password the user can only log in with Google, until they set one by email
        return User.objects.create_user(**validated_data)


class RegisterSerializer(NewUserSerializer):
    password = serializers.CharField(write_only=True, required=True)

    class Meta:
        model = User
        fields = ('username', 'email', 'password', 'full_name')
        extra_kwargs = {'email': {'required': True, 'allow_blank': False}}

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Email already in use.")
        return value

    def validate(self, attrs):
        attrs = super().validate(attrs)
        user = User(**{k: v for k, v in attrs.items() if k != 'password'})
        try:
            validate_password(attrs['password'], user)
        except ValidationError as e:
            raise serializers.ValidationError({'password': e.messages})
        return attrs
