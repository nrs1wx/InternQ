from rest_framework import serializers

from matching.rules import LEVELS, WEIGHTS


class RequirementSerializer(serializers.Serializer):
    type = serializers.ChoiceField(choices=["skill", "language", "major"], default="skill")
    value = serializers.JSONField()
    importance = serializers.ChoiceField(choices=list(WEIGHTS))
    level = serializers.ChoiceField(choices=LEVELS, required=False)

    def validate(self, attrs):
        value = attrs["value"]
        if attrs["type"] == "major":
            if not isinstance(value, list) or not value or not all(isinstance(v, str) and v.strip() for v in value):
                raise serializers.ValidationError("A major requirement needs a list of specialties.")
        elif not isinstance(value, str) or not value.strip():
            raise serializers.ValidationError("A requirement needs a value.")
        if attrs["type"] == "language" and "level" not in attrs:
            raise serializers.ValidationError("A language requirement needs a level.")
        return attrs
