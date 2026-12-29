from decimal import ROUND_HALF_UP, Decimal

WEIGHTS = {"Required": 3, "Preferred": 2, "Optional": 1, "Unspecified": 0}
LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"]
SKILL_LEVELS = ["Basic", "Intermediate", "Advanced"]
LANGUAGE_ALIASES = {
    "english": "english", "английский": "english", "английский язык": "english", "en": "english",
    "russian": "russian", "русский": "russian", "русский язык": "russian", "ru": "russian",
    "kazakh": "kazakh", "казахский": "kazakh", "казахский язык": "kazakh", "kk": "kazakh",
}


def normalize(value, aliases):
    key = str(value).strip().casefold()
    return aliases.get(key, key)


def normalize_language(value):
    key = " ".join(str(value).strip().casefold().split())
    return LANGUAGE_ALIASES.get(key, key)


def beginner_fit(job):
    years = job.get("min_years")
    text = job.get("experience_text", "")
    if years is None or not text:
        return {"status": "Unclear", "reason": "Experience level is not specified", "quote": text}
    if job.get("entry") and years > 0:
        return {"status": "Unclear", "reason": f"Entry level is stated but {years}+ years are required", "quote": text}
    if years == 0:
        return {"status": "Suitable", "reason": "No previous experience required", "quote": text}
    return {"status": "Not suitable", "reason": f"{years}+ years of experience required", "quote": text}


def calculate(profile, requirements, aliases=None):
    aliases = aliases or {}
    skills = profile.get("skills")
    skill_levels = {normalize(k, aliases): v for k, v in (profile.get("skill_levels") or {}).items()}
    languages = profile.get("languages")
    majors = profile.get("majors")
    rows = []
    earned = possible = required = required_matched = 0
    incomplete = False
    for requirement in requirements:
        importance = requirement.get("importance", "Unspecified")
        weight = WEIGHTS.get(importance, 0)
        kind = requirement.get("type", "skill")
        value = requirement.get("value", "")
        status = "unknown"
        candidate_level = None
        if weight == 0:
            status = "notscored"
        elif kind == "skill" and skills is not None:
            normalized_value = normalize(value, aliases)
            profile_skills = {normalize(s, aliases) for s in skills}
            if normalized_value not in profile_skills:
                status = "missing"
            elif requirement.get("level") in SKILL_LEVELS:
                candidate_level = skill_levels.get(normalized_value)
                if candidate_level in SKILL_LEVELS:
                    status = "matched" if SKILL_LEVELS.index(candidate_level) >= SKILL_LEVELS.index(requirement["level"]) else "missing"
            else:
                status = "matched"
        elif kind == "language" and languages:
            current = next((v for k, v in languages.items() if normalize_language(k) == normalize_language(value)), None)
            current = str(current).strip().upper() if current is not None else None
            target = str(requirement.get("level", "")).strip().upper()
            if current in LEVELS and target in LEVELS:
                status = "matched" if LEVELS.index(current) >= LEVELS.index(target) else "missing"
        elif kind == "major" and majors:
            accepted = value if isinstance(value, list) else [value]
            status = "matched" if {str(x).casefold() for x in majors} & {str(x).casefold() for x in accepted} else "missing"
        if status in ("unknown", "notscored"):
            incomplete = True
        else:
            possible += weight
            if status == "matched":
                earned += weight
        if importance == "Required":
            required += 1
            required_matched += int(status == "matched")
        row = {**requirement, "status": status, "points": weight if status == "matched" else 0, "possible_points": weight}
        if kind == "skill" and requirement.get("level") in SKILL_LEVELS:
            row["candidate_level"] = candidate_level
        rows.append(row)
    score = int((Decimal(earned * 100) / Decimal(possible)).quantize(Decimal("1"), rounding=ROUND_HALF_UP)) if possible else None
    return {"score": score, "earned": earned, "possible": possible, "incomplete": incomplete,
            "required": required, "required_matched": required_matched, "requirements": rows}


def band(score):
    if score is None:
        return "Unknown"
    if score >= 75:
        return "High"
    if score >= 40:
        return "Partial"
    return "Low"
