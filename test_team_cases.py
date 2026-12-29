"""Test cases TC-01..TC-10 from document No.6 (Testing & Quality Management)."""
import json

import pytest

from internq.models import Company, Internship, Person

pytestmark = pytest.mark.django_db


def req(value, importance="Required"):
    return {"type": "skill", "value": value, "importance": importance}


@pytest.fixture
def student():
    return Person.objects.create(name="Test Student", role="student")


@pytest.fixture
def company():
    owner = Person.objects.create(name="Test Employer", role="employer")
    return Company.objects.create(name="Test Company", owner=owner)


def make_job(company, requirements, min_years=0, text="No experience needed"):
    return Internship.objects.create(
        company=company, title="Intern", field="IT", city="Almaty", description="Test",
        requirements=requirements, min_years=min_years, experience_text=text,
        entry=True, status="published")


@pytest.fixture
def job(company):
    return make_job(company, [req("Python"), req("SQL", "Preferred"), req("Git", "Optional")])


def save_skills(client, student, skills):
    body = {"actor": str(student.id), "action": "profile", "skills": skills}
    return client.post("/api/v1/actions", json.dumps(body), content_type="application/json")


def get_match(client, student, job):
    return client.get(f"/api/v1/matches/{job.id}", {"actor": str(student.id)}).json()


def test_tc01_profile_is_saved_and_used(client, student, job):
    assert save_skills(client, student, ["Python"]).status_code == 200
    assert get_match(client, student, job)["match"]["score"] == 50


def test_tc02_empty_profile_gives_incomplete_data(client, student, job):
    match = get_match(client, student, job)["match"]
    assert match["score"] is None
    assert match["incomplete"] is True


def test_tc03_known_importance_is_shown(client, student, job):
    rows = get_match(client, student, job)["match"]["requirements"]
    assert [r["importance"] for r in rows] == ["Required", "Preferred", "Optional"]


def test_tc04_unspecified_is_not_scored(client, student, company):
    save_skills(client, student, ["Python"])
    job = make_job(company, [req("Python"), req("Docker", "Unspecified")])
    row = get_match(client, student, job)["match"]["requirements"][1]
    assert (row["status"], row["possible_points"]) == ("notscored", 0)


def test_tc05_score_and_points(client, student, job):
    save_skills(client, student, ["Python"])
    match = get_match(client, student, job)["match"]
    assert (match["score"], match["earned"], match["possible"]) == (50, 3, 6)


def test_tc06_same_input_same_result(client, student, job):
    save_skills(client, student, ["Python"])
    assert get_match(client, student, job)["match"] == get_match(client, student, job)["match"]


def test_tc07_matched_and_missing_are_separate(client, student, job):
    save_skills(client, student, ["Python"])
    rows = get_match(client, student, job)["match"]["requirements"]
    assert [r["status"] for r in rows] == ["matched", "missing", "missing"]


def test_tc08_no_experience_is_suitable(client, student, job):
    assert get_match(client, student, job)["beginner"]["status"] == "Suitable"


def test_tc09_unknown_experience_is_unclear(client, student, company):
    job = make_job(company, [req("Python")], min_years=None, text="")
    assert get_match(client, student, job)["beginner"]["status"] == "Unclear"


def test_tc10_entry_level_with_two_years_is_unclear(client, student, company):
    job = make_job(company, [req("Python")], min_years=2, text="Entry level, 2+ years")
    assert get_match(client, student, job)["beginner"]["status"] == "Unclear"
