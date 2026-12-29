from django.urls import path

from . import views
from .analytics import analytics_view
from .job_search import search_jobs
from .resume_pdf import download_resume

urlpatterns = [
    path("state", views.state),
    path("internships", search_jobs),
    path("resumes/<uuid:person_id>/pdf", download_resume),
    path("analytics", analytics_view),
    path("people/<uuid:person_id>", views.person_detail),
    path("actions", views.actions),
    path("matches/<uuid:job_id>", views.match_detail),
]
