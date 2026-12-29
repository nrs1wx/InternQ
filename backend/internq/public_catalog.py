from django.db.models import Q
from django.http import JsonResponse
from django.views.decorators.http import require_GET

from .models import Company, Internship


@require_GET
def public_catalog(request):
    params = request.GET
    published = Internship.objects.filter(status="published")
    jobs = published.select_related("company").order_by("-created_at")
    city = params.get("city", "")
    if city:
        jobs = jobs.filter(city__iexact=city)
    if params.get("remote") == "1":
        jobs = jobs.filter(format__iexact="Remote")
    if params.get("beginner") == "1":
        jobs = jobs.filter(entry=True, min_years=0)
    if params.get("tech") == "1":
        jobs = jobs.filter(Q(field__icontains="IT") | Q(field__icontains="Data") |
                           Q(field__icontains="Frontend") | Q(field__icontains="Backend") |
                           Q(field__icontains="Mobile"))
    query = params.get("q", "").strip().casefold()
    rows = []
    for job in jobs:
        terms = " ".join([job.title, job.company.name, job.field] +
                         [str(r.get("value", "")) for r in job.requirements]).casefold()
        if query and query not in terms:
            continue
        rows.append({"id": str(job.id), "title": job.title, "company": job.company.name,
                     "city": job.city, "format": job.format, "field": job.field,
                     "description": job.description, "created_at": job.created_at})
    return JsonResponse({"results": rows[:100], "count": len(rows),
                         "total_internships": published.count(),
                         "total_companies": Company.objects.count(),
                         "cities": list(published.order_by("city").values_list("city", flat=True).distinct())})
