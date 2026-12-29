"""Student internship search using validated AI extraction and server-side matching."""
import json
import re
from datetime import date

from django.db.models import Q

from internq.models import Internship, Skill
from internq.services import aliases, job_data, matching_profile
from internq.skill_catalog import SKILL_CATALOG

FORMATS = ("Remote", "Hybrid", "On-site")
EMPLOYMENTS = ("Full-time", "Part-time", "Flexible")
SKILL_TRANSLITERATIONS = {
    "python": ("питон", "пайто", "пайтон"),
    "django": ("джанго",),
    "linux": ("линукс", "линус"),
    "git": ("гит",),
    "javascript": ("джаваскрипт", "жаваскрипт"),
    "typescript": ("тайпскрипт",),
    "react": ("реакт",),
    "docker": ("докер",),
    "postgresql": ("постгрес", "постгрескьюэл"),
    "java": ("джава",),
    "kotlin": ("котлин",),
    "swift": ("свифт",),
    "figma": ("фигма",),
    "excel": ("эксель",),
    "tableau": ("табло",),
}


def _clean_personal_data(value, person):
    value = str(value or "")[:1000]
    value = re.sub(r"[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}", "[private email]", value)
    value = re.sub(r"(?<!\w)\+?\d[\d\s().-]{6,}\d(?!\w)", "[private phone]", value)
    if person.name.strip():
        value = re.sub(re.escape(person.name), "[private name]", value, flags=re.IGNORECASE)
    return value


def _catalog():
    skill_rows = list(Skill.objects.all().order_by("name"))
    skill_names = sorted({skill.name for skill in skill_rows} | set(SKILL_CATALOG), key=str.casefold)
    alias_map = aliases()
    fields = sorted(set(Internship.objects.filter(status="published").values_list("field", flat=True)) - {""})
    cities = sorted(set(Internship.objects.filter(status="published").values_list("city", flat=True)) - {""})
    formats = sorted(set(Internship.objects.filter(status="published").values_list("format", flat=True)) & set(FORMATS))
    employments = sorted(set(Internship.objects.filter(status="published").values_list("employment", flat=True)) & set(EMPLOYMENTS))
    return skill_names, alias_map, fields, cities, formats or list(FORMATS), employments or list(EMPLOYMENTS)


def _fallback_extract(text, catalog):
    names, alias_map, fields, cities, formats, employments = catalog
    folded = text.casefold()
    skills = []
    for skill in names:
        terms = [skill, *(alias for alias, canonical in alias_map.items() if canonical == skill.casefold()),
                 *SKILL_TRANSLITERATIONS.get(skill.casefold(), ())]
        if any(re.search(r"(?<!\w)" + re.escape(term.casefold()) + r"(?!\w)", folded) for term in terms):
            skills.append(skill)
    city = next((value for value in cities if value.casefold() in folded), None)
    format_value = next((value for value in formats if value.casefold() in folded), None)
    if not format_value and re.search(r"remote|удал[её]н", folded):
        format_value = next((v for v in formats if v.casefold() == "remote"), None)
    if not format_value and re.search(r"hybrid|гибрид", folded):
        format_value = next((v for v in formats if v.casefold() == "hybrid"), None)
    employment = next((value for value in employments if value.casefold() in folded), None)
    if not employment and re.search(r"part.?time|неполный день|частичн", folded):
        employment = next((v for v in employments if v.casefold() == "part-time"), None)
    direction = next((field for field in fields if field.casefold() in folded), None)
    if not direction:
        direction = next((job.title for job in Internship.objects.filter(status="published")
                          if job.title.casefold().replace(" intern", "") in folded), None)
    years = re.search(r"(?:\b|^)(\d{1,2})\s*(?:years?|лет|года|год)(?:\b|$)", folded)
    return {"skills": skills, "languages": {}, "city": city, "format": format_value,
            "employment": employment, "experience_years": int(years.group(1)) if years else None,
            "direction": direction, "clarifying_question": None}


def _requirement_label(value):
    if isinstance(value, list):
        return ", ".join(str(item) for item in value)
    return str(value)


