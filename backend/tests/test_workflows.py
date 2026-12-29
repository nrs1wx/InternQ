import json

import pytest
from django.contrib.auth.models import User

from internq.models import Application, Company, Internship, Notification, Person, PersonSkill, Skill, StatusHistory


@pytest.fixture
def actors(db):
    student = Person.objects.create(name="Aisha Test", role="student")
    employer = Person.objects.create(name="Employer Test", role="employer")
    company = Company.objects.create(name="Test Studio", owner=employer)
    job = Internship.objects.create(company=company, title="Data Intern", field="Data", city="Almaty",
                                    description="A data internship", status="published",
                                    requirements=[{"type": "skill", "value": "SQL", "importance": "Required"}])
    return student, employer, job


def sign_in(client, person):
    if person.user is None:
        person.user = User.objects.create_user(username=f"{person.id}@test.local")
        person.save(update_fields=["user"])
    client.force_login(person.user)


def get(client, person, url):
    sign_in(client, person)
    return client.get(url)


def send(client, actor, action, **data):
    sign_in(client, actor)
    return client.post("/api/v1/actions", json.dumps({"action": action, **data}),
                       content_type="application/json")


def test_application_and_status_history(client, actors):
    student, employer, job = actors
    response = send(client, student, "apply", job=str(job.id), letter="Hello")
    assert response.status_code == 200
    app_id = response.json()["id"]
    assert send(client, student, "apply", job=str(job.id)).json()["id"] == app_id
    assert Application.objects.count() == 1
    assert send(client, employer, "status", application=app_id, status="Shortlisted").status_code == 200
    assert send(client, employer, "status", application=app_id, status="Interview", detail={"date": "2027-01-10"}).status_code == 200
    assert StatusHistory.objects.filter(application_id=app_id).count() == 3
    assert Notification.objects.filter(person=student).count() == 2
    assert send(client, employer, "status", application=app_id, status="Accepted").status_code == 400


def test_profile_and_match_persist(client, actors):
    student, _, job = actors
    assert send(client, student, "profile", skills=["SQL"], headline="Data student").status_code == 200
    response = get(client, student, f"/api/v1/matches/{job.id}")
    assert response.json()["match"]["score"] == 100
    assert "SQL" in response.json()["explanation"]


def test_skill_levels_save_on_profile_and_match_against_employer_requirement(client, actors):
    student, employer, job = actors
    profile_response = send(client, student, "profile", skills=["Linux"], skill_levels={"Linux": "Advanced"})
    assert profile_response.status_code == 200
    linux = Skill.objects.get(name="Linux")
    assert PersonSkill.objects.get(person=student, skill=linux).level == "Advanced"
    state = get(client, student, "/api/v1/state").json()
    assert state["actor"]["skill_levels"]["Linux"] == "Advanced"
    assert "Django" in state["skills"]
    assert send(client, employer, "job", id=str(job.id), title=job.title, field=job.field, city=job.city,
                description=job.description, status="published", requirements=[
                    {"type": "skill", "value": "Linux", "level": "Intermediate", "importance": "Required"},
                ]).status_code == 200
    result = get(client, student, f"/api/v1/matches/{job.id}").json()["match"]
    assert result["requirements"][0]["status"] == "matched"
    assert result["requirements"][0]["candidate_level"] == "Advanced"


def test_social_message_is_visible_to_both_people(client, actors):
    student, employer, _ = actors
    response = send(client, student, "message", person=str(employer.id), body="Hello")
    thread_id = response.json()["id"]
    for actor in (student, employer):
        state = get(client, actor, "/api/v1/state").json()
        assert state["threads"][0]["id"] == thread_id
        assert state["threads"][0]["messages"][0]["body"] == "Hello"


def test_opening_conversation_marks_received_messages_read(client, actors):
    student, employer, _ = actors
    thread_id = send(client, student, "message", person=str(employer.id), body="Hello").json()["id"]
    send(client, employer, "message", person=str(student.id), body="Hi")
    state = get(client, student, "/api/v1/state").json()
    messages = state["threads"][0]["messages"]
    assert not any(m["read"] for m in messages)
    received = next(m for m in messages if m["sender_id"] == str(student.id))
    assert send(client, employer, "read_thread", id=thread_id, messages=[received["id"]]).status_code == 200
    state = get(client, student, "/api/v1/state").json()
    assert next(m for m in state["threads"][0]["messages"] if m["id"] == received["id"])["read"]
    assert not next(m for m in state["threads"][0]["messages"] if m["sender_id"] == str(employer.id))["read"]
    state = get(client, employer, "/api/v1/state").json()
    assert all(n["read"] for n in state["notifications"] if n["category"] == "messages")


