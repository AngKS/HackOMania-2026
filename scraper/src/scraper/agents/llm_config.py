from crewai import LLM
from langchain_openai import ChatOpenAI

from scraper.config import ScraperSettings


def get_llms(settings: ScraperSettings) -> dict:
    """Create LLM instances.

    All tiers use the same SeaLion 32B model. Two wrappers are needed:
    - ChatOpenAI for direct .invoke() calls (scout, domain analysis)
    - crewai.LLM for CrewAI agent execution
    """
    # For direct .invoke() calls (language detection, domain structure analysis)
    chat_llm = ChatOpenAI(
        base_url=settings.lm_studio_base_url,
        api_key="lm-studio",
        model="qwen-sea-lion-v4-32b-it",
    )

    # For CrewAI agents — tool_choice="none" so CrewAI handles tool
    # invocation via text parsing, not native function calling.
    crew_llm = LLM(
        model="openai/qwen-sea-lion-v4-32b-it",
        base_url=settings.lm_studio_base_url,
        api_key="lm-studio",
        tool_choice="none",
    )

    return {
        "tier_1": chat_llm,
        "tier_2": crew_llm,
        "tier_3": crew_llm,
    }
