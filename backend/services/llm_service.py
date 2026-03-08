"""LLM-based tag generation for news articles using the OpenAI API."""

import json
import os

from openai import OpenAI

OPENAI_MODEL = os.getenv("OPENAI_TAG_MODEL", "gpt-4o-mini")

client = OpenAI()  # reads OPENAI_API_KEY from env

SYSTEM_PROMPT = (
    "You are a news article tagger. Given the headline and text of a news article, "
    "return a JSON array of 3-8 lowercase keyword tags that describe the article's "
    "topics, themes, and key entities. Return ONLY the JSON array, no other text. "
    'Example: ["singapore", "covid-19", "healthcare", "policy"]'
)


def generate_tags(headline: str, article_text: str) -> list[str]:
    """Send headline + truncated article text to OpenAI and return keyword tags.

    Returns an empty list on any failure (non-blocking).
    """
    truncated_text = article_text[:2000]
    user_content = f"Headline: {headline}\n\nArticle text:\n{truncated_text}"

    try:
        response = client.chat.completions.create(
            model=OPENAI_MODEL,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_content},
            ],
            temperature=0.3,
        )
        content = response.choices[0].message.content.strip()

        # Parse JSON array from response (handle markdown code fences)
        if content.startswith("```"):
            content = content.split("\n", 1)[1].rsplit("```", 1)[0].strip()

        tags = json.loads(content)
        if isinstance(tags, list) and all(isinstance(t, str) for t in tags):
            return [t.lower().strip() for t in tags if t.strip()]
    except Exception as e:
        print(f"  [WARN] Tag generation failed: {e}")

    return []
