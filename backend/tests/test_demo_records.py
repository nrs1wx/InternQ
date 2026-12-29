from io import StringIO

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError

from internq.demo_records import record_demo_creations
from internq.models import Comment, DemoRecord, Person, Post


@pytest.mark.django_db
def test_clear_demo_preserves_unrelated_records():
    real = Person.objects.create(name="Real Person")
    with record_demo_creations():
        demo = Person.objects.create(name="Demo Person")
        Post.objects.create(author=demo, body="Demo post")
    real_post = Post.objects.create(author=real, body="Real post")
    call_command("clear_demo", dry_run=True, stdout=StringIO())
    assert Person.objects.filter(pk=demo.pk).exists()
    call_command("clear_demo", stdout=StringIO())
    assert not Person.objects.filter(pk=demo.pk).exists()
    assert Person.objects.filter(pk=real.pk).exists()
    assert Post.objects.filter(pk=real_post.pk).exists()
    assert not DemoRecord.objects.exists()


@pytest.mark.django_db
def test_clear_demo_stops_if_real_content_would_be_deleted():
    real = Person.objects.create(name="Real Person")
    with record_demo_creations():
        demo = Person.objects.create(name="Demo Person")
        post = Post.objects.create(author=demo, body="Demo post")
    comment = Comment.objects.create(author=real, post=post, body="Real comment")
    with pytest.raises(CommandError, match="Untracked related data"):
        call_command("clear_demo", stdout=StringIO())
    assert Person.objects.filter(pk=demo.pk).exists()
    assert Comment.objects.filter(pk=comment.pk).exists()
    assert DemoRecord.objects.exists()


@pytest.mark.django_db
def test_seed_tracks_created_records(monkeypatch):
    monkeypatch.setenv("SEED_DEMO", "1")
    call_command("seed_demo", stdout=StringIO())
    assert DemoRecord.objects.filter(model_label="internq.person").count() == Person.objects.count()
    assert DemoRecord.objects.filter(model_label="internq.post").count() == Post.objects.count()
    call_command("clear_demo", stdout=StringIO())
    assert not Person.objects.exists()
    assert not Post.objects.exists()


@pytest.mark.django_db
def test_seed_disabled_by_default(monkeypatch):
    monkeypatch.delenv("SEED_DEMO", raising=False)
    call_command("seed_demo", stdout=StringIO())
    assert not Person.objects.exists()
    assert not DemoRecord.objects.exists()
