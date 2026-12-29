from datetime import date, timedelta

from matching.rules import calculate

from .models import Application, CompanyFollow, Notification, SavedSearch
from .services import aliases, matching_profile, notify


def notify_once(person, text, category, path):
    if not Notification.objects.filter(person=person, text=text, path=path).exists():
        notify(person, text, category, path)


def publish_notifications(job):
    path = f"/jobs/{job.id}"
    for follow in CompanyFollow.objects.filter(company=job.company).select_related("person"):
        notify_once(follow.person, f"{job.company.name} published {job.title}", "jobs", path)
    alias_map = aliases()
    for search in SavedSearch.objects.select_related("person"):
        filters = search.filters
        if filters.get("city") and filters["city"] != job.city:
            continue
        if filters.get("field") and filters["field"] != job.field:
            continue
        if filters.get("format") and filters["format"] != job.format:
            continue
        if filters.get("q"):
            text = " ".join([job.title, job.company.name] + [str(r.get("value", "")) for r in job.requirements])
            if filters["q"].casefold() not in text.casefold():
                continue
        if filters.get("stipend") and (job.stipend or 0) < int(filters["stipend"]):
            continue
        if filters.get("employment") and filters["employment"] != job.employment:
            continue
        if filters.get("beginner") and (not job.entry or job.min_years != 0):
            continue
        if filters.get("company") and filters["company"] != str(job.company_id):
            continue
        match = calculate(matching_profile(search.person), job.requirements, alias_map)
        if filters.get("min") and (match["score"] is None or match["score"] < int(filters["min"])):
            continue
        if filters.get("required") and match["required"] != match["required_matched"]:
            continue
        if filters.get("unapplied") and Application.objects.filter(person=search.person, job=job).exists():
            continue
        if filters.get("mine") and not any(r["status"] == "matched" and r.get("type") == "skill" for r in match["requirements"]):
            continue
        notify_once(search.person, f"New match for {search.name}: {job.title}", "jobs", path)


def deadline_notifications():
    from .models import Internship, LearningItem
    for job in Internship.objects.filter(status="published", deadline=date.today() + timedelta(days=3)):
        for app in job.applications.select_related("person"):
            notify_once(app.person, f"Deadline in 3 days: {job.title}", "jobs", f"/jobs/{job.id}")
    for item in LearningItem.objects.filter(status="Reminder"):
        notify_once(item.person, f"Learning reminder: {item.skill}", "jobs", "/analytics")
