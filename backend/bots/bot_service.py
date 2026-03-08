"""Core bot logic — user management, voting, and commenting."""

from __future__ import annotations

import logging
import random
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from uuid import UUID

from clickhouse_connect.driver import Client

from ..schemas import Article, TxReason
from ..services import comment_service, vote_service
from .profiles import BOT_PROFILES, BotProfile
from .reasoning import generate_reply, reason_about_article
from .tracing import create_bot_trace

logger = logging.getLogger("truthstake.bots.service")

DEFAULT_CREDITS = 100


@dataclass
class BotUser:
    profile: BotProfile
    user_id: UUID
    balance: int


def ensure_bot_users(client: Client) -> list[BotUser]:
    """Create or fetch all bot users. Returns ready-to-play BotUser list."""
    bot_users: list[BotUser] = []

    for profile in BOT_PROFILES:
        user_id = uuid.uuid5(uuid.NAMESPACE_URL, profile.email)

        # Check if user already exists
        result = client.query(
            "SELECT credits FROM users FINAL WHERE user_id = {id:UUID}",
            parameters={"id": str(user_id)},
        )

        if result.result_rows:
            balance = int(result.result_rows[0][0])
            print(f"[BOT INIT] Found existing bot: {profile.name} (balance={balance})")
            bot_users.append(BotUser(profile=profile, user_id=user_id, balance=balance))
            continue

        # Create new bot user
        print(f"[BOT INIT] Creating new bot user: {profile.name} ({profile.email})")
        now = datetime.now(timezone.utc)
        client.insert(
            "users",
            [[user_id, "", profile.name, profile.email, None, DEFAULT_CREDITS, now, now]],
            column_names=[
                "user_id", "google_sub", "username", "email",
                "picture_url", "credits", "created_at", "updated_at",
            ],
        )

        # Signup bonus transaction
        tx_id = uuid.uuid4()
        client.insert(
            "credit_transactions",
            [[tx_id, user_id, DEFAULT_CREDITS, DEFAULT_CREDITS, TxReason.SIGNUP_BONUS.value, None, now]],
            column_names=["tx_id", "user_id", "amount", "balance_after", "reason", "round_id", "created_at"],
        )

        print(f"[BOT INIT] ✅ Created bot: {profile.name} with {DEFAULT_CREDITS} credits")
        logger.info("Created bot user: %s (%s)", profile.name, user_id)
        bot_users.append(BotUser(profile=profile, user_id=user_id, balance=DEFAULT_CREDITS))

    return bot_users


def replenish_credits_if_needed(client: Client, bot: BotUser) -> None:
    """Top up bot credits if balance drops below 20."""
    # Re-read current balance
    result = client.query(
        "SELECT credits FROM users FINAL WHERE user_id = {id:UUID}",
        parameters={"id": str(bot.user_id)},
    )
    if not result.result_rows:
        return

    balance = int(result.result_rows[0][0])
    bot.balance = balance

    if balance >= 20:
        return

    now = datetime.now(timezone.utc)
    new_balance = DEFAULT_CREDITS
    top_up = new_balance - balance

    # Update user credits
    user_result = client.query(
        "SELECT * FROM users FINAL WHERE user_id = {id:UUID}",
        parameters={"id": str(bot.user_id)},
    )
    if not user_result.result_rows:
        return

    cols = user_result.column_names
    user_data = dict(zip(cols, user_result.result_rows[0]))

    client.insert(
        "users",
        [[
            bot.user_id, user_data.get("google_sub", ""), user_data["username"],
            user_data["email"], user_data.get("picture_url"), new_balance,
            user_data["created_at"], now,
        ]],
        column_names=[
            "user_id", "google_sub", "username", "email",
            "picture_url", "credits", "created_at", "updated_at",
        ],
    )

    tx_id = uuid.uuid4()
    client.insert(
        "credit_transactions",
        [[tx_id, bot.user_id, top_up, new_balance, TxReason.ADMIN_CREDIT.value, None, now]],
        column_names=["tx_id", "user_id", "amount", "balance_after", "reason", "round_id", "created_at"],
    )

    bot.balance = new_balance
    logger.info("Replenished %s credits for %s (was %d)", top_up, bot.profile.name, balance)


