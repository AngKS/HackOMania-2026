from crewai import Agent, Crew, Process, Task
from urllib.parse import urlparse

from scraper.agents.tools import (
    DomainStructureTool,
    NetworkInterceptTool,
    NewspaperArticleTool,
    PlaywrightScrapeTool,
)


def build_extraction_crew(
    text: str,
    raw_links: list[str],
    llm_route: str,
    llms: dict,
    source_url: str = "",
    structure_context: str = "",
    domain_cache_dir: str = "data/domain_structures",
) -> Crew:
    """Build a CrewAI crew for article extraction and citation detection."""
    active_llm = llms["tier_3"] if llm_route == "tier_3_glm" else llms["tier_2"]
    crew_name = "article-extraction"
    if source_url:
        domain = urlparse(source_url).netloc.strip()
        if domain:
            crew_name = f"article-extraction:{domain}"

    newspaper_tool = NewspaperArticleTool()
    playwright_tool = PlaywrightScrapeTool()
    domain_tool = DomainStructureTool(cache_dir=domain_cache_dir)
    network_tool = NetworkInterceptTool()

    extractor = Agent(
        role="Semantic Extractor",
        goal=(
            "Extract the full, complete article text — every paragraph, quote, and detail. "
            "Do NOT summarize or truncate. Keep the text in its original language."
        ),
        backstory="Expert multilingual data analyst focusing on Southeast Asian content.",
        verbose=True,
        allow_delegation=False,
        llm=active_llm,
        tools=[newspaper_tool, domain_tool, network_tool],
        max_iter=10,
        max_retry_limit=2,
        max_execution_time=120,
    )

    detective = Agent(
        role="Citation Detective",
        goal="Identify which of the provided URLs act as factual citations for the article.",
        backstory="Investigative journalist skilled at matching claims in text to external source links.",
        verbose=True,
        allow_delegation=False,
        llm=active_llm,
        tools=[newspaper_tool, playwright_tool, domain_tool],
        max_iter=10,
        max_retry_limit=2,
        max_execution_time=120,
    )

    trimmed_links = raw_links[:30]

    # Prepend domain structure context if available
    structure_prefix = f"{structure_context}\n\n" if structure_context else ""

    task_extract = Task(
        description=(
            f"{structure_prefix}"
            f"Analyze the following text:\n\n{text}\n\n"
            "Extract the 'headline' and the COMPLETE 'content' — the full article text, "
            "every paragraph, all details. Do NOT summarize, shorten, or omit any part. "
            "Keep the text in its original language — do NOT translate. "
            "If the provided text seems truncated or incomplete, use the playwright_scraper "
            f"or network_intercept tools to fetch the full article from: {source_url}"
        ),
        expected_output="A JSON object with keys: 'headline', 'content' (full article text), 'language_detected'.",
        agent=extractor,
    )

    task_cite = Task(
        description=(
            f"{structure_prefix}"
            "Based on the extracted content, review this list of links:\n\n"
            f"{trimmed_links}\n\n"
            "Return ONLY the links that are explicitly cited as sources for claims in the text."
        ),
        expected_output="A JSON formatted list of strings containing the cited URLs.",
        agent=detective,
    )

    return Crew(
        name=crew_name,
        agents=[extractor, detective],
        tasks=[task_extract, task_cite],
        process=Process.sequential,
        tracing=True,
    )
