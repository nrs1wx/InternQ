from rest_framework import serializers

from matching.rules import LEVELS, SKILL_LEVELS, WEIGHTS


class RequirementSerializer(serializers.Serializer):
    type = serializers.ChoiceField(choices=["skill", "language", "major"], default="skill")
    value = serializers.JSONField()
    importance = serializers.ChoiceField(choices=list(WEIGHTS))
    level = serializers.ChoiceField(choices=LEVELS + SKILL_LEVELS, required=False)

    def validate(self, attrs):
        value = attrs["value"]
        if attrs["type"] == "major":
            if not isinstance(value, list) or not value or not all(isinstance(v, str) and v.strip() for v in value):
                raise serializers.ValidationError("A major requirement needs a list of specialties.")
        elif not isinstance(value, str) or not value.strip():
            raise serializers.ValidationError("A requirement needs a value.")
        if attrs["type"] == "language" and "level" not in attrs:
            raise serializers.ValidationError("A language requirement needs a level.")
        if attrs["type"] == "language" and attrs.get("level") not in (None, *LEVELS):
            raise serializers.ValidationError("A language requirement needs a CEFR level.")
        if attrs["type"] == "skill" and attrs.get("level") not in (None, *SKILL_LEVELS):
            raise serializers.ValidationError("A skill requirement needs a skill proficiency level.")
        if attrs["type"] == "major" and "level" in attrs:
            raise serializers.ValidationError("A major requirement cannot have a proficiency level.")
        return attrs
