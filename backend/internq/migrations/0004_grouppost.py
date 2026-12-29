import uuid

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('internq', '0003_communityevent_communitygroup_companyreview_and_more'),
    ]

    operations = [
        migrations.CreateModel(
            name='GroupPost',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('body', models.TextField()),
                ('author', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to='internq.person')),
                ('group', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to='internq.communitygroup')),
            ],
            options={
                'abstract': False,
            },
        ),
    ]
