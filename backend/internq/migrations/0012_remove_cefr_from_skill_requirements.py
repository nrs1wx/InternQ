from django.db import migrations

CEFR_LEVELS = {"A1", "A2", "B1", "B2", "C1", "C2"}


def remove_language_levels_from_skills(apps, schema_editor):
    internship = apps.get_model("internq", "Internship")
    queryset = internship.objects.using(schema_editor.connection.alias).only("id", "requirements")
    for job in queryset.iterator():
        requirements = job.requirements or []
        changed = False
        for requirement in requirements:
            if (isinstance(requirement, dict) and requirement.get("type", "skill") == "skill"
                    and requirement.get("level") in CEFR_LEVELS):
                requirement.pop("level", None)
                changed = True
        if changed:
            internship.objects.using(schema_editor.connection.alias).filter(pk=job.pk).update(requirements=requirements)


class Migration(migrations.Migration):
    dependencies = [("internq", "0011_default_legacy_skill_levels")]

    operations = [migrations.RunPython(remove_language_levels_from_skills, migrations.RunPython.noop)]
