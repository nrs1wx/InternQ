import uuid

from django.conf import settings
from django.db import models


class Record(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Person(Record):
    # Empty for demo records: nobody can log in as them.
    user = models.OneToOneField(settings.AUTH_USER_MODEL, null=True, blank=True,
                                on_delete=models.CASCADE, related_name="person")
    name = models.CharField(max_length=100)
    role = models.CharField(max_length=20, default="student")
    headline = models.CharField(max_length=120, blank=True)
    city = models.CharField(max_length=80, blank=True)
    about = models.TextField(blank=True)
    education = models.JSONField(default=list)
    experience = models.JSONField(default=list)
    projects = models.JSONField(default=list)
    languages = models.JSONField(default=dict)
    certificates = models.JSONField(default=list)
    preferences = models.JSONField(default=dict)
    links = models.JSONField(default=dict)
    years = models.PositiveIntegerField(null=True, blank=True)
    open_to_work = models.BooleanField(default=True)


class Skill(Record):
    name = models.CharField(max_length=80, unique=True)
    aliases = models.JSONField(default=list)


class PersonSkill(Record):
    person = models.ForeignKey(Person, on_delete=models.CASCADE, related_name="skills")
    skill = models.ForeignKey(Skill, on_delete=models.CASCADE)
    level = models.CharField(max_length=20, default="Basic")
    position = models.PositiveIntegerField(default=0)
    pinned = models.BooleanField(default=False)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["person", "skill"], name="person_skill_unique")]


class Resume(Record):
    person = models.ForeignKey(Person, on_delete=models.CASCADE, related_name="resumes")
    title = models.CharField(max_length=120)
    skills = models.JSONField(default=list)
    preferences = models.JSONField(default=dict)
    primary = models.BooleanField(default=False)
    visible = models.BooleanField(default=False)


class Company(Record):
    name = models.CharField(max_length=120)
    owner = models.ForeignKey(Person, on_delete=models.CASCADE, related_name="companies")
    industry = models.CharField(max_length=80, blank=True)
    city = models.CharField(max_length=80, blank=True)
    description = models.TextField(blank=True)
    website = models.URLField(blank=True)
    logo = models.URLField(blank=True)
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=40, blank=True)
    size = models.CharField(max_length=40, blank=True)
    verified = models.BooleanField(default=False)
    premium = models.BooleanField(default=False)


class Internship(Record):
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="jobs")
    title = models.CharField(max_length=140)
    field = models.CharField(max_length=60)
    city = models.CharField(max_length=80)
    format = models.CharField(max_length=30, default="Hybrid")
    employment = models.CharField(max_length=40, default="Part-time")
    stipend = models.PositiveIntegerField(null=True, blank=True)
    description = models.TextField()
    responsibilities = models.TextField(blank=True)
    requirements = models.JSONField(default=list)
    questions = models.JSONField(default=list)
    min_years = models.PositiveIntegerField(null=True, blank=True)
    experience_text = models.CharField(max_length=250, blank=True)
    entry = models.BooleanField(default=True)
    deadline = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, default="draft")


class JobActivity(Record):
    person = models.ForeignKey(Person, on_delete=models.CASCADE)
    job = models.ForeignKey(Internship, on_delete=models.CASCADE, related_name="activity")
    liked = models.BooleanField(default=False)
    saved = models.BooleanField(default=False)
    hidden = models.BooleanField(default=False)
    views = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["person", "job"], name="job_activity_unique")]


class Application(Record):
    person = models.ForeignKey(Person, on_delete=models.CASCADE, related_name="applications")
    job = models.ForeignKey(Internship, on_delete=models.CASCADE, related_name="applications")
    resume = models.ForeignKey(Resume, null=True, blank=True, on_delete=models.SET_NULL)
    letter = models.TextField(blank=True)
    answers = models.JSONField(default=dict)
    score = models.IntegerField(null=True)
    status = models.CharField(max_length=20, default="Applied")
    viewed = models.BooleanField(default=False)
    viewed_at = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(blank=True)
    rating = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["person", "job"], name="application_unique")]


class StatusHistory(Record):
    application = models.ForeignKey(Application, on_delete=models.CASCADE, related_name="history")
    status = models.CharField(max_length=20)
    detail = models.JSONField(default=dict)


class Invitation(Record):
    person = models.ForeignKey(Person, on_delete=models.CASCADE)
    job = models.ForeignKey(Internship, on_delete=models.CASCADE)
    status = models.CharField(max_length=20, default="Pending")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["person", "job"], name="invitation_unique")]


class Post(Record):
    author = models.ForeignKey(Person, on_delete=models.CASCADE)
    body = models.TextField()
    visibility = models.CharField(max_length=20, default="All")


class Reaction(Record):
    person = models.ForeignKey(Person, on_delete=models.CASCADE)
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="reactions")
    kind = models.CharField(max_length=20, default="Like")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["person", "post"], name="reaction_unique")]


class Comment(Record):
    author = models.ForeignKey(Person, on_delete=models.CASCADE)
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="comments")
    parent = models.ForeignKey("self", null=True, blank=True, on_delete=models.CASCADE)
    body = models.TextField()


