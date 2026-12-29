from django.core.management.base import BaseCommand

from internq.notifications import deadline_notifications


class Command(BaseCommand):
    def handle(self, *args, **options):
        deadline_notifications()
        self.stdout.write("Reminder check completed.")
