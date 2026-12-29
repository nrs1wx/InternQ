from collections import defaultdict

from django.apps import apps
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models.deletion import Collector, ProtectedError, RestrictedError

from internq.models import DemoRecord


class Command(BaseCommand):
    help = "Remove records tracked by seed_demo. Refuses if deletion would affect untracked data."

    def add_arguments(self, parser):
        parser.add_argument("--dry-run", action="store_true", help="Preview without deleting records.")

    @transaction.atomic
    def handle(self, *args, **options):
        tracked = set(DemoRecord.objects.values_list("model_label", "object_id"))
        if not tracked:
            self.stdout.write("No tracked demo records. Existing untracked data was left unchanged.")
            return
        by_model = defaultdict(list)
        for label, object_id in tracked:
            by_model[label].append(object_id)
        collector = Collector(using="default")
        try:
            for label, ids in by_model.items():
                model = apps.get_model(label)
                if model._meta.app_label != "internq" or model is DemoRecord:
                    raise CommandError("Unexpected demo record type. Nothing was deleted.")
                collector.collect(model.objects.filter(pk__in=ids))
        except (ProtectedError, RestrictedError, LookupError) as error:
            raise CommandError("Related records prevent deletion. Nothing was deleted.") from error

        def is_tracked(obj):
            return (obj._meta.label_lower, obj.pk) in tracked

        # Check cascades and field updates as well as the explicitly tracked rows.
        for objects in collector.data.values():
            if any(not is_tracked(obj) for obj in objects):
                raise CommandError("Untracked related data exists. Nothing was deleted.")
        for queryset in collector.fast_deletes:
            if any(not is_tracked(obj) for obj in queryset):
                raise CommandError("Untracked related data exists. Nothing was deleted.")
        for groups in collector.field_updates.values():
            for objects in groups:
                if any(not is_tracked(obj) for obj in objects):
                    raise CommandError("Untracked related data would change. Nothing was deleted.")

        if options["dry_run"]:
            self.stdout.write(f"Would remove {len(tracked)} tracked demo records.")
            return
        count, _ = collector.delete()
        DemoRecord.objects.all().delete()
        self.stdout.write(self.style.SUCCESS(f"Removed {count} tracked demo records."))
