"""Constants and behavior profiles for data population."""

from dataclasses import dataclass
from datetime import datetime, timezone

BASE_DATE = datetime(2026, 2, 6, tzinfo=timezone.utc)
END_DATE = datetime(2026, 3, 7, 23, 59, 59, tzinfo=timezone.utc)

DEFAULT_CREDITS = 100

NUM_SOURCES = 20
NUM_ARTICLES = 50
NUM_USERS = 30
NUM_ROUNDS = 40
TARGET_COMMENTS = 300
TARGET_UPVOTES = 200

ROUND_DURATION_HOURS = 3
ROUND_SPACING_HOURS = 18


@dataclass
class BehaviorProfile:
    name: str
    correct_vote_pct: float  # probability of voting with the "correct" side
    stake_min: int
    stake_max: int
    participation_rate: float  # probability of participating in any given round


PROFILES = {
    "skeptic": BehaviorProfile(
        name="skeptic",
        correct_vote_pct=0.30,  # votes not_credible ~70% → correct 30% on credible sources
        stake_min=5,
        stake_max=30,
        participation_rate=0.6,
    ),
    "believer": BehaviorProfile(
        name="believer",
        correct_vote_pct=0.30,  # votes credible ~70% → wrong on fake sources
        stake_min=5,
        stake_max=30,
        participation_rate=0.6,
    ),
    "balanced": BehaviorProfile(
        name="balanced",
        correct_vote_pct=0.70,
        stake_min=10,
        stake_max=50,
        participation_rate=0.7,
    ),
    "contrarian": BehaviorProfile(
        name="contrarian",
        correct_vote_pct=0.40,
        stake_min=10,
        stake_max=40,
        participation_rate=0.5,
    ),
    "whale": BehaviorProfile(
        name="whale",
        correct_vote_pct=0.55,
        stake_min=50,
        stake_max=200,
        participation_rate=0.8,
    ),
    "casual": BehaviorProfile(
        name="casual",
        correct_vote_pct=0.50,
        stake_min=1,
        stake_max=10,
        participation_rate=0.3,
    ),
}
