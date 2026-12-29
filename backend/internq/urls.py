from django.urls import path

from . import accounts, views
from .analytics import analytics_view
from .job_search import search_jobs
from .public_catalog import public_catalog
from .resume_pdf import download_resume

urlpatterns = [
    path("public/catalog", public_catalog),
    path("auth/me", accounts.me),
    path("auth/register", accounts.register),
    path("auth/login", accounts.sign_in),
    path("auth/logout", accounts.sign_out),
    path("auth/google", accounts.google_sign_in),
    path("state", views.state),
    path("internships", search_jobs),
    path("resumes/<uuid:person_id>/pdf", download_resume),
    path("analytics", analytics_view),
    path("people/<uuid:person_id>", views.person_detail),
    path("actions", views.actions),
    path("matches/<uuid:job_id>", views.match_detail),
]
