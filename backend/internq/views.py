import json
from collections import Counter
from datetime import date

from django.db import transaction
from django.db.models import Q
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.http import require_GET, require_POST

from ai.providers import RuleBasedProvider, assistant_response, draft_letter
from matching.rules import WEIGHTS, calculate

from .community import ACTIONS as COMMUNITY_ACTIONS
from .community import community_data, perform_community
from .models import (
    Application,
    Comment,
    Company,
    Connection,
    Follow,
    Internship,
    Invitation,
    JobActivity,
    LearningItem,
    Message,
    Person,
    PersonSkill,
    Post,
    PremiumRequest,
    Reaction,
    Resume,
    SavedSearch,
    Skill,
    StatusHistory,
    Thread,
)
from .notifications import publish_notifications
from .serializers import RequirementSerializer
from .services import aliases, job_data, matching_profile, notify, person_data, thread_for, transition_allowed


def fail(message, status=400):
    return JsonResponse({"error": message}, status=status)


def find(model, value):
    try:
        return model.objects.get(pk=value)
    except (model.DoesNotExist, ValueError, TypeError):
        raise ValueError(f"{model.__name__} not found") from None


def required(data, key, limit=200):
    value = str(data.get(key, "")).strip()
    if not value or len(value) > limit:
        raise ValueError(f"{key} is required and must be at most {limit} characters")
    return value


def app_data(app, alias_map):
    profile = matching_profile(app.person, app.resume)
    job = job_data(app.job, profile, alias_map)
    return {"id": str(app.id), "person_id": str(app.person_id), "person_name": app.person.name,
            "job_id": str(app.job_id), "job_title": app.job.title, "company_name": app.job.company.name,
            "status": app.status, "viewed": app.viewed, "score": app.score, "current_score": job["match"]["score"],
            "letter": app.letter, "answers": app.answers, "notes": app.notes, "rating": app.rating,
            "created_at": app.created_at, "history": [{"status": h.status, "detail": h.detail, "at": h.created_at}
                                                     for h in app.history.order_by("created_at")]}


