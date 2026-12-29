import uuid

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('internq', '0005_application_viewed_at'),
    ]

    operations = [
        migrations.AddField(
            model_name='company',
            name='premium',
            field=models.BooleanField(default=False),
        ),
        migrations.CreateModel(
            name='PremiumRequest',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('status', models.CharField(default='Pending', max_length=20)),
                ('company', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to='internq.company')),
            ],
            options={
                'abstract': False,
            },
        ),
    ]
