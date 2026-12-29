import os
from datetime import date, timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from internq.demo_records import record_demo_creations
from internq.models import (
    Application,
    CommunityEvent,
    CommunityGroup,
    Company,
    Connection,
    EventAttendance,
    GroupMembership,
    GroupPost,
    Internship,
    JobActivity,
    Message,
    Notification,
    Person,
    PersonSkill,
    Post,
    Reaction,
    Resume,
    Skill,
    StatusHistory,
    Thread,
)
from internq.services import aliases, matching_profile
from matching.rules import calculate

SKILLS = ["Python", "SQL", "React", "TypeScript", "JavaScript", "Figma", "Git", "Django",
          "HTML", "CSS", "Excel", "Tableau", "Power BI", "Java", "Kotlin", "Swift", "Go",
          "Docker", "Linux", "PostgreSQL", "REST APIs", "Statistics", "Research", "Prototyping",
          "Accessibility", "Testing", "Selenium", "Analytics", "Communication", "Product strategy",
          "Notion", "Miro", "Data visualization", "Pandas", "NumPy", "Machine learning",
          "FastAPI", "Node.js", "MongoDB", "Flutter", "Dart", "C#", " .NET", "CI/CD",
          "Playwright", "Jira", "SEO", "Copywriting", "Marketing", "Business analysis",
          "Funnel analysis", "User interviews", "R", "Spark", "Airflow", "Figma Auto Layout",
          "Design systems", "Usability testing", "Table design", "Networking", "Cloud basics",
          "Documentation", "Agile"]
NAMES = ["Aisha Sadykova", "Timur Bekov", "Dana Akhmetova", "Arman Nurgali", "Alina Kenzhe",
         "Dias Omarov", "Madina Zhanibek", "Nursultan Aliyev", "Amina Iskakova", "Miras Tulegen",
         "Aray Bektas", "Sanzhar Amanov", "Zarina Suleimen", "Adil Serik", "Aruzhan Kairat",
         "Ilyas Askar", "Kamila Dosova", "Daniyar Musa", "Aigerim Sapar", "Rayan Yermek",
         "Malika Aben", "Azamat Baimukhan", "Inkar Tursyn", "Nurali Abay", "Samal Erkin",
         "Bekzat Rakhim", "Ayaulym Dauren", "Aslan Murat", "Diana Kairat", "Ernar Bolat",
         "Zere Madi", "Alihan Aset", "Amina Yerlan", "Daulet Baur", "Nazym Rinat",
         "Adiya Sultan", "Temirlan Arystan", "Aya Nur", "Ibrahim Ali", "Sofia Askar"]
COMPANIES = ["Aster Labs", "Nomad Digital", "Steppe Studio", "Orion Analytics", "Qazaq Cloud",
             "Brightline", "Caspian Systems", "Nova Product", "Vertex Works", "Vector Finance",
             "Alatau Tech", "Mosaic Research", "Altair Mobile", "Aral Media", "Pulse Commerce"]
ROLES = [
    ("Data Analyst Intern", "Data", ["SQL", "Python", "Excel", "Tableau"]),
    ("Frontend Developer Intern", "Frontend", ["React", "TypeScript", "HTML", "CSS", "Git"]),
    ("Product Design Intern", "Design", ["Figma", "Prototyping", "Research", "Accessibility"]),
    ("Backend Developer Intern", "Backend", ["Python", "Django", "PostgreSQL", "REST APIs"]),
    ("QA Engineer Intern", "QA", ["Testing", "Selenium", "Playwright", "Git"]),
    ("Product Management Intern", "Product", ["Product strategy", "Analytics", "Notion", "Research"]),
    ("Mobile Developer Intern", "Mobile", ["Kotlin", "Swift", "Flutter", "Git"]),
    ("Business Analyst Intern", "BA", ["SQL", "Business analysis", "Miro", "Documentation"]),
    ("Marketing Intern", "Marketing", ["Marketing", "SEO", "Copywriting", "Analytics"]),
    ("IT Support Intern", "IT Support", ["Linux", "Networking", "Documentation"]),
    ("DevOps Intern", "DevOps", ["Docker", "Linux", "CI/CD", "Git"]),
    ("Security Operations Intern", "Operations", ["Linux", "Networking", "Documentation"]),
]