def execute_bot_vote(
    client: Client,
    bot: BotUser,
    round_id: UUID,
    article: Article,
) -> bool:
    """Execute a single bot vote on a round. Returns True if vote was placed."""
    # Participation roll
    roll = random.random()
    if roll > bot.profile.participation_rate:
        print(f"[BOT SERVICE] 🎲 {bot.profile.name} skipping round (rolled {roll:.2f} > {bot.profile.participation_rate})")
        logger.debug("%s skipping round (participation roll)", bot.profile.name)
        return False

    print(f"[BOT SERVICE] 🎲 {bot.profile.name} participating (rolled {roll:.2f} <= {bot.profile.participation_rate})")

    # Replenish if needed
    replenish_credits_if_needed(client, bot)

    # Create Langfuse trace for this vote (session = round)
    trace = create_bot_trace(
        bot.profile.name,
        round_id,
        action="vote",
        metadata={
            "risk_level": bot.profile.risk_level,
            "stake_range": f"{bot.profile.stake_min}-{bot.profile.stake_max}",
            "article_id": str(article.article_id),
            "headline": article.headline[:100],
        },
    )

    # Fetch existing comments to influence decision
    existing_comments: list[dict] = []
    try:
        existing_comments = comment_service.get_comments(client, article.article_id)
    except Exception:
        logger.debug("Could not fetch comments for %s, proceeding without", article.article_id)

    # LLM reasoning (with community comment influence)
    print(f"[BOT SERVICE] 🧠 {bot.profile.name} calling LLM ({bot.profile.llm_provider}/{bot.profile.model}) for article: {article.headline[:60]}…")
    decision = reason_about_article(
        article.headline, article.article_text, bot.profile,
        existing_comments=existing_comments,
        trace=trace,
    )
    if decision is None:
        print(f"[BOT SERVICE] ⚠️  {bot.profile.name}: LLM returned no decision, skipping")
        logger.warning("%s: LLM returned no decision, skipping", bot.profile.name)
        if trace is not None:
            trace.update(output={"result": "skipped", "reason": "no_decision"})
        return False

    # Calculate stake from confidence
    confidence = decision["confidence"]
    stake = bot.profile.stake_min + int(confidence * (bot.profile.stake_max - bot.profile.stake_min))
    stake = min(stake, bot.balance)
    stake = max(1, stake)

    print(f"[BOT SERVICE] 💰 {bot.profile.name} placing vote: {decision['vote_choice']} with {stake} credits (conf={confidence:.2f})")
    try:
        result = vote_service.place_vote(
            client, bot.user_id, round_id, decision["vote_choice"], stake,
        )
        bot.balance = result["balance_after"]
        print(f"[BOT SERVICE] ✅ {bot.profile.name} voted {decision['vote_choice']} | {stake} credits | balance={result['balance_after']} | {decision['reasoning'][:80]}")
        logger.info(
            "BOT VOTE: %s → %s (%d credits, conf=%.2f) | %s",
            bot.profile.name, decision["vote_choice"], stake,
            confidence, decision["reasoning"][:80],
        )

        if trace is not None:
            trace.update(output={
                "result": "voted",
                "vote_choice": decision["vote_choice"],
                "stake": stake,
                "confidence": confidence,
                "reasoning": decision["reasoning"],
            })
            trace.score(name="stake_amount", value=float(stake))
            trace.score(name="confidence", value=confidence)

    except ValueError as e:
        print(f"[BOT SERVICE] ❌ {bot.profile.name} vote rejected: {e}")
        logger.warning("Bot vote failed for %s: %s", bot.profile.name, e)
        if trace is not None:
            trace.update(output={"result": "failed", "error": str(e)})
        return False

    # Post top-level comment
    comment_text = decision.get("comment", "")
    if comment_text:
        try:
            comment_service.add_comment(client, article.article_id, bot.user_id, comment_text)
            logger.debug("BOT COMMENT: %s posted on article %s", bot.profile.name, article.article_id)
        except Exception:
            logger.debug("Bot comment failed for %s", bot.profile.name, exc_info=True)

    return True


def execute_bot_reply(client: Client, bot: BotUser, article_id: UUID, round_id: UUID | None = None) -> None:
    """Optionally reply to existing comments on an article."""
    try:
        comments = comment_service.get_comments(client, article_id)
    except Exception:
        return

    if not comments:
        return

    # Create a Langfuse trace for the reply session
    trace = None
    if round_id is not None:
        trace = create_bot_trace(
            bot.profile.name,
            round_id,
            action="reply",
            metadata={"article_id": str(article_id)},
        )

    for comment in comments:
        # Skip own comments
        if comment.get("user_id") == str(bot.user_id):
            continue

        # ~50% chance to engage with each comment
        if random.random() > 0.50:
            continue

        content = comment.get("content", "")
        if not content:
            continue

        reply_text = generate_reply(content, bot.profile, trace=trace)
        if reply_text:
            try:
                comment_id = comment.get("comment_id")
                if comment_id:
                    comment_service.add_comment(
                        client, article_id, bot.user_id, reply_text,
                        parent_comment_id=UUID(comment_id),
                    )
                    logger.debug(
                        "BOT REPLY: %s replied to comment %s",
                        bot.profile.name, comment_id,
                    )
            except Exception:
                logger.debug("Bot reply failed for %s", bot.profile.name, exc_info=True)

        # Optionally upvote (~60% chance when engaging)
        if random.random() < 0.60:
            try:
                comment_id = comment.get("comment_id")
                if comment_id:
                    comment_service.upvote_comment(
                        client, article_id, UUID(comment_id), bot.user_id,
                    )
            except Exception:
                pass
