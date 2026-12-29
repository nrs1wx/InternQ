import json

import pytest
from django.contrib.auth.models import User
from django.core.cache import cache
from django.test import Client

from internq.models import Application, Company, Internship, Person

PASSWORD = "Str0ng-pass-phrase"


@pytest.fixture(autouse=True)
def empty_cache():
    cache.clear()


def post(client, url, data, **extra):
    return client.post("/api/v1/" + url, json.dumps(data), content_type="application/json", **extra)


def register(role="student", email="student@example.com", **changes):
    client = Client()
    data = {"first_name": "Test", "last_name": "Person", "email": email, "password": PASSWORD, "role": role, "company": "Test Studio", **changes}
    return client, post(client, "auth/register", data)


def act(client, action, **data):
    return post(client, "actions", {"action": action, **data})


def job_for(client, company):
    response = act(client, "job", company=str(company.id), title="Data Intern", field="Data", city="Almaty",
                   description="Work with data", status="published")
    assert response.status_code == 200
    return Internship.objects.get(pk=response.json()["id"])


def test_register_logout_login(db):
    client, response = register()
    assert response.status_code == 201
    assert response.json()["user"]["role"] == "student"
    assert User.objects.get().password != PASSWORD
    assert client.get("/api/v1/state").json()["actor"]["name"] == "Test Person"
    assert post(client, "auth/logout", {}).status_code == 200
    assert client.get("/api/v1/state").status_code == 401
    assert post(client, "auth/login", {"email": " STUDENT@example.com ", "password": PASSWORD}).status_code == 200
    assert client.get("/api/v1/auth/me").json()["user"]["name"] == "Test Person"
    assert client.get("/api/v1/auth/me").json()["profile"] == {
        "first_name": "Test", "last_name": "Person", "email": "student@example.com"
    }


def test_employer_gets_a_company(db):
    _, response = register("employer", "boss@example.com")
    assert response.status_code == 201
    assert Company.objects.get().name == "Test Studio"


@pytest.mark.parametrize("changes,field", [
    ({"role": "admin"}, "role"), ({"first_name": " "}, "first_name"), ({"last_name": ""}, "last_name"), ({"email": "wrong"}, "email"),
    ({"password": "123"}, "password"), ({"password": "password123"}, "password"),
    ({"role": "employer", "company": ""}, "company"),
])
def test_registration_errors(db, changes, field):
    _, response = register(**changes)
    assert response.status_code == 400
    assert response.json()["field"] == field
    assert not Person.objects.exists()


def test_duplicate_email_and_wrong_password(db):
    register()
    _, again = register(email="STUDENT@example.com")
    assert again.status_code == 409
    client = Client()
    assert post(client, "auth/login", {"email": "student@example.com", "password": "nope"}).status_code == 401
    assert post(client, "auth/login", {"email": "nobody@example.com", "password": "nope"}).status_code == 401


def test_repeated_failures_are_blocked(db):
    register()
    client = Client()
    for _ in range(10):
        post(client, "auth/login", {"email": "student@example.com", "password": "nope"})
    assert post(client, "auth/login", {"email": "student@example.com", "password": PASSWORD}).status_code == 429


def test_csrf_token_is_required(db):
    client = Client(enforce_csrf_checks=True)
    data = {"first_name": "Test", "last_name": "Person", "email": "a@example.com", "password": PASSWORD, "role": "student"}
    assert post(client, "auth/register", data).status_code == 403
    client.get("/api/v1/auth/me")
    token = client.cookies["csrftoken"].value
    assert post(client, "auth/register", data, HTTP_X_CSRFTOKEN=token).status_code == 201
    assert act(client, "read_notifications").status_code == 403


def test_guest_cannot_read_anything(client, db):
    _, response = register()
    person = response.json()["user"]["id"]
    for url in ("state", "internships", "analytics", f"people/{person}", f"resumes/{person}/pdf", f"matches/{person}"):
        assert client.get("/api/v1/" + url).status_code == 401, url
    assert act(client, "post", body="Hello").status_code == 401


def test_actor_in_request_is_ignored(db):
    _, victim = register()
    attacker, _ = register(email="other@example.com")
    victim_id = victim.json()["user"]["id"]
    assert act(attacker, "profile", actor=victim_id, headline="Changed").status_code == 200
    assert Person.objects.get(pk=victim_id).headline == ""
    assert attacker.get(f"/api/v1/state?actor={victim_id}").json()["actor"]["id"] != victim_id


def test_other_people_cannot_touch_my_records(db):
    boss, _ = register("employer", "boss@example.com")
    company = Company.objects.get()
    job = job_for(boss, company)
    student, _ = register()
    app_id = act(student, "apply", job=str(job.id)).json()["id"]
    assert act(boss, "application_notes", application=app_id, notes="Private", rating=5).status_code == 200
    mine = student.get("/api/v1/state").json()["applications"][0]
    assert mine["notes"] == "" and mine["rating"] is None

    rival, _ = register("employer", "rival@example.com")
    outsider, _ = register(email="outsider@example.com")
    for client in (rival, outsider):
        for action, data in [
            ("delete_job", {"job": str(job.id)}),
            ("job_status", {"job": str(job.id), "status": "closed"}),
            ("status", {"application": app_id, "status": "Withdrawn"}),
            ("application_notes", {"application": app_id, "notes": "x"}),
            ("view_application", {"application": app_id}),
            ("company", {"id": str(company.id), "name": "Stolen"}),
            ("verify_company", {"id": str(company.id)}),
        ]:
            assert act(client, action, **data).status_code == 400, action
    assert rival.get(f"/api/v1/matches/{job.id}?person={Application.objects.get().person_id}").status_code == 404
    assert rival.get(f"/api/v1/resumes/{Application.objects.get().person_id}/pdf").status_code == 404
    assert boss.get(f"/api/v1/matches/{job.id}?person={Application.objects.get().person_id}").status_code == 200
    assert boss.get(f"/api/v1/resumes/{Application.objects.get().person_id}/pdf").status_code == 200
    job.refresh_from_db()
    company.refresh_from_db()
    assert job.status == "published" and company.name == "Test Studio" and not company.verified


def google_claims(monkeypatch, email="aru@example.com", verified=True):
    claims = {"email": email, "email_verified": verified, "name": "Aru Serik",
              "firebase": {"sign_in_provider": "google.com"}}
    monkeypatch.setattr("internq.accounts.verify_google_token", lambda token: claims)


def test_google_new_account_then_login(client, db, monkeypatch):
    google_claims(monkeypatch)
    url = "auth/google"
    first = post(client, url, {"id_token": "t"}).json()
    assert first["profile"] == {"email": "aru@example.com", "first_name": "Aru", "last_name": "Serik"}
    data = {"id_token": "t", "role": "student", "first_name": "Aru", "last_name": "Serik"}
    assert post(client, url, data).status_code == 201
    post(client, "auth/logout", {})
    assert post(client, url, {"id_token": "t"}).json()["user"]["name"] == "Aru Serik"


def test_google_does_not_take_over_password_accounts(client, db, monkeypatch):
    register(email="aru@example.com")
    google_claims(monkeypatch)
    assert post(client, "auth/google", {"id_token": "t"}).status_code == 409


def test_google_rejects_bad_tokens(client, db, monkeypatch):
    google_claims(monkeypatch, verified=False)
    assert post(client, "auth/google", {"id_token": "t"}).status_code == 401