@require_GET
def state(request):
    actor_id = request.GET.get("actor")
    people = list(Person.objects.all().order_by("created_at", "name"))
    if not people:
        return JsonResponse({"error": "Run seed_demo first"}, status=503)
    try:
        actor = find(Person, actor_id) if actor_id else next((p for p in people if p.role == "student"), people[0])
    except ValueError:
        return fail("Demo profile not found", 404)
    profile = person_data(actor)
    alias_map = aliases()
    companies = list(Company.objects.select_related("owner"))
    jobs = list(Internship.objects.select_related("company").order_by("-created_at"))
    visible_jobs = [j for j in jobs if j.status == "published" or j.company.owner_id == actor.id or actor.role == "admin"]
    match_profile = matching_profile(actor)
    job_rows = [job_data(j, match_profile if actor.role == "student" else None, alias_map) for j in visible_jobs]
    activity = {str(a.job_id): {"liked": a.liked, "saved": a.saved, "hidden": a.hidden, "views": a.views}
                for a in JobActivity.objects.filter(person=actor)}
    apps = Application.objects.select_related("person", "job__company").order_by("-created_at")
    if actor.role == "student":
        apps = apps.filter(person=actor)
    elif actor.role == "employer":
        apps = apps.filter(job__company__owner=actor)
    else:
        apps = apps.none()
    app_rows = [app_data(a, alias_map) for a in apps]
    posts = []
    for p in Post.objects.select_related("author").order_by("-created_at")[:100]:
        posts.append({"id": str(p.id), "author_id": str(p.author_id), "author": p.author.name,
                      "headline": p.author.headline, "author_photo": p.author.links.get("avatar", ""), "body": p.body, "created_at": p.created_at,
                      "likes": p.reactions.count(), "reaction": p.reactions.filter(person=actor).values_list("kind", flat=True).first(),
                      "comments": [{"id": str(c.id), "author": c.author.name, "author_photo": c.author.links.get("avatar", ""), "body": c.body}
                                   for c in p.comments.select_related("author").order_by("created_at")]})
    connections = [{"id": str(c.id), "sender_id": str(c.sender_id), "recipient_id": str(c.recipient_id), "status": c.status}
                   for c in Connection.objects.filter(Q(sender=actor) | Q(recipient=actor))]
    threads = []
    for t in Thread.objects.filter(Q(first=actor) | Q(second=actor)).select_related("first", "second"):
        other = t.second if t.first_id == actor.id else t.first
        threads.append({"id": str(t.id), "other_id": str(other.id), "other": other.name, "other_photo": other.links.get("avatar", ""),
                        "messages": [{"id": str(m.id), "sender_id": str(m.sender_id), "body": m.body, "at": m.created_at, "read": m.read}
                                     for m in t.messages.order_by("created_at")]})
    notices = [{"id": str(n.id), "text": n.text, "category": n.category, "path": n.path, "read": n.read,
                "at": n.created_at} for n in actor.notifications.order_by("-created_at")[:100]]
    invites = [{"id": str(i.id), "person_id": str(i.person_id), "job_id": str(i.job_id),
                "job_title": i.job.title, "status": i.status} for i in Invitation.objects.select_related("job")
               .filter(Q(person=actor) | Q(job__company__owner=actor))]
    job_stats = Counter(j.get("band", "Unknown") for j in job_rows if j["status"] == "published")
    skill_stats = Counter(str(r.get("value")) for j in job_rows if j["status"] == "published"
                          for r in j["requirements"] if r.get("type", "skill") == "skill")
    return JsonResponse({
        "actor": profile, "premium_requests": [{"id": str(r.id), "company_id": str(r.company_id), "company": r.company.name,
            "status": r.status} for r in PremiumRequest.objects.select_related("company")
            .filter(Q(company__owner=actor) | Q(company__isnull=False) if actor.role == "admin" else Q(company__owner=actor))],
        "community": community_data(actor), "people": [{"id": str(p.id), "name": p.name, "role": p.role, "headline": p.headline,
                                       "city": p.city, "photo": p.links.get("avatar", ""), "open_to_work": p.open_to_work} for p in people],
        "companies": [{"id": str(c.id), "name": c.name, "owner_id": str(c.owner_id), "industry": c.industry,
                       "city": c.city, "description": c.description, "website": c.website, "verified": c.verified,
                       "size": c.size, "premium": c.premium} for c in companies],
        "jobs": job_rows, "activity": activity, "applications": app_rows, "posts": posts, "connections": connections,
        "threads": threads, "notifications": notices, "invitations": invites,
        "following": [str(x) for x in Follow.objects.filter(person=actor).values_list("target_id", flat=True)],
        "skills": list(Skill.objects.order_by("name").values_list("name", flat=True)),
        "saved_searches": [{"id": str(s.id), "name": s.name, "filters": s.filters} for s in SavedSearch.objects.filter(person=actor)],
        "learning": [{"id": str(s.id), "skill": s.skill, "status": s.status} for s in LearningItem.objects.filter(person=actor)],
        "analytics": {"bands": job_stats, "skills": skill_stats.most_common(10),
                      "applications": dict(Counter(a["status"] for a in app_rows))},
    })


@require_GET
def match_detail(request, job_id):
    try:
        person = find(Person, request.GET.get("actor"))
        job = find(Internship, job_id)
        data = job_data(job, matching_profile(person), aliases())
        data["explanation"] = RuleBasedProvider().explain(data, data["match"])
        return JsonResponse(data)
    except ValueError as error:
        return fail(str(error))


@require_POST
def actions(request):
    try:
        payload = json.loads(request.body)
        actor = find(Person, payload.get("actor"))
        with transaction.atomic():
            result = perform(actor, payload)
        return JsonResponse({"ok": True, **(result or {})})
    except (ValueError, TypeError, KeyError, json.JSONDecodeError) as error:
        return fail(str(error))


def check_plan(job):
    if not job.company.premium and Internship.objects.filter(company=job.company, status="published").exclude(pk=job.pk).count() >= 3:
        raise ValueError("The Basic plan supports three active internships")


