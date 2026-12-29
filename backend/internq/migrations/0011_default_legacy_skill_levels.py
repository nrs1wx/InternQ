from django.db import migrations


def use_basic_for_legacy_defaults(apps, schema_editor):
    person_skill = apps.get_model("internq", "PersonSkill")
    person_skill.objects.using(schema_editor.connection.alias).filter(level="Intermediate").update(level="Basic")


class Migration(migrations.Migration):
    dependencies = [("internq", "0010_alter_personskill_level")]

    operations = [migrations.RunPython(use_basic_for_legacy_defaults, migrations.RunPython.noop)]