class Command(BaseCommand):
    @transaction.atomic
    def handle(self, *args, **options):
        if os.environ.get("SEED_DEMO") != "1":
            self.stdout.write("Demo seeding is disabled. Set SEED_DEMO=1 to enable it.")
            return
        with record_demo_creations():
            self.seed()

    def seed(self):
        if Person.objects.exists():
            self.stdout.write("Demo data already exists.")
            return
        now = timezone.now()
        skills = {name: Skill.objects.create(name=name.strip(), aliases=(
            ["JS"] if name == "JavaScript" else ["Postgres"] if name == "PostgreSQL" else [])) for name in SKILLS}
        cities = ["Almaty", "Astana", "Shymkent"]
        students = []
        for i, name in enumerate(NAMES):
            chosen = ["SQL", "Python", "Excel", "Git", "Data visualization"] if i == 0 else ROLES[i % len(ROLES)][2][:3] + ["Git"]
            person = Person.objects.create(name=name, role="student", headline="Data Analytics Student" if i == 0 else ROLES[i % len(ROLES)][0].replace(" Intern", " Student"),
                city=cities[i % 3], about="I enjoy turning ideas into practical projects and learning alongside a team.",
                education=[{"university": "Almaty University", "major": "Computer Science", "degree": "Bachelor", "year": 2027}],
                languages={"English": "B2", "Russian": "C1"}, open_to_work=True,
                preferences={"field": "Data" if i == 0 else ROLES[i % len(ROLES)][1], "format": "Hybrid"})
            for pos, skill in enumerate(dict.fromkeys(chosen)):
                PersonSkill.objects.create(person=person, skill=skills[skill], position=pos, pinned=pos < 3)
            Resume.objects.create(person=person, title="Main resume", skills=chosen, primary=True)
            students.append(person)
        companies = []
        for i, name in enumerate(COMPANIES):
            owner = Person.objects.create(name=["Alex Morgan", "Mira Toleu", "Samat Rysbek"][i % 3] + (f" {i}" if i > 2 else ""),
                role="employer", headline="Talent Partner", city=cities[i % 3])
            companies.append(Company.objects.create(name=name, owner=owner, industry=["Technology", "Design", "Analytics"][i % 3],
                city=cities[i % 3], description=f"{name} is a fictional Kazakhstan-based team building digital products.",
                size="11–50", verified=i % 3 != 2))
        Person.objects.create(name="InternQ Admin", role="admin", headline="Community Administrator", city="Almaty")
        jobs = []
        for i in range(60):
            title, field, needed = ROLES[i % len(ROLES)]
            if i % len(ROLES) == 0:
                title = ["Data Analyst Intern", "Business Intelligence Intern", "Product Analytics Intern", "Reporting Analyst Intern", "Junior Data Specialist"][i // len(ROLES)]
            company = companies[i % len(companies)]
            requirements = [{"type": "skill", "value": skill, "importance": "Required" if n < 2 else "Preferred"}
                            for n, skill in enumerate(needed)]
            if i % 3 == 0:
                requirements.append({"type": "language", "value": "English", "level": "B1", "importance": "Preferred"})
            job = Internship.objects.create(company=company, title=title, field=field, city=cities[i % 3],
                format=["Hybrid", "On-site", "Remote"][i % 3], employment="Part-time",
                stipend=[180000, 150000, 200000, 220000][i % 4],
                description=f"Join the {company.name} team to work on real projects with support from an experienced mentor.",
                responsibilities="Collaborate with the team, document your work and present your results.",
                requirements=requirements, min_years=0, experience_text="No previous experience required.", entry=True,
                deadline=date.today() + timedelta(days=14 + i % 30), status="closed" if i >= 45 else "published")
            Internship.objects.filter(pk=job.pk).update(created_at=now - timedelta(hours=i * 5))
            jobs.append(job)
        alias_map = aliases()
        for i in range(200):
            person = students[1 + i % 39]
            job = jobs[(i * 7 + i // 39) % 60]
            app, created = Application.objects.get_or_create(person=person, job=job, defaults={
                "status": ["Applied", "Shortlisted", "Interview", "Offer"][i % 4], "score": calculate(matching_profile(person), job.requirements, alias_map)["score"],
                "letter": "I would be happy to contribute to your team."})
            if created:
                StatusHistory.objects.create(application=app, status=app.status)
        for i in range(100):
            post = Post.objects.create(author=students[(i + 1) % 40],
                body=["I just finished a data visualization project using SQL and Python. Excited to keep learning with the community.",
                      "Looking forward to the next design meetup in Almaty. What are you working on this week?",
                      "Sharing a small lesson from my internship search: a clear project description makes a difference.",
                      "I have been practicing technical interviews and documenting my progress. Happy to connect with fellow students."][i % 4])
            Post.objects.filter(pk=post.pk).update(created_at=now - timedelta(hours=i + 1))
            if i % 2 == 0:
                Reaction.objects.create(person=students[(i + 3) % 40], post=post)
        for other in students[1:5]:
            Connection.objects.create(sender=students[0], recipient=other, status="Accepted")
        thread = Thread.objects.create(first=students[0], second=students[1])
        Message.objects.create(thread=thread, sender=students[1], body="Hi Aisha! Have you found any interesting internships this week?")
        Notification.objects.create(person=students[0], text="Timur sent you a message", category="messages", path="/messaging")
        Notification.objects.create(person=students[0], text="New internships are available in Data", category="jobs", path="/jobs")
        JobActivity.objects.create(person=students[0], job=jobs[3], saved=True)
        for i, title in enumerate(["Data learners", "Product design circle", "Internship interview practice"]):
            group = CommunityGroup.objects.create(name=title, owner=students[i], description="A place to exchange ideas and resources.")
            for member in students[i:i + 3]:
                GroupMembership.objects.create(group=group, person=member)
            GroupPost.objects.create(group=group, author=students[i], body="Welcome! Share what you are learning this week.")
        event = CommunityEvent.objects.create(owner=students[0], title="Portfolio review meetup",
            description="Bring a project and discuss it with peers.", starts=now + timedelta(days=7), location="Almaty · Online")
        EventAttendance.objects.create(event=event, person=students[0])
        self.stdout.write(self.style.SUCCESS(f"Created {len(students)} students, {len(companies)} companies and {len(jobs)} internships."))
