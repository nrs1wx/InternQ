from decimal import ROUND_HALF_UP, Decimal

WEIGHTS = {"Required": 3, "Preferred": 2, "Optional": 1, "Unspecified": 0}
LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"]


def normalize(value, aliases):
    key = str(value).strip().casefold()
    return aliases.get(key, key)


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
        if weight == 0:
            status = "notscored"
        elif kind == "skill" and skills is not None:
            status = "matched" if normalize(value, aliases) in {normalize(s, aliases) for s in skills} else "missing"
        elif kind == "language" and languages:
            current = next((v for k, v in languages.items() if k.casefold() == str(value).casefold()), None)
            target = requirement.get("level")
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
        rows.append({**requirement, "status": status, "points": weight if status == "matched" else 0, "possible_points": weight})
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
