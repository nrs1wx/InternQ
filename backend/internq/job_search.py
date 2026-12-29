from datetime import date, timedelta

from django.http import JsonResponse
from django.views.decorators.http import require_GET

from matching.rules import calculate

from .models import Application, Internship, JobActivity, Person
from .services import aliases, job_data, matching_profile


@require_GET
def search_jobs(request):
    params = request.GET
    try:
        person = Person.objects.get(pk=params.get("actor"))
        page = max(0, int(params.get("page", 0)))
        minimum = int(params.get("min") or 0)
        stipend = int(params.get("stipend") or 0)
        days = int(params.get("days") or 0)
    except (Person.DoesNotExist, ValueError, TypeError):
        return JsonResponse({"error": "Invalid search parameters"}, status=400)
    profile = matching_profile(person) if person.role == "student" else None
    alias_map = aliases()
    hidden = set(JobActivity.objects.filter(person=person, hidden=True).values_list("job_id", flat=True))
    applied = set(Application.objects.filter(person=person).values_list("job_id", flat=True))
    rows = []
    jobs = Internship.objects.filter(status="published").select_related("company").order_by("-created_at")
    for job in jobs:
        if job.id in hidden or (job.deadline and job.deadline < date.today()):
            continue
        if any(params.get(key) and params[key] != getattr(job, key) for key in ("city", "field", "format", "employment")):
            continue
        if params.get("company") and params["company"] != str(job.company_id):
            continue
        if params.get("unapplied") and job.id in applied:
            continue
        if stipend and (job.stipend is None or job.stipend < stipend):
            continue
        if days and job.created_at.date() < date.today() - timedelta(days=days):
            continue
        if params.get("beginner") and (not job.entry or job.min_years != 0):
            continue
        searchable = " ".join([job.title, job.company.name] + [str(r.get("value", "")) for r in job.requirements])
        if params.get("q") and params["q"].casefold() not in searchable.casefold():
            continue
        match = calculate(profile, job.requirements, alias_map) if profile else None
        if minimum and (not match or match["score"] is None or match["score"] < minimum):
            continue
        if params.get("required") and (not match or match["required"] != match["required_matched"]):
            continue
        if params.get("mine") and (not match or not any(r["status"] == "matched" and r.get("type") == "skill"
                                                        for r in match["requirements"])):
            continue
        rows.append(job_data(job, profile, alias_map))
    order = params.get("sort", "Match")
    if order == "Stipend":
        rows.sort(key=lambda r: r["stipend"] or 0, reverse=True)
    elif order == "Deadline":
        rows.sort(key=lambda r: r["deadline"] or date.max)
    elif order == "Popular":
        rows.sort(key=lambda r: r["likes"] + r["views"], reverse=True)
    elif order == "Match":
        rows.sort(key=lambda r: r.get("match", {}).get("score") if r.get("match", {}).get("score") is not None else -1,
                  reverse=True)
    return JsonResponse({"results": rows[page * 20:(page + 1) * 20], "count": len(rows)})
