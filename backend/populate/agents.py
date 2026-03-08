"""CrewAI agent definitions for content generation."""

from __future__ import annotations

try:
    from crewai import Agent

    def make_article_agent() -> Agent:
        return Agent(
            role="News Article Generator",
            goal="Generate realistic news articles — both credible journalism and misinformation — for a news credibility education platform",
            backstory=(
                "You are an expert at writing realistic news articles across a range of topics. "
                "You can produce both high-quality journalism that follows editorial standards "
                "and convincing-looking misinformation that mimics common patterns of fake news. "
                "Your articles are used for educational purposes to help people learn to distinguish "
                "credible from non-credible news."
            ),
            verbose=False,
            llm="gpt-4o-mini",
        )

    def make_user_agent() -> Agent:
        return Agent(
            role="User Persona Generator",
            goal="Create diverse, realistic user personas for a news credibility prediction market platform",
            backstory=(
                "You specialize in creating believable user profiles for social platforms. "
                "You understand the diverse ways people interact with news — from skeptics to believers, "
                "from casual readers to power users. Each persona you create has a distinct personality "
                "and approach to evaluating news credibility."
            ),
            verbose=False,
            llm="gpt-4o-mini",
        )

    def make_discussion_agent() -> Agent:
        return Agent(
            role="Discussion Thread Generator",
            goal="Write realistic threaded comment discussions about news articles on a credibility platform",
            backstory=(
                "You are an expert at simulating online discussions about news articles. "
                "You can generate comments that reflect different perspectives — agreement, skepticism, "
                "analysis, and debate — with realistic threading patterns. Comments range from thoughtful "
                "analysis to quick reactions, mimicking real platform behavior."
            ),
            verbose=False,
            llm="gpt-4o-mini",
        )

    CREWAI_AVAILABLE = True

except ImportError:
    CREWAI_AVAILABLE = False

    def make_article_agent():
        raise ImportError("crewai not installed")

    def make_user_agent():
        raise ImportError("crewai not installed")

    def make_discussion_agent():
        raise ImportError("crewai not installed")
