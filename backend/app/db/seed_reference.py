"""Idempotent reference data for locales, features, plans. Used by Alembic seed revision."""

from sqlalchemy import text
from sqlalchemy.engine import Connection


def seed_reference_data(connection: Connection) -> None:
    connection.execute(
        text(
            """
            INSERT INTO locales (code, name, active, deleted)
            VALUES ('te', 'Telugu', true, false)
            ON CONFLICT (code) DO NOTHING
            """
        )
    )

    features = [
        ("ALL_CHAPTERS", "All chapters (1–18)", "Unlock chapters beyond free tier", 10),
        ("UVACHA", "Uvacha practice", "Speaker-filtered practice", 20),
        ("NUMBERING", "Ask by number", "Verse reference without text on Ask", 30),
        ("CONFUSION", "Hard ślokas", "Private confusion list practice", 40),
    ]
    for fid, name, desc, sort_order in features:
        connection.execute(
            text(
                """
                INSERT INTO features (id, name, description, sort_order, active, deleted)
                VALUES (:id, :name, :desc, :sort_order, true, false)
                ON CONFLICT (id) DO NOTHING
                """
            ),
            {"id": fid, "name": name, "desc": desc, "sort_order": sort_order},
        )

    plans = [
        ("FREE", "Free", 0, 5, 0, 0),
        ("CHAPTERS", "Chapters", 20, 18, 15, 10),
        ("PRO", "Pro", 50, 18, 15, 20),
        ("CONFUSION", "Confusion", 80, 18, 0, 30),
    ]
    for pid, name, price, max_ch, teaser, sort_order in plans:
        connection.execute(
            text(
                """
                INSERT INTO plans (
                    id, name, price_inr_month, max_chapter, confusion_teaser_pct,
                    active, sort_order, deleted
                )
                VALUES (
                    :id, :name, :price, :max_ch, :teaser, true, :sort_order, false
                )
                ON CONFLICT (id) DO NOTHING
                """
            ),
            {
                "id": pid,
                "name": name,
                "price": price,
                "max_ch": max_ch,
                "teaser": teaser,
                "sort_order": sort_order,
            },
        )

    plan_features = [
        ("CHAPTERS", "ALL_CHAPTERS"),
        ("PRO", "ALL_CHAPTERS"),
        ("PRO", "UVACHA"),
        ("PRO", "NUMBERING"),
        ("CONFUSION", "ALL_CHAPTERS"),
        ("CONFUSION", "UVACHA"),
        ("CONFUSION", "NUMBERING"),
        ("CONFUSION", "CONFUSION"),
    ]
    for plan_id, feature_id in plan_features:
        connection.execute(
            text(
                """
                INSERT INTO plan_features (plan_id, feature_id, deleted)
                VALUES (:plan_id, :feature_id, false)
                ON CONFLICT (plan_id, feature_id) DO NOTHING
                """
            ),
            {"plan_id": plan_id, "feature_id": feature_id},
        )