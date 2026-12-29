from django.db.models import Q

from matching.rules import band, beginner_fit, calculate

from .models import Notification, Skill, Thread


def aliases():
    result = {}
    for skill in Skill.objects.all():
        result[skill.name.casefold()] = skill.name.casefold()
        for alias in skill.aliases:
            result[str(alias).casefold()] = skill.name.casefold()
    return result


def person_data(person):
    skill_rows = list(person.skills.select_related("skill").order_by("position"))
    skills = [s.skill.name for s in skill_rows]
    return {"id": str(person.id), "name": person.name, "role": person.role,
            "headline": person.headline, "city": person.city, "about": person.about,
            "education": person.education, "experience": person.experience, "projects": person.projects,
            "languages": person.languages, "certificates": person.certificates, "preferences": person.preferences,
            "links": person.links, "years": person.years, "open_to_work": person.open_to_work,
            "skills": skills, "skill_levels": {s.skill.name: s.level for s in skill_rows},
            "majors": [e.get("major", "") for e in person.education if e.get("major")],
            "resumes": [{"id": str(r.id), "title": r.title, "skills": r.skills,
                         "preferences": r.preferences, "primary": r.primary, "visible": r.visible}
                        for r in person.resumes.all()]}


def matching_profile(person, resume=None):
    profile = person_data(person)
    if resume:
        profile["skills"] = resume.skills
    if not profile["skills"]:
        profile["skills"] = None
    return profile


def job_data(job, profile=None, alias_map=None):
    data = {"id": str(job.id), "title": job.title, "field": job.field, "city": job.city,
            "format": job.format, "employment": job.employment, "stipend": job.stipend,
            "description": job.description, "responsibilities": job.responsibilities,
            "requirements": job.requirements, "questions": job.questions, "min_years": job.min_years,
            "experience_text": job.experience_text, "entry": job.entry, "deadline": job.deadline,
            "status": job.status, "created_at": job.created_at, "company_id": str(job.company_id),
            "likes": job.activity.filter(liked=True).count(), "views": sum(job.activity.values_list("views", flat=True)),
            "company_name": job.company.name, "verified": job.company.verified}
    data["beginner"] = beginner_fit(data)
    if profile:
        data["match"] = calculate(profile, job.requirements, alias_map)
        data["band"] = band(data["match"]["score"])
    return data


def notify(person, text, category, path=""):
    Notification.objects.create(person=person, text=text[:250], category=category, path=path)


def thread_for(first, second):
    thread = Thread.objects.filter(Q(first=first, second=second) | Q(first=second, second=first)).first()
    return thread or Thread.objects.create(first=first, second=second)


TRANSITIONS = {
    "Applied": ["Shortlisted", "Interview", "Rejected", "Withdrawn"],
    "Shortlisted": ["Interview", "Rejected", "Withdrawn"],
    "Interview": ["Offer", "Rejected", "Withdrawn"],
    "Offer": ["Accepted", "Declined"],
    "Accepted": [], "Declined": [], "Rejected": [], "Withdrawn": [],
}


def transition_allowed(current, target, role):
    if target not in TRANSITIONS.get(current, []):
        return False
    student_choices = {"Withdrawn", "Accepted", "Declined"}
    return (target in student_choices) if role == "student" else (role == "employer" and target not in student_choices)
