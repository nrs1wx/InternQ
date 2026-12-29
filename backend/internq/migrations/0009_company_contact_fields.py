from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [("internq", "0008_person_user")]

    operations = [
        migrations.AddField(model_name="company", name="logo", field=models.URLField(blank=True)),
        migrations.AddField(model_name="company", name="contact_email", field=models.EmailField(blank=True, max_length=254)),
        migrations.AddField(model_name="company", name="contact_phone", field=models.CharField(blank=True, max_length=40)),
    ]
