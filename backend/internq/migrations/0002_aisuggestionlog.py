import uuid

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('internq', '0001_initial'),
    ]

    operations = [
        migrations.CreateModel(
            name='AiSuggestionLog',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('feature', models.CharField(max_length=40)),
                ('provider', models.CharField(max_length=30)),
                ('outcome', models.CharField(max_length=20)),
                ('person', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to='internq.person')),
            ],
            options={
                'abstract': False,
            },
        ),
    ]
