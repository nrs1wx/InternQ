from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('internq', '0004_grouppost'),
    ]

    operations = [
        migrations.AddField(
            model_name='application',
            name='viewed_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
