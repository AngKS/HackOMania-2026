"""Dual LLM client factory — OpenAI API and local LM Studio."""

from __future__ import annotations

import os

from openai import OpenAI

_clients: dict[str, OpenAI] = {}


def get_llm_client(provider: str) -> OpenAI:
    """Return a lazily-initialised OpenAI-compatible client.

    * ``"openai"`` → standard OpenAI (reads ``OPENAI_API_KEY``)
    * ``"local"``  → LM Studio at ``LM_STUDIO_URL`` (default localhost:1234)
    """
    if provider not in _clients:
        if provider == "openai":
            api_key = os.getenv("OPENAI_API_KEY", "")
            print(f"[LLM CLIENT] Initialising OpenAI client (key={'set' if api_key else 'MISSING'})")
            _clients[provider] = OpenAI()
        elif provider == "local":
            base_url = os.getenv("LM_STUDIO_URL", "http://localhost:1234/v1")
            print(f"[LLM CLIENT] Initialising local LM Studio client at {base_url}")
            _clients[provider] = OpenAI(base_url=base_url, api_key="lm-studio")
        else:
            print(f"[LLM CLIENT] ❌ Unknown provider: {provider}")
            raise ValueError(f"Unknown LLM provider: {provider}")
    return _clients[provider]
