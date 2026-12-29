import pytest
from django.core.exceptions import ImproperlyConfigured

from config.settings import postgres_database_from_url


def test_postgres_database_url_supports_neon_ssl_and_escaped_credentials():
    config = postgres_database_from_url(
        "postgresql://demo:p%40ss@ep-example.neon.tech:5432/internq?channel_binding=require"
    )

    assert config["ENGINE"] == "django.db.backends.postgresql"
    assert config["NAME"] == "internq"
    assert config["USER"] == "demo"
    assert config["PASSWORD"] == "p@ss"
    assert config["HOST"] == "ep-example.neon.tech"
    assert config["OPTIONS"] == {"channel_binding": "require", "sslmode": "require"}


def test_postgres_database_url_rejects_other_schemes():
    with pytest.raises(ImproperlyConfigured, match="PostgreSQL"):
        postgres_database_from_url("sqlite:///db.sqlite3")
