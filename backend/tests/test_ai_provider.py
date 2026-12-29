import json
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest

from ai.explanations import requirement_facts, rule_explanation, validate_explanation
from ai.providers import assistant_response
from internq.models import AiSuggestionLog, Person

MATCH = {"requirements": [
    {"type": "skill", "value": "SQL", "importance": "Required", "status": "matched", "points": 3},
    {"type": "skill", "value": "Tableau", "importance": "Preferred", "status": "missing", "points": 0},
    {"type": "language", "value": "English", "importance": "Required", "status": "unknown", "points": 0},
]}
VALID = {
    "summary": "Your profile meets some of the requirements. Some practical experience is still missing.",
    "tips": [{"skill": "Tableau", "learn": "Study dashboards and filters.",
              "project": "Build a dashboard using open data."}],
}


def test_requirement_facts_include_all_rows():
    facts = requirement_facts(MATCH)
    assert facts == [
        {"name": "SQL", "type": "skill", "importance": "Required", "status": "matched", "points": 3},
        {"name": "Tableau", "type": "skill", "importance": "Preferred", "status": "missing", "points": 0},
        {"name": "English", "type": "language", "importance": "Required", "status": "unknown", "points": 0},
    ]


def test_valid_explanation_drops_foreign_and_duplicate_tips():
    payload = {**VALID, "tips": [*VALID["tips"],
        {"skill": "Python", "learn": "Study functions.", "project": "Build a calculator."},
        *VALID["tips"]]}
    assert validate_explanation(json.dumps(payload), requirement_facts(MATCH)) == VALID


@pytest.mark.parametrize("text", [
    "Study required dashboards.", "Study dashboards with 2 filters.",
    "Improve by 20%.", "Study **dashboards**.", "Study dashboards at ２０ percent.", "Improve by a percent.",
])
def test_invalid_tip_text_falls_back(text):
    payload = {**VALID, "tips": [{**VALID["tips"][0], "learn": text}]}
    assert validate_explanation(json.dumps(payload), requirement_facts(MATCH)) is None


@pytest.mark.parametrize("raw", [
    "{", "[]", '{"summary":"Only one sentence.","tips":[]}',
    json.dumps({**VALID, "summary": "SQL fits your profile. There are gaps."}),
    json.dumps({**VALID, "tips": []}),
    json.dumps({**VALID, "summary": "Your profile fits at 83%. Some work remains."}),
])
def test_invalid_json_or_summary(raw):
    assert validate_explanation(raw, requirement_facts(MATCH)) is None


def test_fallback_is_localized_and_only_tips_missing_skills():
    result = rule_explanation(requirement_facts(MATCH), "ru")
    assert "Ваш профиль" in result["summary"]
    assert [tip["skill"] for tip in result["tips"]] == ["Tableau"]


@pytest.mark.django_db
def test_groq_explanation_uses_facts_and_checks_completion(monkeypatch):
    person = Person.objects.create(name="Demo Student", role="student")
    monkeypatch.setenv("AI_PROVIDER", "groq")
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setenv("GROQ_MODEL", "openai/gpt-oss-20b")
    client = MagicMock()
    choice = SimpleNamespace(message=SimpleNamespace(content=json.dumps(VALID)), finish_reason="stop")
    client.chat.completions.create.return_value = SimpleNamespace(choices=[choice])
    monkeypatch.setattr("openai.OpenAI", MagicMock(return_value=client))
    result = assistant_response("Explain match", {}, MATCH, {}, person)
    assert result == {**VALID, "source": "Groq"}
    kwargs = client.chat.completions.create.call_args.kwargs
    assert kwargs["max_completion_tokens"] == 4096
    assert kwargs["response_format"]["json_schema"]["strict"] is True
    facts = json.loads(kwargs["messages"][1]["content"])["facts"]
    assert facts["requirements"] == requirement_facts(MATCH)
    assert facts["language"] == "English"
    assert AiSuggestionLog.objects.filter(person=person, provider="groq").exists()
    choice.finish_reason = "length"
    result = assistant_response("Explain match", {}, MATCH, {}, person, language="ru")
    assert result["source"] == "Rules"
    assert "Ваш профиль" in result["summary"]


@pytest.mark.django_db
def test_missing_key_uses_rules(monkeypatch):
    person = Person.objects.create(name="Demo Student", role="student")
    monkeypatch.setenv("AI_PROVIDER", "groq")
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    result = assistant_response("Explain match", {}, MATCH, {}, person, language="ru")
    assert result["source"] == "Rules"
    assert result["tips"][0]["skill"] == "Tableau"


def test_summary_importance_must_match_facts():
    facts = requirement_facts(MATCH)
    valid = {**VALID, "summary": "All required skills are confirmed. Some work remains."}
    assert validate_explanation(json.dumps(valid), facts) is None
    valid["summary"] = "Some required skills are confirmed. Some work remains."
    assert validate_explanation(json.dumps(valid), facts) == valid
    invalid = {**VALID, "summary": "All preferred skills are confirmed. Some work remains."}
    assert validate_explanation(json.dumps(invalid), facts) is None
