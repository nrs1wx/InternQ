from datetime import datetime

from django.db.models import Q
from django.utils import timezone

from .models import (
    Application,
    CommunityEvent,
    CommunityGroup,
    Company,
    CompanyFollow,
    CompanyReview,
    EventAttendance,
    ExternalApplication,
    GroupMembership,
    GroupPost,
    MessageTemplate,
    Person,
    Recommendation,
    Skill,
    SkillProposal,
    TagFollow,
)
from .services import notify

ACTIONS = {
    "group_create", "group_join", "event_create", "event_join", "recommend_request",
    "recommend_write", "recommend_accept", "tag_follow", "company_follow", "review",
    "review_moderate", "review_response", "skill_propose", "skill_decide", "template",
    "delete_template", "external", "delete_external", "group_post",
}


def lookup(model, value):
    try:
        return model.objects.get(pk=value)
    except (model.DoesNotExist, ValueError, TypeError):
        raise ValueError(f"{model.__name__} not found") from None


def value(data, key, limit):
    result = str(data.get(key, "")).strip()
    if not result or len(result) > limit:
        raise ValueError(f"Enter {key} using at most {limit} characters")
    return result


def allow(condition):
    if not condition:
        raise ValueError("You cannot change this record")


def toggle(model, **fields):
    row = model.objects.filter(**fields).first()
    if row:
        row.delete()
    else:
        model.objects.create(**fields)


def perform_community(actor, data):
    action = data["action"]
    if action == "group_create":
        row = CommunityGroup.objects.create(owner=actor, name=value(data, "name", 120), description=data.get("description", ""))
        GroupMembership.objects.create(group=row, person=actor)
    elif action == "group_join":
        toggle(GroupMembership, group=lookup(CommunityGroup, data.get("id")), person=actor)
    elif action == "group_post":
        GroupPost.objects.create(group=lookup(CommunityGroup, data.get("id")), author=actor, body=value(data, "body", 3000))
    elif action == "event_create":
        starts = datetime.fromisoformat(value(data, "starts", 40))
        if timezone.is_naive(starts):
            starts = timezone.make_aware(starts)
        row = CommunityEvent.objects.create(owner=actor, title=value(data, "title", 120),
            description=data.get("description", ""), starts=starts, location=value(data, "location", 150))
        EventAttendance.objects.create(event=row, person=actor)
    elif action == "event_join":
        toggle(EventAttendance, event=lookup(CommunityEvent, data.get("id")), person=actor)
    elif action == "recommend_request":
        writer = lookup(Person, data.get("person"))
        row, created = Recommendation.objects.get_or_create(requester=actor, writer=writer)
        if created:
            notify(writer, f"{actor.name} requested a recommendation", "network", "/community")
    elif action == "recommend_write":
        row = lookup(Recommendation, data.get("id"))
        allow(row.writer_id == actor.id)
        row.body = value(data, "body", 2000)
        row.status = "Written"
        row.save()
        notify(row.requester, f"{actor.name} wrote a recommendation", "network", "/community")
    elif action == "recommend_accept":
        row = lookup(Recommendation, data.get("id"))
        allow(row.requester_id == actor.id)
        row.status = "Accepted" if data.get("accept") else "Hidden"
        row.save()
    elif action == "tag_follow":
        toggle(TagFollow, person=actor, tag=value(data, "tag", 80).lstrip("#").casefold())
    elif action == "company_follow":
        toggle(CompanyFollow, person=actor, company=lookup(Company, data.get("id")))
    elif action == "review":
        company = lookup(Company, data.get("company"))
        if not Application.objects.filter(person=actor, job__company=company, status="Accepted").exists():
            raise ValueError("A review requires an accepted offer")
        rating = int(data.get("rating", 0))
        if not 1 <= rating <= 5:
            raise ValueError("Rating must be between 1 and 5")
        CompanyReview.objects.create(person=actor, company=company, rating=rating,
            pros=value(data, "pros", 2000), cons=value(data, "cons", 2000))
    elif action == "review_moderate":
        allow(actor.role == "admin")
        row = lookup(CompanyReview, data.get("id"))
        row.status = "Approved" if data.get("approve") else "Declined"
        row.save()
    elif action == "review_response":
        row = lookup(CompanyReview, data.get("id"))
        allow(row.company.owner_id == actor.id)
        row.response = value(data, "body", 2000)
        row.save()
    elif action == "skill_propose":
        SkillProposal.objects.get_or_create(person=actor, name=value(data, "name", 80))
    elif action == "skill_decide":
        allow(actor.role == "admin")
        row = lookup(SkillProposal, data.get("id"))
        row.status = "Approved" if data.get("approve") else "Declined"
        row.save()
        if data.get("approve"):
            Skill.objects.get_or_create(name=row.name)
    elif action == "template":
        MessageTemplate.objects.create(person=actor, title=value(data, "title", 120), body=value(data, "body", 4000))
    elif action == "delete_template":
        row = lookup(MessageTemplate, data.get("id"))
        allow(row.person_id == actor.id)
        row.delete()
    elif action == "external":
        row = lookup(ExternalApplication, data["id"]) if data.get("id") else ExternalApplication(person=actor)
        allow(row.person_id == actor.id)
        for key, limit in (("title", 140), ("company", 120), ("source", 120)):
            setattr(row, key, value(data, key, limit))
        row.status = data.get("status", "Applied")
        row.notes = data.get("notes", "")
        row.save()
    elif action == "delete_external":
        row = lookup(ExternalApplication, data.get("id"))
        allow(row.person_id == actor.id)
        row.delete()
    return {}


