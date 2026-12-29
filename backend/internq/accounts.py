"""Registration, login and logout using Django's session authentication."""
import json
from functools import wraps

from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST
from google.auth.exceptions import GoogleAuthError, TransportError
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

from .models import Company, Person

ROLES = ("student", "employer")
MAX_FAILED_LOGINS = 10
LOCK_SECONDS = 15 * 60


def error(message, field="", status=400):
    return JsonResponse({"error": message, "field": field}, status=status)


def current_person(request):
    if not request.user.is_authenticated:
        return None
    return Person.objects.filter(user=request.user).first()


def account_required(view):
    """The signed-in profile is taken from the session, never from the request data."""
    @wraps(view)
    def wrapper(request, *args, **kwargs):
        person = current_person(request)
        if person is None:
            return error("Please log in.", status=401)
        request.person = person
        return view(request, *args, **kwargs)
    return wrapper


def session_data(person):
    if not person:
        return {"user": None}
    user = person.user if person.user_id else None
    first, _, last = person.name.partition(" ")
    return {
        "user": {"id": str(person.id), "name": person.name, "role": person.role},
        "profile": {
            "first_name": (user.first_name if user else "") or first,
            "last_name": (user.last_name if user else "") or last,
            "email": user.email if user else "",
        },
    }


def read_body(request):
    try:
        data = json.loads(request.body)
    except (ValueError, UnicodeDecodeError):
        return None
    return data if isinstance(data, dict) else None


def text(data, key):
    value = data.get(key, "")
    return value if isinstance(value, str) else ""


@require_GET
@ensure_csrf_cookie
def me(request):
    return JsonResponse(session_data(current_person(request)))


def full_name(data):
    """Returns (first, last, None) or (None, None, error response)."""
    first = " ".join(text(data, "first_name").split())
    last = " ".join(text(data, "last_name").split())
    if not 1 <= len(first) <= 49:
        return None, None, error("Enter your first name (up to 49 characters).", "first_name")
    if not 1 <= len(last) <= 49:
        return None, None, error("Enter your last name (up to 49 characters).", "last_name")
    return first, last, None


def create_account(email, password, first, last, role, company):
    with transaction.atomic():
        user = User.objects.create_user(username=email, email=email, password=password,
                                        first_name=first, last_name=last)
        person = Person.objects.create(user=user, name=f"{first} {last}", role=role)
        if role == "employer":
            Company.objects.create(name=company, owner=person)
    return user, person


@require_POST
@csrf_protect
def register(request):
    data = read_body(request)
    if data is None:
        return error("Invalid request.")
    email = text(data, "email").strip().lower()
    password = text(data, "password")
    role = text(data, "role")
    company = text(data, "company").strip()
    if role not in ROLES:
        return error("Choose Student or Employer.", "role")
    first, last, problem_response = full_name(data)
    if problem_response:
        return problem_response
    try:
        validate_email(email)
    except ValidationError:
        return error("Enter a valid email address.", "email")
    if len(email) > 150:
        return error("This email is too long.", "email")
    if role == "employer" and not 2 <= len(company) <= 120:
        return error("Enter your company name (2 to 120 characters).", "company")
    try:
        validate_password(password, User(username=email, email=email, first_name=first, last_name=last))
    except ValidationError as problem:
        return error(" ".join(problem.messages), "password")
    if User.objects.filter(username=email).exists():
        return error("An account with this email already exists.", "email", 409)
    try:
        user, person = create_account(email, password, first, last, role, company)
    except IntegrityError:
        return error("An account with this email already exists.", "email", 409)
    login(request, user)
    return JsonResponse(session_data(person), status=201)


@require_POST
@csrf_protect
def sign_in(request):
    data = read_body(request)
    if data is None:
        return error("Invalid request.")
    email = text(data, "email").strip().lower()
    password = text(data, "password")
    if not email:
        return error("Enter your email.", "email")
    if not password:
        return error("Enter your password.", "password")
    key = f"failed-login:{request.META.get('REMOTE_ADDR')}:{email}"[:200].replace(" ", "")
    failures = cache.get(key, 0)
    if failures >= MAX_FAILED_LOGINS:
        return error("Too many attempts. Try again in 15 minutes.", status=429)
    user = authenticate(request, username=email, password=password)
    person = Person.objects.filter(user=user).first() if user else None
    if person is None:
        cache.set(key, failures + 1, LOCK_SECONDS)
        return error("Wrong email or password.", "password", 401)
    cache.delete(key)
    login(request, user)
    return JsonResponse(session_data(person))


@require_POST
@csrf_protect
def sign_out(request):
    logout(request)
    return JsonResponse(session_data(None))


def verify_google_token(token):
    """Checks Google's signature and returns the claims of a Firebase ID token."""
    project = settings.FIREBASE_PROJECT_ID
    claims = id_token.verify_firebase_token(token, google_requests.Request(), audience=project,
                                            clock_skew_in_seconds=10)
    if not claims or claims.get("iss") != f"https://securetoken.google.com/{project}":
        raise ValueError("Wrong issuer")
    return claims


@require_POST
@csrf_protect
def google_sign_in(request):
    data = read_body(request)
    if data is None or not text(data, "id_token"):
        return error("Invalid request.")
    try:
        claims = verify_google_token(text(data, "id_token"))
    except TransportError:
        return error("Cannot reach Google. Check your internet and try again.", status=503)
    except (ValueError, GoogleAuthError):
        return error("Google sign-in failed. Try again.", status=401)
    email = str(claims.get("email", "")).strip().lower()
    provider = (claims.get("firebase") or {}).get("sign_in_provider")
    if provider != "google.com" or not claims.get("email_verified") or not email or len(email) > 150:
        return error("Google sign-in failed. Try again.", status=401)
    user = User.objects.filter(username=email).first()
    if user:
        # A password account never proved that it owns this email, so it is not merged.
        if user.has_usable_password():
            return error("This email already has a password account. Log in with your password.", status=409)
        person = Person.objects.filter(user=user).first()
        if person is None or not user.is_active:
            return error("This account cannot log in.", status=403)
        login(request, user)
        return JsonResponse(session_data(person))
    role = text(data, "role")
    if not role:
        first, _, last = str(claims.get("name", "")).strip().partition(" ")
        return JsonResponse({"user": None, "profile": {
            "email": email, "first_name": first[:49], "last_name": last.strip()[:49]}})
    if role not in ROLES:
        return error("Choose Student or Employer.", "role")
    first, last, problem_response = full_name(data)
    if problem_response:
        return problem_response
    company = text(data, "company").strip()
    if role == "employer" and not 2 <= len(company) <= 120:
        return error("Enter your company name (2 to 120 characters).", "company")
    try:
        user, person = create_account(email, None, first, last, role, company)
    except IntegrityError:
        return error("An account with this email already exists.", "email", 409)
    login(request, user)
    return JsonResponse(session_data(person), status=201)
