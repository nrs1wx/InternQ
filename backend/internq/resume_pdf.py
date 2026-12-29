from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from django.http import FileResponse, JsonResponse
from django.views.decorators.http import require_GET
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

from .accounts import account_required
from .models import Application, Person, Resume


def may_download(viewer, person, resume):
    """Your own resume, or a candidate who applied to your internship."""
    if viewer == person:
        return True
    received = Application.objects.filter(person=person, job__company__owner=viewer)
    if resume and not resume.visible:
        received = received.filter(resume=resume)
    return received.exists()


@require_GET
@account_required
def download_resume(request, person_id):
    try:
        person = Person.objects.get(pk=person_id)
        resume_id = request.GET.get("resume")
        resume = Resume.objects.get(pk=resume_id, person=person) if resume_id else None
    except (Person.DoesNotExist, Resume.DoesNotExist, ValueError):
        return JsonResponse({"error": "Resume not found"}, status=404)
    if not may_download(request.person, person, resume):
        return JsonResponse({"error": "Resume not found"}, status=404)
    if "InternQ" not in pdfmetrics.getRegisteredFontNames():
        font = Path(__file__).resolve().parent.parent / "fonts" / "DejaVuSans.ttf"
        pdfmetrics.registerFont(TTFont("InternQ", str(font)))
    output = BytesIO()
    doc = SimpleDocTemplate(output, title="InternQ resume", rightMargin=48, leftMargin=48, topMargin=48, bottomMargin=48)
    title = ParagraphStyle("title", fontName="InternQ", fontSize=23, leading=30, textColor=colors.HexColor("#4930b5"))
    heading = ParagraphStyle("heading", fontName="InternQ", fontSize=14, leading=20, textColor=colors.HexColor("#4930b5"))
    body = ParagraphStyle("body", fontName="InternQ", fontSize=10, leading=16)
    story = [Paragraph(escape(person.name), title), Paragraph(escape(person.headline + " · " + person.city), body), Spacer(1, 16)]
    skills = resume.skills if resume else [s.skill.name for s in person.skills.select_related("skill").order_by("position")]
    sections = [("About", [person.about]), ("Skills", [", ".join(skills)]),
                ("Education", [" · ".join(str(v) for v in e.values()) for e in person.education]),
                ("Experience", [" · ".join(str(v) for v in e.values()) for e in person.experience]),
                ("Projects", [" · ".join(str(v) for v in e.values()) for e in person.projects]),
                ("Languages", [f"{k}: {v}" for k, v in person.languages.items()])]
    for label, entries in sections:
        if not any(entries):
            continue
        story.extend([Paragraph(label, heading), Spacer(1, 4)])
        story.extend(Paragraph(escape(entry), body) for entry in entries if entry)
        story.append(Spacer(1, 12))
    doc.build(story)
    output.seek(0)
    return FileResponse(output, as_attachment=True, filename="internq-resume.pdf", content_type="application/pdf")
