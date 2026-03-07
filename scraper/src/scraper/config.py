from pydantic import Field
from pydantic_settings import BaseSettings


class ScraperSettings(BaseSettings):
    # LLM
    ollama_base_url: str = "http://localhost:11434/v1"
    lm_studio_base_url: str = "http://localhost:1234/v1"
    zhipu_api_key: str = ""
    glm_base_url: str = "https://api.z.ai/api/coding/paas/v4"
    glm_model: str = "glm-4.5-flash"

    # Neo4j AuraDB
    neo4j_uri: str = ""
    neo4j_username: str = "neo4j"
    neo4j_password: str = ""
    neo4j_database: str = ""

    # LangFuse
    langfuse_public_key: str = ""
    langfuse_secret_key: str = ""
    langfuse_base_url: str = Field(default="https://cloud.langfuse.com", alias="LANGFUSE_BASE_URL")

    # SQLite
    sqlite_db_path: str = "data/scraper.db"

    # Scraper
    max_depth: int = 3

    # Domain structure cache
    domain_cache_dir: str = "data/domain_structures"
    domain_cache_max_age_days: int = 30

    model_config = {
        "env_file": ".env",
        "env_file_encoding": "utf-8",
        "populate_by_name": True,
        "extra": "ignore",
    }
