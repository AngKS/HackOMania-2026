"""Generate threaded comments and upvotes."""

from __future__ import annotations

import random
import uuid
from datetime import timedelta

from ..config import TARGET_COMMENTS, TARGET_UPVOTES

# Hardcoded comment templates by sentiment
_COMMENTS = {
    "credible_agree": [
        "This seems well-sourced and thoroughly reported.",
        "I've seen this reported by multiple outlets. Staking credible.",
        "The data checks out — I verified the statistics mentioned.",
        "Solid journalism. The quotes and citations are verifiable.",
        "This aligns with what experts in the field have been saying.",
        "Clear attribution and balanced perspective. Credible for sure.",
        "I work in this field and can confirm the claims are accurate.",
        "Good reporting. The timeline and facts are consistent.",
        "Multiple independent sources corroborate this story.",
        "The methodology described is sound. Betting credible.",
    ],
    "credible_disagree": [
        "I'm not sure about this one. The headline seems sensationalized.",
        "Something feels off. Going to stake not credible.",
        "The source is usually reliable but this piece lacks detail.",
        "Needs more evidence before I'd call this credible.",
        "I've seen contradicting reports from other sources.",
        "The framing seems biased even if the facts might be correct.",
    ],
    "not_credible_agree": [
        "Classic misinformation. No credible sources cited.",
        "This is obviously fake. Zero peer-reviewed evidence.",
        "Red flags everywhere — anonymous sources, no data, sensational claims.",
        "This has been debunked multiple times by fact-checkers.",
        "The 'experts' cited don't have verifiable credentials.",
        "Textbook conspiracy theory. Staking not credible immediately.",
        "No legitimate news outlet has picked this up for a reason.",
        "The logical fallacies in this article are numerous.",
        "This is dangerous misinformation that could harm people.",
        "Another day, another baseless claim from this source.",
    ],
    "not_credible_disagree": [
        "Wait, what if there's some truth to this? Playing devil's advocate.",
        "I know it sounds crazy but I've heard similar things elsewhere.",
        "Everyone dismisses things they don't understand. Going credible.",
        "The mainstream media wouldn't cover this even if it were true.",
        "I'm staking credible because the establishment always denies everything.",
    ],
    "reply_agree": [
        "Exactly my thoughts. Well said.",
        "This is the kind of analysis we need more of here.",
        "Agree 100%. The evidence speaks for itself.",
        "You make a great point. I hadn't considered that angle.",
        "Spot on. This is why I love this platform.",
        "Couldn't have said it better myself.",
    ],
    "reply_disagree": [
        "I see your point but I think you're missing some context.",
        "Interesting take, but I disagree. Here's why...",
        "That's a stretch. The article doesn't actually claim that.",
        "I think you're being too hasty in your judgment here.",
        "Respectfully disagree. We should wait for more information.",
        "Your analysis ignores several key factors.",
    ],
    "neutral": [
        "Interesting article. I need more time to think about this one.",
        "Can someone with expertise in this area weigh in?",
        "I'm going to sit this one out and just watch the odds.",
        "The comments here are more informative than the article itself.",
        "Still researching. Will update my stake later.",
        "What do the fact-checkers say about this?",
    ],
}


def generate_comments(
    rounds: list[dict],
    articles: list[dict],
    sources: list[dict],
    users: list[dict],
) -> tuple[list[dict], list[dict]]:
    """Generate comments and upvotes.

    Returns (comments, comment_upvotes).
    """
    rng = random.Random(42)
    source_map = {s["source_id"]: s for s in sources}
    article_map = {a["article_id"]: a for a in articles}

    all_comments: list[dict] = []
    all_upvotes: list[dict] = []
    user_ids = [u["user_id"] for u in users]

    comments_per_round = max(1, TARGET_COMMENTS // max(len(rounds), 1))

    for round_data in rounds:
        article = article_map.get(round_data["article_id"])
        if not article:
            continue
        source = source_map.get(article["source_id"])
        if not source:
            continue

        is_credible = source["is_credible"] == 1
        settled_at = round_data["settled_at"]

        # Generate top-level comments
        n_top = rng.randint(
            max(1, comments_per_round // 2),
            comments_per_round + 2,
        )
        round_comments: list[dict] = []

        for j in range(n_top):
            # Pick comment category
            if is_credible:
                if rng.random() < 0.6:
                    pool = _COMMENTS["credible_agree"]
                elif rng.random() < 0.7:
                    pool = _COMMENTS["neutral"]
                else:
                    pool = _COMMENTS["credible_disagree"]
            else:
                if rng.random() < 0.6:
                    pool = _COMMENTS["not_credible_agree"]
                elif rng.random() < 0.7:
                    pool = _COMMENTS["neutral"]
                else:
                    pool = _COMMENTS["not_credible_disagree"]

            comment_ts = settled_at + timedelta(minutes=rng.randint(10, 120))
            comment = {
                "comment_id": uuid.uuid4(),
                "article_id": article["article_id"],
                "user_id": rng.choice(user_ids),
                "parent_comment_id": None,
                "content": rng.choice(pool),
                "upvotes": 0,
                "created_at": comment_ts,
                "updated_at": comment_ts,
            }
            round_comments.append(comment)
            all_comments.append(comment)

        # Add replies (1-2 depth)
        for parent in list(round_comments):
            if rng.random() < 0.5:
                continue
            n_replies = rng.randint(1, 3)
            for _ in range(n_replies):
                if rng.random() < 0.6:
                    pool = _COMMENTS["reply_agree"]
                else:
                    pool = _COMMENTS["reply_disagree"]

                reply_ts = parent["created_at"] + timedelta(
                    minutes=rng.randint(5, 60)
                )
                reply = {
                    "comment_id": uuid.uuid4(),
                    "article_id": article["article_id"],
                    "user_id": rng.choice(user_ids),
                    "parent_comment_id": parent["comment_id"],
                    "content": rng.choice(pool),
                    "upvotes": 0,
                    "created_at": reply_ts,
                    "updated_at": reply_ts,
                }
                all_comments.append(reply)

                # Occasional nested reply
                if rng.random() < 0.25:
                    nested_ts = reply_ts + timedelta(minutes=rng.randint(5, 30))
                    nested = {
                        "comment_id": uuid.uuid4(),
                        "article_id": article["article_id"],
                        "user_id": rng.choice(user_ids),
                        "parent_comment_id": reply["comment_id"],
                        "content": rng.choice(
                            _COMMENTS["reply_agree"] + _COMMENTS["neutral"]
                        ),
                        "upvotes": 0,
                        "created_at": nested_ts,
                        "updated_at": nested_ts,
                    }
                    all_comments.append(nested)

    # Trim to target
    if len(all_comments) > TARGET_COMMENTS:
        all_comments = all_comments[:TARGET_COMMENTS]

    # Generate upvotes
    for _ in range(TARGET_UPVOTES):
        comment = rng.choice(all_comments)
        voter = rng.choice(user_ids)
        upvote_ts = comment["created_at"] + timedelta(minutes=rng.randint(1, 120))
        all_upvotes.append({
            "comment_id": comment["comment_id"],
            "user_id": voter,
            "created_at": upvote_ts,
        })
        comment["upvotes"] += 1

    return all_comments, all_upvotes