class Connection(Record):
    sender = models.ForeignKey(Person, on_delete=models.CASCADE, related_name="sent_connections")
    recipient = models.ForeignKey(Person, on_delete=models.CASCADE, related_name="received_connections")
    status = models.CharField(max_length=20, default="Pending")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["sender", "recipient"], name="connection_unique")]


class Follow(Record):
    person = models.ForeignKey(Person, on_delete=models.CASCADE)
    target = models.ForeignKey(Person, on_delete=models.CASCADE, related_name="followers")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["person", "target"], name="follow_unique")]


class Thread(Record):
    first = models.ForeignKey(Person, on_delete=models.CASCADE, related_name="first_threads")
    second = models.ForeignKey(Person, on_delete=models.CASCADE, related_name="second_threads")


class Message(Record):
    thread = models.ForeignKey(Thread, on_delete=models.CASCADE, related_name="messages")
    sender = models.ForeignKey(Person, on_delete=models.CASCADE)
    body = models.TextField()
    read = models.BooleanField(default=False)


class Notification(Record):
    person = models.ForeignKey(Person, on_delete=models.CASCADE, related_name="notifications")
    text = models.CharField(max_length=250)
    category = models.CharField(max_length=30)
    path = models.CharField(max_length=250, blank=True)
    read = models.BooleanField(default=False)


class SavedSearch(Record):
    person = models.ForeignKey(Person, on_delete=models.CASCADE)
    name = models.CharField(max_length=120)
    filters = models.JSONField(default=dict)


class LearningItem(Record):
    person = models.ForeignKey(Person, on_delete=models.CASCADE)
    skill = models.CharField(max_length=80)
    status = models.CharField(max_length=20, default="Learning")


class AiSuggestionLog(Record):
    person = models.ForeignKey(Person, on_delete=models.CASCADE)
    feature = models.CharField(max_length=40)
    provider = models.CharField(max_length=30)
    outcome = models.CharField(max_length=20)


class CommunityGroup(Record):
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    owner = models.ForeignKey(Person, on_delete=models.CASCADE)


class GroupMembership(Record):
    group = models.ForeignKey(CommunityGroup, on_delete=models.CASCADE)
    person = models.ForeignKey(Person, on_delete=models.CASCADE)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["group", "person"], name="group_member_unique")]


class CommunityEvent(Record):
    owner = models.ForeignKey(Person, on_delete=models.CASCADE)
    title = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    starts = models.DateTimeField()
    location = models.CharField(max_length=150)


class EventAttendance(Record):
    event = models.ForeignKey(CommunityEvent, on_delete=models.CASCADE)
    person = models.ForeignKey(Person, on_delete=models.CASCADE)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["event", "person"], name="event_attendee_unique")]


class Recommendation(Record):
    requester = models.ForeignKey(Person, on_delete=models.CASCADE, related_name="recommendations_requested")
    writer = models.ForeignKey(Person, on_delete=models.CASCADE, related_name="recommendations_written")
    body = models.TextField(blank=True)
    status = models.CharField(max_length=20, default="Requested")


class TagFollow(Record):
    person = models.ForeignKey(Person, on_delete=models.CASCADE)
    tag = models.CharField(max_length=80)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["person", "tag"], name="tag_follow_unique")]


class CompanyFollow(Record):
    person = models.ForeignKey(Person, on_delete=models.CASCADE)
    company = models.ForeignKey(Company, on_delete=models.CASCADE)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["person", "company"], name="company_follow_unique")]


class CompanyReview(Record):
    person = models.ForeignKey(Person, on_delete=models.CASCADE)
    company = models.ForeignKey(Company, on_delete=models.CASCADE)
    rating = models.PositiveIntegerField()
    pros = models.TextField(blank=True)
    cons = models.TextField(blank=True)
    response = models.TextField(blank=True)
    status = models.CharField(max_length=20, default="Pending")


class SkillProposal(Record):
    person = models.ForeignKey(Person, on_delete=models.CASCADE)
    name = models.CharField(max_length=80)
    status = models.CharField(max_length=20, default="Pending")


class MessageTemplate(Record):
    person = models.ForeignKey(Person, on_delete=models.CASCADE)
    title = models.CharField(max_length=120)
    body = models.TextField()


class ExternalApplication(Record):
    person = models.ForeignKey(Person, on_delete=models.CASCADE)
    title = models.CharField(max_length=140)
    company = models.CharField(max_length=120)
    source = models.CharField(max_length=120)
    status = models.CharField(max_length=20, default="Applied")
    notes = models.TextField(blank=True)


class GroupPost(Record):
    group = models.ForeignKey(CommunityGroup, on_delete=models.CASCADE)
    author = models.ForeignKey(Person, on_delete=models.CASCADE)
    body = models.TextField()


class PremiumRequest(Record):
    company = models.ForeignKey(Company, on_delete=models.CASCADE)
    status = models.CharField(max_length=20, default="Pending")


class DemoRecord(models.Model):
    """Provenance for records created by the demo seed command."""
    model_label = models.CharField(max_length=100)
    object_id = models.UUIDField()

    class Meta:
        constraints = [models.UniqueConstraint(fields=["model_label", "object_id"], name="unique_demo_record")]
