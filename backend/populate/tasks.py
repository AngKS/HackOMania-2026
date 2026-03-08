"""CrewAI task definitions with structured output."""

from __future__ import annotations

import json
from typing import Any

try:
    from crewai import Task
    from pydantic import BaseModel, Field

    class GeneratedArticle(BaseModel):
        headline: str
        body: str
        tags: list[str] = Field(default_factory=list)
        is_credible: bool = True

    class ArticleBatch(BaseModel):
        articles: list[GeneratedArticle]

    class GeneratedPersona(BaseModel):
        username: str
        email: str
        behavior_type: str = "balanced"

    class PersonaBatch(BaseModel):
        personas: list[GeneratedPersona]

    class GeneratedComment(BaseModel):
        content: str
        is_reply: bool = False

    class CommentBatch(BaseModel):
        comments: list[GeneratedComment]

    def make_article_task(agent, source_names: list[str], count: int = 50) -> Task:
        credible_sources = source_names[:12]
        fake_sources = source_names[12:]
        return Task(
            description=(
                f"Generate {count} realistic news articles for a credibility education platform. "
                f"About 60% should be credible articles (from sources like {', '.join(credible_sources[:4])}) "
                f"and 40% should be convincing misinformation (from sources like {', '.join(fake_sources[:3])}). "
                f"Each article needs: headline, body (200-500 words), tags (list of topic keywords), "
                f"and is_credible (true/false). Cover topics like politics, technology, health, environment, "
                f"science, economy, and Singapore/ASEAN regional news. "
                f"Make credible articles factual with proper attribution. "
                f"Make fake articles use common misinformation patterns: anonymous sources, "
                f"sensational claims, conspiracy theories, miracle cures, etc."
            ),
            expected_output="JSON array of article objects with headline, body, tags, is_credible fields",
            agent=agent,
            output_json=ArticleBatch,
        )

    def make_user_task(agent, count: int = 30) -> Task:
        return Task(
            description=(
                f"Generate {count} diverse user personas for a news credibility prediction market. "
                f"Each needs: username (creative, 3-20 chars), email, and behavior_type "
                f"(one of: skeptic, believer, balanced, contrarian, whale, casual). "
                f"Mix of personality types: ~5 skeptics, ~5 believers, ~7 balanced, "
                f"~4 contrarians, ~5 whales, ~4 casuals."
            ),
            expected_output="JSON array of user persona objects",
            agent=agent,
            output_json=PersonaBatch,
        )

    def make_comment_task(agent, headlines: list[str]) -> Task:
        sample_headlines = headlines[:10]
        return Task(
            description=(
                f"Generate ~300 realistic discussion comments for news articles on a credibility platform. "
                f"Sample article headlines: {json.dumps(sample_headlines)}. "
                f"Comments should include: agreement/disagreement with credibility assessments, "
                f"fact-checking observations, skeptical analysis, and casual reactions. "
                f"About 40% should be replies (is_reply=true). "
                f"Vary comment length from brief (1 sentence) to detailed (3-4 sentences)."
            ),
            expected_output="JSON array of comment objects with content and is_reply fields",
            agent=agent,
            output_json=CommentBatch,
        )

    TASKS_AVAILABLE = True

except ImportError:
    TASKS_AVAILABLE = False
