"""Generate 30 user profiles with behavior types."""

import uuid
from datetime import timedelta

from ..config import BASE_DATE, DEFAULT_CREDITS, PROFILES
from ..ledger import UserLedger

# Predefined user personas (used in --skip-ai mode and as defaults)
USER_PERSONAS = [
    # Early adopters (Feb 6-12) — 15 users
    ("factchecker_anna", "anna@example.com", "balanced"),
    ("media_skeptic", "skeptic1@example.com", "skeptic"),
    ("newsreader_bob", "bob@example.com", "believer"),
    ("truth_seeker_99", "ts99@example.com", "balanced"),
    ("deep_diver_dan", "dan@example.com", "whale"),
    ("casual_reader_em", "emily@example.com", "casual"),
    ("contrarian_carl", "carl@example.com", "contrarian"),
    ("info_warrior", "infowar@example.com", "skeptic"),
    ("neutral_nancy", "nancy@example.com", "balanced"),
    ("big_stakes_benny", "benny@example.com", "whale"),
    ("lurker_luna", "luna@example.com", "casual"),
    ("debate_queen", "dqueen@example.com", "contrarian"),
    ("data_driven_dave", "dave@example.com", "balanced"),
    ("headline_hunter", "hhunter@example.com", "believer"),
    ("source_sleuth", "sleuth@example.com", "skeptic"),
    # Later joiners (Feb 13-28) — 15 users
    ("newbie_nick", "nick@example.com", "casual"),
    ("veteran_vera", "vera@example.com", "whale"),
    ("optimist_ollie", "ollie@example.com", "believer"),
    ("pessimist_pete", "pete@example.com", "skeptic"),
    ("balanced_brenda", "brenda@example.com", "balanced"),
    ("high_roller_hank", "hank@example.com", "whale"),
    ("fence_sitter_fay", "fay@example.com", "contrarian"),
    ("quick_scan_quinn", "quinn@example.com", "casual"),
    ("analyst_amy", "amy@example.com", "balanced"),
    ("gut_feeling_gus", "gus@example.com", "believer"),
    ("always_doubting", "doubter@example.com", "skeptic"),
    ("trend_follower", "trend@example.com", "contrarian"),
    ("silent_sam", "sam@example.com", "casual"),
    ("power_player_pat", "pat@example.com", "whale"),
    ("curious_cathy", "cathy@example.com", "balanced"),
]


def generate_users(
    ai_personas: list[dict] | None = None,
) -> tuple[list[dict], dict[uuid.UUID, UserLedger]]:
    """Return (user_dicts, {user_id: UserLedger})."""
    personas = ai_personas or [
        {"username": u, "email": e, "behavior_type": b}
        for u, e, b in USER_PERSONAS
    ]

    users = []
    ledgers: dict[uuid.UUID, UserLedger] = {}

    early_count = 15
    for i, p in enumerate(personas):
        user_id = uuid.uuid5(uuid.NAMESPACE_URL, p["email"])
        behavior = p.get("behavior_type", "balanced")

        if i < early_count:
            # Early adopters: Feb 6-12
            created_at = BASE_DATE + timedelta(hours=i * 10)
        else:
            # Later joiners: Feb 13-28
            created_at = BASE_DATE + timedelta(days=7, hours=(i - early_count) * 24)

        users.append({
            "user_id": user_id,
            "google_sub": f"fake-sub-{user_id.hex[:12]}",
            "username": p["username"],
            "email": p["email"],
            "picture_url": None,
            "credits": DEFAULT_CREDITS,
            "created_at": created_at,
            "updated_at": created_at,
            "_behavior_type": behavior,  # internal, not inserted
        })

        ledger = UserLedger(user_id)
        ledger.signup(DEFAULT_CREDITS, created_at)
        ledgers[user_id] = ledger

    return users, ledgers