def perform(actor, data):
    action = data.get("action")
    if action in COMMUNITY_ACTIONS:
        return perform_community(actor, data)
    if action == "job_activity":
        job = find(Internship, data.get("job"))
        activity, _ = JobActivity.objects.get_or_create(person=actor, job=job)
        field = data.get("field")
        if field not in ("liked", "saved", "hidden"):
            raise ValueError("Unknown activity")
        setattr(activity, field, not getattr(activity, field))
        activity.save()
    elif action == "view_job":
        job = find(Internship, data.get("job"))
        activity, _ = JobActivity.objects.get_or_create(person=actor, job=job)
        activity.views += 1
        activity.save(update_fields=["views"])
    elif action == "view_application":
        app = find(Application, data.get("application"))
        if not app.viewed:
            app.viewed = True
            app.viewed_at = timezone.now()
            app.save(update_fields=["viewed", "viewed_at"])
    elif action == "apply":
        job = find(Internship, data.get("job"))
        if job.status != "published" or (job.deadline and job.deadline < date.today()):
            raise ValueError("This internship is closed")
        resume = find(Resume, data["resume"]) if data.get("resume") else None
        profile = matching_profile(actor, resume)
        score = calculate(profile, job.requirements, aliases())["score"]
        app, created = Application.objects.get_or_create(person=actor, job=job, defaults={
            "letter": str(data.get("letter", ""))[:2000], "answers": data.get("answers", {}), "score": score,
            "resume": find(Resume, data["resume"]) if data.get("resume") else None})
        if created:
            StatusHistory.objects.create(application=app, status="Applied")
            notify(job.company.owner, f"{actor.name} applied for {job.title}", "jobs", "/applications")
        return {"id": str(app.id)}
    elif action == "status":
        app = find(Application, data.get("application"))
        target = required(data, "status", 20)
        if not transition_allowed(app.status, target, actor.role):
            raise ValueError("This status transition is unavailable")
        detail = data.get("detail", {})
        if target == "Rejected" and not detail.get("reason"):
            raise ValueError("A reason is required")
        if target == "Interview" and not detail.get("date"):
            raise ValueError("An interview date is required")
        app.status = target
        app.save()
        StatusHistory.objects.create(application=app, status=target, detail=detail)
        recipient = app.person if actor.role == "employer" else app.job.company.owner
        notify(recipient, f"{app.job.title}: {target}", "jobs", "/applications")
    elif action == "application_notes":
        app = find(Application, data.get("application"))
        app.notes = str(data.get("notes", ""))[:2000]
        rating = data.get("rating")
        app.rating = int(rating) if rating else None
        if app.rating is not None and not 1 <= app.rating <= 5:
            raise ValueError("Rating must be between 1 and 5")
        app.save()
    elif action == "profile":
        for key, limit in [("name", 100), ("headline", 120), ("city", 80), ("about", 2000)]:
            if key in data:
                value = str(data[key]).strip()
                if len(value) > limit or (key == "name" and len(value) < 2):
                    raise ValueError(f"Invalid {key}")
                setattr(actor, key, value)
        for key in ("education", "experience", "projects", "languages", "certificates", "preferences", "links", "open_to_work", "years"):
            if key in data:
                setattr(actor, key, data[key])
        actor.save()
        if "skills" in data:
            names = list(dict.fromkeys(str(s).strip() for s in data["skills"] if str(s).strip()))
            if len(names) > 50 or any(len(s) > 80 for s in names):
                raise ValueError("Use up to 50 skills of at most 80 characters")
            PersonSkill.objects.filter(person=actor).delete()
            alias_map = aliases()
            for pos, name in enumerate(names):
                canonical = alias_map.get(name.casefold(), name.casefold())
                skill = next((s for s in Skill.objects.all() if s.name.casefold() == canonical), None)
                if skill is None:
                    skill = Skill.objects.create(name=name)
                PersonSkill.objects.get_or_create(person=actor, skill=skill, defaults={"position": pos, "pinned": pos < 3})
    elif action == "resume":
        title = required(data, "title", 120)
        if not data.get("id") and actor.resumes.count() >= 5:
            raise ValueError("A maximum of five resumes is supported")
        resume = find(Resume, data["id"]) if data.get("id") else Resume(person=actor)
        resume.title = title
        resume.skills = data.get("skills", [])
        resume.preferences = data.get("preferences", {})
        resume.primary = bool(data.get("primary"))
        if resume.primary:
            actor.resumes.exclude(pk=resume.pk).update(primary=False)
        resume.save()
    elif action == "delete_resume":
        find(Resume, data.get("id")).delete()
    elif action == "company":
        company = find(Company, data["id"]) if data.get("id") else Company(owner=actor)
        company.name = required(data, "name", 120)
        for key in ("industry", "city", "description", "website", "size"):
            setattr(company, key, str(data.get(key, "")))
        company.save()
        return {"id": str(company.id)}
    elif action == "job":
        job = find(Internship, data["id"]) if data.get("id") else Internship(company=find(Company, data.get("company")))
        previous_status = job.status
        job.title = required(data, "title", 140)
        job.field = required(data, "field", 60)
        job.city = required(data, "city", 80)
        job.description = required(data, "description", 10000)
        for key in ("format", "employment", "responsibilities", "experience_text", "status"):
            if key in data:
                setattr(job, key, str(data[key]))
        for key in ("stipend", "min_years"):
            if key in data:
                value = data[key]
                setattr(job, key, int(value) if value not in ("", None) else None)
                if getattr(job, key) is not None and getattr(job, key) < 0:
                    raise ValueError(f"{key} cannot be negative")
        if "deadline" in data:
            job.deadline = date.fromisoformat(data["deadline"]) if data["deadline"] else None
        if "entry" in data:
            job.entry = bool(data["entry"])
        if "questions" in data:
            job.questions = [str(q).strip()[:250] for q in data["questions"] if str(q).strip()]
        if "requirements" in data:
            reqs = data["requirements"]
            if not isinstance(reqs, list) or any(r.get("importance") not in WEIGHTS for r in reqs):
                raise ValueError("Invalid requirements")
            serializer = RequirementSerializer(data=reqs, many=True)
            if not serializer.is_valid():
                raise ValueError(str(serializer.errors))
            job.requirements = serializer.validated_data
        if job.status == "published":
            check_plan(job)
        job.save()
        if job.status == "published" and previous_status != "published":
            publish_notifications(job)
        return {"id": str(job.id)}
    elif action == "copy_job":
        job = find(Internship, data.get("job"))
        job.pk = None
        job.title = (job.title + " (copy)")[:140]
        job.status = "draft"
        job.save()
        return {"id": str(job.id)}
    elif action == "delete_job":
        find(Internship, data.get("job")).delete()
    elif action == "premium_request":
        company = find(Company, data.get("company"))
        PremiumRequest.objects.get_or_create(company=company, status="Pending")
    elif action == "premium_decide":
        request = find(PremiumRequest, data.get("id"))
        approved = bool(data.get("approve"))
        request.status = "Approved" if approved else "Declined"
        request.save()
        if approved:
            request.company.premium = True
            request.company.save()
    elif action == "bulk_status":
        ids = data.get("applications", [])
        if not ids or len(ids) > 100:
            raise ValueError("Choose up to 100 applications")
        for application_id in ids:
            perform(actor, {"action": "status", "application": application_id, "status": data.get("status")})
    elif action == "job_status":
        job = find(Internship, data.get("job"))
        status = data.get("status")
        if status not in ("draft", "published", "closed", "hidden"):
            raise ValueError("Invalid job status")
        previous_status = job.status
        job.status = status
        if status == "published":
            check_plan(job)
        job.save()
        if status == "published" and previous_status != "published":
            publish_notifications(job)
    elif action == "invite":
        person = find(Person, data.get("person"))
        job = find(Internship, data.get("job"))
        invite, created = Invitation.objects.get_or_create(person=person, job=job)
        if created:
            notify(person, f"Invitation to {job.title}", "jobs", "/invitations")
        return {"id": str(invite.id)}
    elif action == "invite_reply":
        invite = find(Invitation, data.get("id"))
        answer = data.get("status")
        if answer not in ("Accepted", "Declined") or invite.status != "Pending":
            raise ValueError("Invalid invitation response")
        invite.status = answer
        invite.save()
        if answer == "Accepted":
            score = calculate(matching_profile(invite.person), invite.job.requirements, aliases())["score"]
            app, created = Application.objects.get_or_create(person=invite.person, job=invite.job, defaults={"score": score})
            if created:
                StatusHistory.objects.create(application=app, status="Applied")
        notify(invite.job.company.owner, f"Invitation to {invite.job.title}: {answer}", "jobs", "/applications")
    elif action == "post":
        post = Post.objects.create(author=actor, body=required(data, "body", 3000), visibility=data.get("visibility", "All"))
        return {"id": str(post.id)}
    elif action == "edit_post":
        post = find(Post, data.get("id"))
        post.body = required(data, "body", 3000)
        post.save()
    elif action == "delete_post":
        find(Post, data.get("id")).delete()
    elif action == "react":
        post = find(Post, data.get("post"))
        reaction = Reaction.objects.filter(person=actor, post=post).first()
        if reaction:
            reaction.delete()
        else:
            Reaction.objects.create(person=actor, post=post, kind=data.get("kind", "Like"))
            if post.author != actor:
                notify(post.author, f"{actor.name} reacted to your post", "posts", "/feed")
    elif action == "comment":
        post = find(Post, data.get("post"))
        Comment.objects.create(author=actor, post=post, body=required(data, "body", 2000))
        if post.author != actor:
            notify(post.author, f"{actor.name} commented on your post", "posts", "/feed")
    elif action == "connect":
        other = find(Person, data.get("person"))
        if other == actor:
            raise ValueError("Choose another person")
        Connection.objects.get_or_create(sender=actor, recipient=other)
        notify(other, f"{actor.name} sent a connection request", "network", "/network")
    elif action == "connection_reply":
        connection = find(Connection, data.get("id"))
        status = data.get("status")
        if status not in ("Accepted", "Declined", "Cancelled") or connection.status != "Pending":
            raise ValueError("Invalid connection response")
        connection.status = status
        connection.save()
    elif action == "follow":
        other = find(Person, data.get("person"))
        follow = Follow.objects.filter(person=actor, target=other).first()
        if follow:
            follow.delete()
        else:
            Follow.objects.create(person=actor, target=other)
    elif action == "message":
        other = find(Person, data.get("person"))
        thread = thread_for(actor, other)
        Message.objects.create(thread=thread, sender=actor, body=required(data, "body", 4000))
        notify(other, f"New message from {actor.name}", "messages", "/messaging")
        return {"id": str(thread.id)}
    elif action == "read_notifications":
        actor.notifications.update(read=True)
    elif action == "saved_search":
        SavedSearch.objects.create(person=actor, name=required(data, "name", 120), filters=data.get("filters", {}))
    elif action == "delete_search":
        find(SavedSearch, data.get("id")).delete()
    elif action == "learning":
        LearningItem.objects.create(person=actor, skill=required(data, "skill", 80), status=data.get("status", "Learning"))
    elif action == "delete_learning":
        find(LearningItem, data.get("id")).delete()
    elif action == "verify_company":
        company = find(Company, data.get("id"))
        company.verified = not company.verified
        company.save()
    elif action == "letter":
        job = find(Internship, data.get("job"))
        return {"letter": draft_letter(person_data(actor), job_data(job), actor)}
    elif action == "assistant":
        job = find(Internship, data.get("job"))
        profile = matching_profile(actor)
        match = calculate(profile, job.requirements, aliases())
        mode = required(data, "mode", 40)
        return assistant_response(mode, job_data(job), match, profile, actor, str(data.get("question", "")),
                                  language="ru" if data.get("language") == "ru" else "en")
    elif action == "simulate_requirement":
        job = find(Internship, data.get("job"))
        index = int(data.get("index", -1))
        if index < 0 or index >= len(job.requirements):
            raise ValueError("Choose a requirement")
        changed = [dict(r) for r in job.requirements]
        changed[index]["importance"] = "Optional"
        before, after = [], []
        for app in job.applications.select_related("person", "resume"):
            profile = matching_profile(app.person, app.resume)
            old = calculate(profile, job.requirements, aliases())["score"]
            new = calculate(profile, changed, aliases())["score"]
            if old is not None and new is not None:
                before.append(old)
                after.append(new)
        return {"count": len(before), "before": round(sum(before) / len(before), 1) if before else None,
                "after": round(sum(after) / len(after), 1) if after else None}
    elif action == "simulate":
        job = find(Internship, data.get("job"))
        profile = matching_profile(actor)
        added = data.get("skills", [])
        if not isinstance(added, list) or len(added) > 50:
            raise ValueError("Choose up to 50 skills")
        before = calculate(profile, job.requirements, aliases())
        profile["skills"] = list(profile.get("skills") or []) + added
        after = calculate(profile, job.requirements, aliases())
        return {"before": before, "after": after}
    else:
        raise ValueError("Unknown action")


@require_GET
def person_detail(request, person_id):
    try:
        return JsonResponse(person_data(find(Person, person_id)))
    except ValueError as error:
        return fail(str(error), 404)
