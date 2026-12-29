import pytest


@pytest.fixture(autouse=True)
def local_ai_in_tests(monkeypatch):
    monkeypatch.setenv("AI_PROVIDER", "rules")
