import json
from datetime import date, timedelta
from unittest.mock import patch

import pytest

from ai.internship_assistant import (
    _fallback_extract,
    _requirement_label,
    _rule_summary,
    _valid_parameters,
    search_internships,
)
from internq.models import Company, Internship, Person, PersonSkill, Skill
from internq.views import perform


@pytest.fixture
def student():
    person = Person.objects.create(name="Aisha Student", role="student", city="Astana")
    python = Skill.objects.create(name="Python", aliases=["py"])
    PersonSkill.objects.create(person=person, skill=python)
    return person


@pytest.fixture
def employer():
    owner = Person.objects.create(name="Employer", role="employer")
    return Company.objects.create(name="Example Co", owner=owner)


def job(company, *, status="published", deadline=None, title="Backend intern", city="Almaty"):
    return Internship.objects.create(company=company, title=title, field="Backend", city=city,
        format="Hybrid", employment="Part-time", description="Build APIs", status=status,
        deadline=deadline, requirements=[{"type": "skill", "value": "Python", "importance": "Required"}])


@pytest.mark.django_db
def test_valid_parameters_only_keep_catalog_values():
    catalog = (["Python"], {"python": "python", "py": "python"}, ["Backend"], ["Almaty"], ["Hybrid"], ["Part-time"])
    raw = json.dumps({"skills": ["py", "Unlisted"], "languages": [{"name": "English", "level": "B2"}],
                      "city": "unknown", "format": "Hybrid", "employment": "Part-time",
                      "experience_years": 3, "direction": "Backend", "clarifying_question": "?"})
    result = _valid_parameters(raw, catalog)
    assert result["skills"] == ["Python"]
    assert result["city"] is None
    assert result["languages"] == {"English": "B2"}
    assert result["experience_years"] == 3


@pytest.mark.django_db
def test_rule_extractor_finds_only_catalogued_terms(student, employer):
    job(employer)
    result = _fallback_extract("Python, backend in Almaty, part-time", (["Python"], {"python": "python"},
        ["Backend"], ["Almaty"], ["Hybrid"], ["Part-time"]))
    assert result["skills"] == ["Python"]
    assert result["direction"] == "Backend"
    assert result["city"] == "Almaty"
    assert result["employment"] == "Part-time"


@pytest.mark.django_db
def test_rule_extractor_understands_russian_skill_transliterations():
    catalog = (["Python", "Django", "Linux"], {"python": "python", "django": "django", "linux": "linux"},
               ["Backend"], ["Almaty"], ["Hybrid"], ["Part-time"])
    result = _fallback_extract("Я знаю линукс и питон джанго", catalog)
    assert result["skills"] == ["Python", "Django", "Linux"]


@pytest.mark.django_db
def test_search_returns_only_current_published_jobs_and_server_score(student, employer, monkeypatch):
    good = job(employer)
    job(employer, status="draft", title="Draft backend")
    job(employer, deadline=date.today() - timedelta(days=1), title="Expired backend")
    monkeypatch.setenv("AI_PROVIDER", "rules")
    params = {"skills": ["Python"], "languages": {}, "city": None, "format": None, "employment": None,
              "experience_years": None, "direction": "Backend", "clarifying_question": None}
    with patch("ai.internship_assistant._ai_extract", return_value=params), \
         patch("ai.internship_assistant._ai_explain", return_value=None):
        result = search_internships(student, [{"role": "user", "content": "Python backend"}], "en")
    assert [row["id"] for row in result["results"]] == [str(good.id)]
    assert result["results"][0]["match"]["score"] == 100
    assert result["results"][0]["match"]["requirements"][0]["status"] == "matched"


@pytest.mark.django_db
def test_search_asks_for_context_when_request_is_too_vague(monkeypatch):
    student = Person.objects.create(name="No Skills", role="student")
    monkeypatch.setenv("AI_PROVIDER", "rules")
    with patch("ai.internship_assistant._ai_extract", return_value=None):
        result = search_internships(student, [{"role": "user", "content": "Help me"}], "ru")
    assert result["results"] == []
    assert result["question"]


@pytest.mark.django_db
def test_employer_cannot_use_student_assistant_action(employer):
    with pytest.raises(ValueError, match="Only students"):
        perform(employer.owner, {"action": "assistant_search", "messages": [{"role": "user", "content": "Python"}]})


@pytest.mark.django_db
def test_personal_contacts_are_removed_before_provider_request(student):
    from ai.internship_assistant import _clean_personal_data

    clean = _clean_personal_data("Aisha Student, aisha@example.com, +7 777 123 4567 wants Python", student)
    assert "Aisha Student" not in clean
    assert "aisha@example.com" not in clean
    assert "777 123 4567" not in clean
    assert "Python" in clean


@pytest.mark.django_db
def test_openai_compatible_assistant_uses_configured_base_url(student, monkeypatch):
    from types import SimpleNamespace
    from unittest.mock import MagicMock

    from ai.providers import OpenAIProvider

    monkeypatch.setenv("AI_PROVIDER", "openai")
    monkeypatch.setenv("AI_API_KEY", "test-only-key")
    monkeypatch.setenv("AI_MODEL", "test-model")
    monkeypatch.setenv("AI_BASE_URL", "https://example.invalid/v1")
    client = MagicMock()
    client.chat.completions.create.return_value = SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content='{"skills":["Python"]}'))])
    openai = MagicMock(return_value=client)
    monkeypatch.setattr("openai.OpenAI", openai)
    result = OpenAIProvider().generate("Internship search", {"conversation": "Python"}, "", student)
    assert result == '{"skills":["Python"]}'
    assert openai.call_args.kwargs["base_url"] == "https://example.invalid/v1"
    assert client.chat.completions.create.call_args.kwargs["response_format"] == {"type": "json_object"}


def test_requirement_lists_and_rule_summary_are_readable():
    assert _requirement_label(["Linux", "Bash"]) == "Linux, Bash"
    summary = _rule_summary({"score": 40, "requirements": [
        {"value": "Python", "status": "matched"},
        {"value": ["Linux", "Bash"], "status": "missing"},
        {"value": "English", "status": "unknown"},
    ]}, "ru")
    assert "Подтверждены: Python" in summary
    assert "Не хватает: Linux, Bash" in summary
    assert "Нет данных: English" in summary