def community_data(actor):
    groups = [{"id": str(g.id), "name": g.name, "description": g.description,
               "members": GroupMembership.objects.filter(group=g).count(),
               "joined": GroupMembership.objects.filter(group=g, person=actor).exists(),
               "posts": [{"id": str(p.id), "author": p.author.name, "body": p.body}
                         for p in GroupPost.objects.filter(group=g).select_related("author").order_by("-created_at")]} for g in CommunityGroup.objects.all()]
    events = [{"id": str(e.id), "title": e.title, "description": e.description, "starts": e.starts,
               "location": e.location, "attendees": EventAttendance.objects.filter(event=e).count(),
               "joined": EventAttendance.objects.filter(event=e, person=actor).exists()} for e in CommunityEvent.objects.order_by("starts")]
    recs = [{"id": str(r.id), "requester": r.requester.name, "writer": r.writer.name, "body": r.body,
             "status": r.status, "is_requester": r.requester_id == actor.id} for r in Recommendation.objects
            .filter(Q(requester=actor) | Q(writer=actor)).select_related("requester", "writer")]
    review_rows = CompanyReview.objects.select_related("company")
    if actor.role != "admin":
        review_rows = review_rows.filter(Q(person=actor) | Q(status="Approved") | Q(company__owner=actor))
    reviews = [{"id": str(r.id), "company": r.company.name, "rating": r.rating, "pros": r.pros, "cons": r.cons,
                "response": r.response, "status": r.status} for r in review_rows]
    proposals = [{"id": str(p.id), "name": p.name, "status": p.status} for p in SkillProposal.objects.all()
                 if p.person_id == actor.id or actor.role == "admin"]
    templates = [{"id": str(t.id), "title": t.title, "body": t.body} for t in MessageTemplate.objects.filter(person=actor)]
    external = [{"id": str(a.id), "title": a.title, "company": a.company, "source": a.source, "status": a.status, "notes": a.notes}
                for a in ExternalApplication.objects.filter(person=actor)]
    return {"groups": groups, "events": events, "recommendations": recs, "reviews": reviews, "proposals": proposals,
            "templates": templates, "external": external,
            "tags": list(TagFollow.objects.filter(person=actor).values_list("tag", flat=True)),
            "companies_followed": [str(x) for x in CompanyFollow.objects.filter(person=actor).values_list("company_id", flat=True)]}