def _rule_summary(match, language):
    groups = {state: [_requirement_label(row["value"]) for row in match["requirements"] if row["status"] == state]
              for state in ("matched", "missing", "unknown")}
    if match["score"] is None:
        return ("В профиле пока недостаточно данных для оценки." if language == "ru" else
                "There is not enough profile data to score this internship.")
    if language == "ru":
        opening = "Подтверждены: " + ", ".join(groups["matched"]) + "." if groups["matched"] else "Подтверждённых совпадений пока нет."
        notes = []
        if groups["missing"]:
            notes.append("Не хватает: " + ", ".join(groups["missing"]))
        if groups["unknown"]:
            notes.append("Нет данных: " + ", ".join(groups["unknown"]))
        return opening if not notes else opening + " " + "; ".join(notes) + "."
    opening = "Confirmed: " + ", ".join(groups["matched"]) + "." if groups["matched"] else "No requirements are confirmed yet."
    notes = []
    if groups["missing"]:
        notes.append("Missing: " + ", ".join(groups["missing"]))
    if groups["unknown"]:
        notes.append("No profile data: " + ", ".join(groups["unknown"]))
    return opening if not notes else opening + " " + "; ".join(notes) + "."


def _valid_parameters(raw, catalog):
    if not isinstance(raw, str):
        return None
    try:
        data = json.loads(raw)
    except (ValueError, TypeError):
        return None
    if not isinstance(data, dict):
        return None
    names, alias_map, fields, cities, formats, employments = catalog
    allowed = {name.casefold(): name for name in names}
    skill_values = data.get("skills", [])
    if not isinstance(skill_values, list) or len(skill_values) > 20:
        return None
    skills = []
    for value in skill_values:
        if not isinstance(value, str) or len(value) > 80:
            continue
        canonical = alias_map.get(value.casefold())
        if canonical and canonical in allowed and allowed[canonical] not in skills:
            skills.append(allowed[canonical])
    languages = {}
    raw_languages = data.get("languages", [])
    if isinstance(raw_languages, list):
        for item in raw_languages[:10]:
            if not isinstance(item, dict):
                continue
            name, level = item.get("name"), item.get("level")
            if isinstance(name, str) and name.casefold() in {"english", "russian", "kazakh"} and level in ("A1", "A2", "B1", "B2", "C1", "C2"):
                languages[name.title()] = level
    def choice(key, options):
        value = data.get(key)
        if not isinstance(value, str):
            return None
        return next((option for option in options if option.casefold() == value.casefold()), None)
    exp = data.get("experience_years")
    exp = exp if isinstance(exp, int) and not isinstance(exp, bool) and 0 <= exp <= 60 else None
    direction = choice("direction", fields)
    question = data.get("clarifying_question")
    question = question.strip()[:240] if isinstance(question, str) and question.strip() else None
    return {"skills": skills, "languages": languages, "city": choice("city", cities),
            "format": choice("format", formats), "employment": choice("employment", employments),
            "experience_years": exp, "direction": direction, "clarifying_question": question}


def _ai_extract(conversation, catalog, person, language):
    from ai.providers import OpenAIProvider

    names, _, fields, cities, formats, employments = catalog
    facts = {"conversation": conversation, "known_skills": names[:250], "known_directions": fields[:80],
             "known_cities": cities[:80], "known_formats": formats, "known_employment": employments,
             "language": "Russian" if language == "ru" else "English"}
    raw = OpenAIProvider().generate("Internship search", facts, "", person)
    return _valid_parameters(raw, catalog)


def _ai_explain(results, person, language):
    from ai.providers import OpenAIProvider

    facts = {"language": "Russian" if language == "ru" else "English", "results": [
        {"id": row["id"], "title": row["title"], "score": row["match"]["score"],
         "requirements": [{"value": r["value"], "status": r["status"], "importance": r.get("importance", "Unspecified")}
                          for r in row["match"]["requirements"]]}
        for row in results]}
    return OpenAIProvider().generate("Internship search explanation", facts, "", person)


