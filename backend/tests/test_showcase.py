from datetime import date

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from internq.models import Company, DemoRecord, Internship, Person, PersonSkill


@pytest.mark.django_db
def test_showcase_seed_creates_varied_published_jobs_and_a_demo_student():
    Person.objects.create(name="Employer account", role="employer")
    call_command("seed_showcase")

    student = Person.objects.get(name="Sample Student")
    assert set(student.skills.values_list("skill__name", flat=True)) == {"Python", "SQL", "Git"}
    assert all(skill.level == "Basic" for skill in PersonSkill.objects.filter(person=student))
    assert Company.objects.filter(name__in=["Alatau Digital Lab", "Steppe Technology Group"]).count() == 2
    jobs = Internship.objects.filter(company__name__in=["Alatau Digital Lab", "Steppe Technology Group"])
    assert jobs.count() == 100
    assert jobs.values("field").distinct().count() == 10
    assert all(jobs.filter(field=field).count() == 10 for field in jobs.values_list("field", flat=True).distinct())
    first = jobs.filter(title="Backend-разработчик (стажёр)").first()
    assert first.status == "published"
    assert first.deadline == date(2027, 1, 31)
    assert first.stipend == 50000
    assert first.questions == [
        "Расскажите о своём проекте на backend.",
        "Сколько часов в неделю вы можете работать?",
        "Почему вы хотите пройти стажировку у нас?",
    ]
    assert first.requirements == [
        {"type": "skill", "value": "Python", "level": "Basic", "importance": "Required"},
        {"type": "skill", "value": "SQL", "level": "Basic", "importance": "Required"},
        {"type": "skill", "value": "Git", "level": "Basic", "importance": "Required"},
        {"type": "skill", "value": "Django", "level": "Basic", "importance": "Optional"},
        {"type": "skill", "value": "Docker", "level": "Basic", "importance": "Optional"},
    ]
    assert jobs.filter(field="Кибербезопасность").first().requirements[0]["value"] == "Linux"
    assert jobs.filter(field="Дизайн продукта").first().requirements[0]["value"] == "Figma"
    assert DemoRecord.objects.count() == 108
    assert Person.objects.filter(role="employer", companies__name__in=["Alatau Digital Lab", "Steppe Technology Group"]).distinct().count() == 2
    call_command("seed_showcase")
    assert Internship.objects.count() == 100
    assert DemoRecord.objects.count() == 108


@pytest.mark.django_db
def test_showcase_seed_refuses_to_duplicate_existing_company_names():
    employer = Person.objects.create(name="Employer account", role="employer")
    Company.objects.create(owner=employer, name="Alatau Digital Lab")
    with pytest.raises(CommandError, match="already exist"):
        call_command("seed_showcase")
    assert Internship.objects.count() == 0
