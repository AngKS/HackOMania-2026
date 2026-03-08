"""CrewAI crew assembly and execution."""

from __future__ import annotations

from typing import Any

from .agents import CREWAI_AVAILABLE


def run_crew(source_names: list[str], article_headlines: list[str] | None = None) -> dict[str, Any]:
    """Run CrewAI to generate content.

    Returns dict with keys: articles, personas, comments (each a list of dicts).
    """
    if not CREWAI_AVAILABLE:
        raise ImportError(
            "crewai is not installed. Run `uv add crewai` or use --skip-ai flag."
        )

    from crewai import Crew, Process

    from .agents import make_article_agent, make_discussion_agent, make_user_agent
    from .tasks import make_article_task, make_comment_task, make_user_task

    # Create agents
    article_agent = make_article_agent()
    user_agent = make_user_agent()
    discussion_agent = make_discussion_agent()

    # Create tasks
    article_task = make_article_task(article_agent, source_names)
    user_task = make_user_task(user_agent)

    # Run article + user tasks first
    crew1 = Crew(
        agents=[article_agent, user_agent],
        tasks=[article_task, user_task],
        process=Process.sequential,
        verbose=False,
    )

    print("Running CrewAI: generating articles and user personas...")
    result1 = crew1.kickoff()

    # Parse results
    articles = _parse_result(article_task, "articles")
    personas = _parse_result(user_task, "personas")

    # Now generate comments with article headlines
    headlines = article_headlines or [a.get("headline", "") for a in articles]
    if not headlines:
        headlines = ["Sample article headline"]

    comment_task = make_comment_task(discussion_agent, headlines)
    crew2 = Crew(
        agents=[discussion_agent],
        tasks=[comment_task],
        process=Process.sequential,
        verbose=False,
    )

    print("Running CrewAI: generating discussion comments...")
    crew2.kickoff()
    comments = _parse_result(comment_task, "comments")

    return {
        "articles": articles,
        "personas": personas,
        "comments": comments,
    }


def _parse_result(task, key: str) -> list[dict]:
    """Extract list of dicts from a CrewAI task result."""
    try:
        output = task.output
        if hasattr(output, "json_dict") and output.json_dict:
            data = output.json_dict
            if isinstance(data, dict) and key in data:
                return data[key]
            if isinstance(data, list):
                return data
        if hasattr(output, "raw"):
            import json
            parsed = json.loads(output.raw)
            if isinstance(parsed, dict) and key in parsed:
                return parsed[key]
            if isinstance(parsed, list):
                return parsed
    except Exception as e:
        print(f"  Warning: could not parse CrewAI output for {key}: {e}")
    return []