def _validated_explanations(raw, results):
    if not raw:
        return {}
    try:
        data = json.loads(raw)
    except (ValueError, TypeError):
        return {}
    if not isinstance(data, dict) or not isinstance(data.get("results"), list):
        return {}
    valid_ids = {row["id"] for row in results}
    output = {}
    for item in data["results"][:5]:
        if not isinstance(item, dict) or item.get("id") not in valid_ids:
            continue
        summary = item.get("summary")
        if isinstance(summary, str) and 0 < len(summary.strip()) <= 220 and not re.search(r"[\d%\r\n]", summary):
            output[item["id"]] = summary.strip()
    return output


def search_internships(person, messages, language="en"):
    if not isinstance(messages, list) or not messages:
        raise ValueError("Write what you know and what kind of internship you are looking for.")
    if len(messages) > 12:
        messages = messages[-12:]
    cleaned = []
    for row in messages:
        if not isinstance(row, dict) or row.get("role") not in ("user", "assistant"):
            continue
        content = row.get("content")
        if not isinstance(content, str) or not content.strip():
            continue
        cleaned.append({"role": row["role"], "content": _clean_personal_data(content, person)})
    if not cleaned or cleaned[-1]["role"] != "user":
        raise ValueError("Send a new message before searching.")
    conversation = json.dumps(cleaned[-8:], ensure_ascii=False)
    catalog = _catalog()
    parameters = _ai_extract(conversation, catalog, person, language)
    source = "AI" if parameters is not None else "Rules"
    if parameters is None:
        parameters = _fallback_extract(" ".join(row["content"] for row in cleaned if row["role"] == "user"), catalog)
    profile = matching_profile(person)
    profile["skills"] = list(dict.fromkeys([*(profile.get("skills") or []), *parameters["skills"]])) or None
    profile["languages"] = {**(profile.get("languages") or {}), **parameters["languages"]}
    profile["city"] = parameters["city"] or profile.get("city", "")
    profile["years"] = parameters["experience_years"] if parameters["experience_years"] is not None else profile.get("years")
    profile["preferences"] = {**(profile.get("preferences") or {})}
    if parameters["format"]:
        profile["preferences"]["format"] = parameters["format"]
    if parameters["employment"]:
        profile["preferences"]["employment"] = parameters["employment"]
    has_search_context = bool(parameters["skills"] or parameters["direction"] or parameters["city"] or profile.get("skills"))
    if not has_search_context:
        question = parameters["clarifying_question"] or (
            "Напишите несколько навыков или направление стажировки, которое вас интересует." if language == "ru" else
            "Tell me a few skills or the internship field you are interested in.")
        return {"question": question, "parameters": parameters, "results": [], "source": source}

    today = date.today()
    jobs = Internship.objects.select_related("company").filter(status="published").filter(
        Q(deadline__isnull=True) | Q(deadline__gte=today))
    if parameters["city"]:
        jobs = jobs.filter(Q(city__iexact=parameters["city"]) | Q(format__iexact="Remote"))
    if parameters["format"]:
        jobs = jobs.filter(format__iexact=parameters["format"])
    if parameters["employment"]:
        jobs = jobs.filter(employment__iexact=parameters["employment"])
    if parameters["direction"]:
        jobs = jobs.filter(Q(field__iexact=parameters["direction"]) | Q(title__icontains=parameters["direction"]))
    if parameters["experience_years"] is not None:
        jobs = jobs.filter(Q(min_years__isnull=True) | Q(min_years__lte=parameters["experience_years"]))
    alias_map = aliases()
    results = []
    for job in jobs:
        row = job_data(job, profile, alias_map)
        results.append(row)
    results.sort(key=lambda row: (row["match"]["score"] is not None,
                                  row["match"]["score"] if row["match"]["score"] is not None else -1,
                                  row["created_at"]), reverse=True)
    results = results[:5]
    explanations = _validated_explanations(_ai_explain(results, person, language) if results else None, results)
    for row in results:
        missing = [_requirement_label(r["value"]) for r in row["match"]["requirements"] if r["status"] == "missing"]
        row["assistant_summary"] = explanations.get(row["id"], _rule_summary(row["match"], language))
        row["assistant_advice"] = (("Подтяните: " if language == "ru" else "Consider improving: ") + ", ".join(missing)) if missing else (
            "Добавьте в профиль больше сведений о навыках и опыте." if language == "ru" else
            "Add more profile details about your skills and experience.")
    return {"question": None, "parameters": parameters, "results": results, "source": source}
