from matching.rules import band, beginner_fit, calculate


def requirement(value, importance="Required", kind="skill", **extra):
    return {"type": kind, "value": value, "importance": importance, **extra}


def test_weighted_score():
    result = calculate({"skills": ["Python"]}, [requirement("Python"), requirement("SQL", "Preferred")])
    assert (result["score"], result["earned"], result["possible"]) == (60, 3, 5)


def test_aliases():
    result = calculate({"skills": ["JS"]}, [requirement("JavaScript")],
                       {"js": "javascript", "javascript": "javascript"})
    assert result["score"] == 100


def test_unknown_profile_is_not_missing():
    result = calculate({"skills": None}, [requirement("Python")])
    assert result["score"] is None
    assert result["requirements"][0]["status"] == "unknown"
    assert result["incomplete"]


def test_known_empty_skills():
    result = calculate({"skills": []}, [requirement("Python")])
    assert result["score"] == 0
    assert result["requirements"][0]["status"] == "missing"


def test_unweighted_requirements():
    result = calculate({"skills": ["Python"]}, [requirement("Python", "Unspecified")])
    assert result["score"] is None
    assert result["requirements"][0]["status"] == "notscored"


def test_half_up_rounding():
    result = calculate({"skills": ["A"]}, [requirement("A", "Optional"), requirement("B", "Required"),
                                               requirement("C", "Preferred"), requirement("D", "Optional"),
                                               requirement("E", "Optional")])
    assert result["score"] == 13


def test_language_level():
    result = calculate({"languages": {"English": "B2"}}, [
        requirement("English", kind="language", level="B1"),
        requirement("English", kind="language", level="C1")])
    assert result["score"] == 50
    assert [r["status"] for r in result["requirements"]] == ["matched", "missing"]


def test_language_names_accept_russian_alias_and_case_normalized_levels():
    result = calculate({"languages": {"Английский язык": "b1"}}, [
        requirement("English", kind="language", level="B1"),
        requirement("английский", kind="language", level="B2"),
    ])
    assert [row["status"] for row in result["requirements"]] == ["matched", "missing"]
    assert result["score"] == 50


def test_major_and_missing_language():
    result = calculate({"majors": ["Computer Science"], "languages": {"English": "B1"}}, [
        requirement(["Computer Science", "Mathematics"], kind="major"),
        requirement("German", kind="language", level="B2")])
    assert result["score"] == 100
    assert result["incomplete"]
    assert result["requirements"][1]["status"] == "unknown"


def test_skill_requirement_compares_proficiency_levels():
    result = calculate({"skills": ["Linux"], "skill_levels": {"Linux": "Intermediate"}}, [
        requirement("Linux", level="Basic"), requirement("Linux", "Preferred", level="Advanced"),
    ])
    assert [row["status"] for row in result["requirements"]] == ["matched", "missing"]
    assert [row["candidate_level"] for row in result["requirements"]] == ["Intermediate", "Intermediate"]
    assert result["score"] == 60


def test_skill_requirement_without_profile_level_is_unknown():
    result = calculate({"skills": ["Linux"]}, [requirement("Linux", level="Intermediate")])
    assert result["requirements"][0]["status"] == "unknown"


def test_beginner_contradiction_and_bands():
    result = beginner_fit({"min_years": 2, "entry": True, "experience_text": "Junior, 2 years"})
    assert result["status"] == "Unclear"
    assert result["quote"] == "Junior, 2 years"
    assert [band(x) for x in (None, 0, 39, 40, 74, 75, 100)] == [
        "Unknown", "Low", "Low", "Partial", "Partial", "High", "High"]
