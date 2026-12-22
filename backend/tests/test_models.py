def test_models_import_and_metadata_tables() -> None:
    from app.db.base import Base
    from app.db import models  # noqa: F401

    tables = sorted(Base.metadata.tables.keys())
    assert tables == [
        "auth_events",
        "confusion_rows",
        "feature_flags",
        "features",
        "locales",
        "payments",
        "plan_features",
        "plans",
        "subscriptions",
        "user_sessions",
        "users",
    ]