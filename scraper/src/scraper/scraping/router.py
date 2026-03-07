def determine_llm_route(text: str, language: str) -> str:
    """Routes text to appropriate model based on length and language."""
    approx_tokens = len(text.split()) * 1.3
    if approx_tokens > 6000 or language.lower() == "chinese":
        return "tier_3_glm"
    return "tier_2_local"
