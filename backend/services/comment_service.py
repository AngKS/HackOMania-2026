from __future__ import annotations

import uuid
from datetime import datetime, timezone
from uuid import UUID

from clickhouse_connect.driver import Client


def get_comments(client: Client, article_id: UUID) -> list[dict]:
    """Fetch all comments for an article, ordered chronologically.

    JOINs against ``users FINAL`` to resolve ``username`` from ``user_id``.
    ``comments`` is a ``ReplacingMergeTree(updated_at)`` — ``FINAL`` is
    required for deduplication.
    """
    result = client.query(
        "SELECT "
        "  c.comment_id, c.article_id, c.user_id, u.username, "
        "  c.parent_comment_id, c.content, c.upvotes, c.created_at "
        "FROM comments FINAL AS c "
        "LEFT JOIN users FINAL AS u ON c.user_id = u.user_id "
        "WHERE c.article_id = {article_id:UUID} "
        "ORDER BY c.created_at ASC",
        parameters={"article_id": str(article_id)},
    )

    comments: list[dict] = []
    for row in result.result_rows:
        (
            comment_id,
            art_id,
            usr_id,
            username,
            parent_id,
            content,
            upvotes,
            created_at,
        ) = row

        comments.append(
            {
                "comment_id": str(comment_id)
                if isinstance(comment_id, uuid.UUID)
                else comment_id,
                "article_id": str(art_id) if isinstance(art_id, uuid.UUID) else art_id,
                "user_id": str(usr_id) if isinstance(usr_id, uuid.UUID) else usr_id,
                "username": username or "",
                "parent_comment_id": str(parent_id)
                if isinstance(parent_id, uuid.UUID)
                else parent_id,
                "content": content,
                "upvotes": upvotes,
                "created_at": created_at.isoformat()
                if isinstance(created_at, datetime)
                else str(created_at),
            }
        )

    return comments


def upvote_comment(
    client: Client, article_id: UUID, comment_id: UUID, user_id: UUID
) -> dict:
    """Record an upvote on a comment. Increments the comment's upvote count."""
    now = datetime.now(timezone.utc)

    # Insert upvote record
    client.insert(
        "comment_upvotes",
        [[comment_id, user_id, now]],
        column_names=["comment_id", "user_id", "created_at"],
    )

    # Fetch current comment to get upvote count and other fields
    result = client.query(
        "SELECT * FROM comments FINAL WHERE comment_id = {cid:UUID}",
        parameters={"cid": str(comment_id)},
    )
    if not result.result_rows:
        return {"comment_id": str(comment_id), "upvotes": 1}

    columns = result.column_names
    comment = dict(zip(columns, result.result_rows[0]))
    new_upvotes = int(comment["upvotes"]) + 1

    # Update comment with incremented upvotes (ReplacingMergeTree pattern)
    client.insert(
        "comments",
        [[
            comment["comment_id"],
            comment["article_id"],
            comment["user_id"],
            comment["parent_comment_id"],
            comment["content"],
            new_upvotes,
            comment["created_at"],
            now,
        ]],
        column_names=[
            "comment_id", "article_id", "user_id", "parent_comment_id",
            "content", "upvotes", "created_at", "updated_at",
        ],
    )

    return {"comment_id": str(comment_id), "upvotes": new_upvotes}


def add_comment(
    client: Client,
    article_id: UUID,
    user_id: UUID,
    content: str,
    parent_comment_id: UUID | None = None,
) -> dict:
    """Insert a new comment into ClickHouse and return it as a JSON-safe dict.

    Every value in the returned dict is JSON-serializable (no raw
    ``uuid.UUID`` or ``datetime`` objects).

    ``username`` is resolved via a query against ``users FINAL`` so the
    response always reflects the current display name.
    """
    # Validate parent comment exists and belongs to the same article
    if parent_comment_id is not None:
        parent_result = client.query(
            "SELECT article_id FROM comments FINAL "
            "WHERE comment_id = {cid:UUID}",
            parameters={"cid": str(parent_comment_id)},
        )
        if not parent_result.result_rows:
            raise ValueError("Parent comment not found")
        parent_article = parent_result.result_rows[0][0]
        if str(parent_article) != str(article_id):
            raise ValueError("Parent comment belongs to a different article")

    comment_id = uuid.uuid4()
    now = datetime.now(timezone.utc)

    client.insert(
        "comments",
        [[comment_id, article_id, user_id, parent_comment_id, content, 0, now, now]],
        column_names=[
            "comment_id",
            "article_id",
            "user_id",
            "parent_comment_id",
            "content",
            "upvotes",
            "created_at",
            "updated_at",
        ],
    )

    # Resolve username from users table
    user_result = client.query(
        "SELECT username FROM users FINAL WHERE user_id = {user_id:UUID}",
        parameters={"user_id": str(user_id)},
    )
    username = user_result.result_rows[0][0] if user_result.result_rows else ""

    return {
        "comment_id": str(comment_id),
        "article_id": str(article_id),
        "user_id": str(user_id),
        "username": username,
        "parent_comment_id": str(parent_comment_id) if parent_comment_id else None,
        "content": content,
        "upvotes": 0,
        "created_at": now.isoformat(),
    }