def test_post_and_comment(client, actors):
    student, employer, _ = actors
    post_id = send(client, student, "post", body="A new project").json()["id"]
    assert send(client, employer, "comment", post=post_id, body="Well done").status_code == 200
    state = get(client, student, "/api/v1/state").json()
    assert state["posts"][0]["comments"][0]["body"] == "Well done"


def test_simulation_and_analytics(client, actors):
    student, _, job = actors
    send(client, student, "profile", skills=["Python"])
    result = send(client, student, "simulate", job=str(job.id), skills=["SQL"]).json()
    assert result["before"]["score"] == 0
    assert result["after"]["score"] == 100
    response = get(client, student, "/api/v1/analytics")
    assert response.json()["totals"]["Published internships"] == 1
    assert Person.objects.get(pk=student.id).skills.count() == 1


def test_group_and_topic_workflow(client, actors):
    student, _, _ = actors
    assert send(client, student, "group_create", name="Data club", description="Learning together").status_code == 200
    group = get(client, student, "/api/v1/state").json()["community"]["groups"][0]
    assert send(client, student, "group_post", id=group["id"], body="Hello club").status_code == 200
    assert send(client, student, "tag_follow", tag="Data").status_code == 200
    state = get(client, student, "/api/v1/state").json()["community"]
    assert state["groups"][0]["posts"][0]["body"] == "Hello club"
    assert state["tags"] == ["data"]


def test_pdf_and_rule_assistant(client, actors):
    student, _, job = actors
    response = get(client, student, f"/api/v1/resumes/{student.id}/pdf")
    assert response.status_code == 200
    assert response["Content-Type"] == "application/pdf"
    assert b"".join(response.streaming_content).startswith(b"%PDF")
    result = send(client, student, "assistant", job=str(job.id), mode="Free question").json()
    assert result["source"] == "Rules"
    assert "not connected" in result["answer"]


def test_basic_plan_and_premium_request(client, actors):
    student, employer, job = actors
    for i in range(2):
        Internship.objects.create(company=job.company, title=f"Intern {i}", field="Data",
                                  city="Almaty", description="Demo", status="published")
    payload = {"company": str(job.company_id), "title": "New intern", "field": "Data",
               "city": "Almaty", "description": "Demo", "status": "published"}
    assert send(client, employer, "job", **payload).status_code == 400
    assert send(client, employer, "premium_request", company=str(job.company_id)).status_code == 200
    admin = Person.objects.create(name="Demo admin", role="admin")
    state = get(client, admin, "/api/v1/state").json()
    request_id = state["premium_requests"][0]["id"]
    assert send(client, admin, "premium_decide", id=request_id, approve=True).status_code == 200
    assert send(client, employer, "job", **payload).status_code == 200


def test_internship_search_uses_matching_and_filters(client, actors):
    student, _, job = actors
    send(client, student, "profile", skills=["SQL"])
    response = get(client, student, "/api/v1/internships?city=Almaty&min=75&required=1")
    assert response.json()["count"] == 1
    assert response.json()["results"][0]["match"]["score"] == 100
    assert get(client, student, "/api/v1/internships?city=Astana").json()["count"] == 0


def test_copy_and_remove_internship(client, actors):
    _, employer, job = actors
    result = send(client, employer, "copy_job", job=str(job.id))
    assert result.status_code == 200
    copied = Internship.objects.get(pk=result.json()["id"])
    assert copied.id != job.id
    assert copied.status == "draft"
    assert send(client, employer, "delete_job", job=str(copied.id)).status_code == 200
    assert not Internship.objects.filter(pk=copied.id).exists()


def test_profile_photo_is_returned_with_people(client, actors):
    student, employer, _ = actors
    assert send(client, student, "profile", links={"avatar": "/example-photo.jpg"}).status_code == 200
    state = get(client, employer, "/api/v1/state").json()
    person = next(p for p in state["people"] if p["id"] == str(student.id))
    assert person["photo"] == "/example-photo.jpg"
    assert send(client, student, "profile", links={"avatar": ""}).status_code == 200
    student.refresh_from_db()
    assert student.links["avatar"] == ""


def test_company_internship_and_application_in_isolated_database(client, db):
    employer = Person.objects.create(name="Workflow Employer", role="employer")
    student = Person.objects.create(name="Workflow Student", role="student")
    company_response = send(client, employer, "company", name="Workflow Company", city="Almaty")
    assert company_response.status_code == 200
    company_id = company_response.json()["id"]
    job_response = send(client, employer, "job", company=company_id, title="Data Intern",
                        field="Data", city="Almaty", description="Analyze datasets", status="published")
    assert job_response.status_code == 200
    job_id = job_response.json()["id"]
    state = get(client, student, "/api/v1/state").json()
    assert any(job["id"] == job_id for job in state["jobs"])
    assert send(client, student, "apply", job=job_id, letter="Interested").status_code == 200
    state = get(client, student, "/api/v1/state").json()
    assert any(application["job_id"] == job_id for application in state["applications"])
