from collections import Counter
from statistics import mean

from django.http import JsonResponse
from django.views.decorators.http import require_GET

from matching.rules import band, calculate

from .models import Application, Internship, JobActivity, Person
from .services import aliases, matching_profile


@require_GET
def analytics_view(request):
    try:
        person = Person.objects.get(pk=request.GET.get("actor"))
    except (Person.DoesNotExist, ValueError, TypeError):
        return JsonResponse({"error": "Profile not found"}, status=404)
    alias_map = aliases()
    if person.role == "employer":
        jobs = list(Internship.objects.filter(company__owner=person))
        apps = list(Application.objects.filter(job__in=jobs).select_related("person", "job"))
        bands = Counter(band(a.score) for a in apps)
        requested = Counter(str(r["value"]) for j in jobs for r in j.requirements if r.get("type") == "skill")
        activity = JobActivity.objects.filter(job__in=jobs)
        totals = {"Active internships": sum(j.status == "published" for j in jobs),
                  "Views": sum(a.views for a in activity), "Saves": sum(a.saved for a in activity),
                  "Applications": len(apps), "Interviews": sum(a.status == "Interview" for a in apps),
                  "Offers": sum(a.status in ("Offer", "Accepted", "Declined") for a in apps)}
        times = [(a.viewed_at - a.created_at).total_seconds() / 3600 for a in apps if a.viewed_at]
        if times:
            totals["Hours to first view"] = round(mean(times), 1)
        return JsonResponse({"totals": totals, "bands": bands, "skills": requested.most_common(10),
                             "applications": Counter(a.status for a in apps), "gaps": []})
    jobs = list(Internship.objects.filter(status="published"))
    profile = matching_profile(person)
    results = [calculate(profile, j.requirements, alias_map) for j in jobs]
    requested = Counter(str(r["value"]) for j in jobs for r in j.requirements if r.get("type") == "skill")
    missing = Counter(str(r["value"]) for result in results for r in result["requirements"]
                      if r["status"] == "missing" and r.get("type") == "skill")
    gaps = []
    for skill, _ in missing.most_common(8):
        updated = {**profile, "skills": list(profile.get("skills") or []) + [skill]}
        count = sum((calculate(updated, j.requirements, alias_map)["score"] or 0) >= 75
                    and (result["score"] or 0) < 75 for j, result in zip(jobs, results))
        gaps.append({"skill": skill, "additional_high_matches": count})
    apps = Application.objects.filter(person=person)
    return JsonResponse({"totals": {"Published internships": len(jobs), "Applications": apps.count()},
                         "bands": Counter(band(r["score"]) for r in results),
                         "skills": requested.most_common(10), "gaps": gaps,
                         "applications": Counter(a.status for a in apps)})
