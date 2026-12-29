from contextlib import contextmanager

from django.db.models.signals import post_save

from .models import DemoRecord


@contextmanager
def record_demo_creations():
    def record(sender, instance, created, **kwargs):
        if created and sender._meta.app_label == "internq" and sender is not DemoRecord:
            DemoRecord.objects.get_or_create(model_label=sender._meta.label_lower, object_id=instance.pk)

    post_save.connect(record, dispatch_uid="internq_record_demo_creations")
    try:
        yield
    finally:
        post_save.disconnect(dispatch_uid="internq_record_demo_creations")
