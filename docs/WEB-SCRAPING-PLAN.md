feature implementation code for the multilingual, recursive citation scraper. The architecture is modularized to separate the traditional web scraping, the graph database management, the LLM routing logic, and the CrewAI agentic workflow.

### **1\. Project Configuration & Dependencies**

Before diving into the code, ensure the environment is configured with the necessary libraries and endpoints.

| Requirement | Implementation Detail | Purpose |
| :---- | :---- | :---- |
| **Python Libraries** | crewai, langchain-openai, beautifulsoup4, requests, neo4j, tiktoken | Core framework dependencies. |
| **Local LLM Endpoint** | http://localhost:1234/v1 | LM Studio local server hosting SEA-Lion 8B and SEA-Lion Qwen 32B. |
| **Cloud LLM Endpoint** | GLM-4.5 API Key | Fallback and specialist processing for heavy Chinese text or massive context windows. |
| **Database** | Neo4j / Memgraph URI | Local or hosted graph database to store (Article)-\[:CITES\]-\>(Article) relationships. |

### ---

**2\. Graph Database Controller (db\_manager.py)**

This module handles the connection to Neo4j/Memgraph and enforces the schema.

Python

from neo4j import GraphDatabase

class GraphDBController:  
    def \_\_init\_\_(self, uri, user, password):  
        self.driver \= GraphDatabase.driver(uri, auth=(user, password))

    def close(self):  
        self.driver.close()

    def initialize\_schema(self):  
        """Creates constraints to prevent duplicate article nodes."""  
        query \= "CREATE CONSTRAINT IF NOT EXISTS FOR (a:Article) REQUIRE a.url IS UNIQUE"  
        with self.driver.session() as session:  
            session.run(query)

    def add\_article\_and\_citations(self, source\_url, headline, content, language, cited\_urls):  
        """Merges the main article and connects it to its citations."""  
        query \= """  
        MERGE (a:Article {url: $source\_url})  
        SET a.headline \= $headline, a.content \= $content, a.language \= $language  
          
        WITH a  
        UNWIND $cited\_urls AS cited\_url  
        MERGE (c:Article {url: cited\_url})  
        MERGE (a)-\[:CITES\]-\>(c)  
        """  
        with self.driver.session() as session:  
            session.run(query, source\_url=source\_url, headline=headline,   
                        content=content, language=language, cited\_urls=cited\_urls)

| Method | Parameters | Action |
| :---- | :---- | :---- |
| initialize\_schema | None | Ensures url is a unique identifier to prevent node duplication. |
| add\_article\_and\_citations | source\_url, headline, content, language, cited\_urls | Creates nodes for the article and citations, drawing a \[:CITES\] directed edge between them. |

### ---

**3\. Traditional Scraper & Router (scraper\_utils.py)**

This module handles the deterministic web requests, HTML cleaning, and the tier-routing logic based on token count and language.

Python

import requests  
from bs4 import BeautifulSoup  
from urllib.parse import urljoin, urlparse

def scrape\_and\_clean\_page(url):  
    """Fetches raw HTML, extracts text, and collects all outbound links."""  
    headers \= {'User-Agent': 'Mozilla/5.0 CitationBot/1.0'}  
    try:  
        response \= requests.get(url, headers=headers, timeout=10)  
        response.raise\_for\_status()  
    except requests.RequestException:  
        return None, \[\]

    soup \= BeautifulSoup(response.text, 'html.parser')  
      
    \# Remove junk elements  
    for script in soup(\["script", "style", "nav", "footer", "aside"\]):  
        script.extract()  
          
    raw\_text \= soup.get\_text(separator='\\n', strip=True)  
      
    \# Extract absolute URLs  
    raw\_links \= \[\]  
    base\_domain \= urlparse(url).netloc  
    for link in soup.find\_all('a', href=True):  
        full\_url \= urljoin(url, link\['href'\])  
        \# Optional: Filter out internal links if you only want external citations  
        if urlparse(full\_url).netloc \!= base\_domain:   
            raw\_links.append(full\_url)  
              
    return raw\_text, list(set(raw\_links))

def determine\_llm\_route(cleaned\_text, detected\_language):  
    """Routes the text to the appropriate model based on length and language."""  
    \# Approximate token count (1 word \~ 1.3 tokens)  
    approx\_tokens \= len(cleaned\_text.split()) \* 1.3   
      
    if approx\_tokens \> 6000 or detected\_language.lower() \== 'chinese':  
        return "tier\_3\_glm"  
    return "tier\_2\_local"

| Function | Output | Routing Logic Applied |
| :---- | :---- | :---- |
| scrape\_and\_clean\_page | Tuple\[str, List\[str\]\] | Strips nav, footer, script to save context window space before LLM processing. |
| determine\_llm\_route | str (Model Identifier) | Forces Tier 3 (GLM) if tokens \> 6000 or if the language is heavily Chinese. Defaults to Tier 2 (Qwen 32B). |

### ---

**4\. CrewAI Multi-Agent Setup (agent\_workflow.py)**

This section defines the local and cloud LLMs using OpenAI-compatible wrappers, configures the agents, and defines the extraction tasks.

Python

import os  
from crewai import Agent, Task, Crew, Process  
from langchain\_openai import ChatOpenAI

\# Model Configurations  
tier\_1\_scout \= ChatOpenAI(  
    base\_url="http://localhost:1234/v1",  
    api\_key="lm-studio",  
    model\_name="sea-lion-8b-instruct"   
)

tier\_2\_core \= ChatOpenAI(  
    base\_url="http://localhost:1234/v1",  
    api\_key="lm-studio",  
    model\_name="sea-lion-qwen-32b-instruct"  
)

tier\_3\_specialist \= ChatOpenAI(  
    base\_url="https://open.bigmodel.cn/api/paas/v4/",   
    api\_key=os.getenv("ZHIPU\_API\_KEY"),  
    model\_name="glm-4-flash"  
)

def build\_extraction\_crew(text, raw\_links, llm\_route):  
    """Dynamically assigns the LLM based on the router's decision."""  
    active\_llm \= tier\_3\_specialist if llm\_route \== "tier\_3\_glm" else tier\_2\_core

    extractor \= Agent(  
        role='Semantic Extractor',  
        goal='Extract the headline and core article body. Translate to English if in Malay, Tamil, or Chinese.',  
        backstory='Expert multilingual data analyst focusing on Southeast Asian content.',  
        verbose=True,  
        allow\_delegation=False,  
        llm=active\_llm  
    )

    detective \= Agent(  
        role='Citation Detective',  
        goal='Identify which of the provided URLs act as factual citations for the article.',  
        backstory='Investigative journalist skilled at matching claims in text to external source links.',  
        verbose=True,  
        allow\_delegation=False,  
        llm=active\_llm  
    )

    task\_extract \= Task(  
        description=f"Analyze the following text: {text\[:4000\]}... Extract the 'headline' and 'content'. Translate to English if necessary.",  
        expected\_output="A JSON object with keys: 'headline', 'content', 'language\_detected'.",  
        agent=extractor  
    )

    task\_cite \= Task(  
        description=f"Based on the extracted content, review this list of links: {raw\_links}. Return ONLY the links that are explicitly cited as sources for claims in the text.",  
        expected\_output="A JSON formatted list of strings containing the cited URLs.",  
        agent=detective  
    )

    return Crew(  
        agents=\[extractor, detective\],  
        tasks=\[task\_extract, task\_cite\],  
        process=Process.sequential  
    )

| Agent | Assigned LLM | Primary Task | Output Format |
| :---- | :---- | :---- | :---- |
| **Extractor** | Dynamic (Qwen 32B or GLM) | Parse headline and body, translate if necessary. | JSON (headline, content, language) |
| **Detective** | Dynamic (Qwen 32B or GLM) | Cross-reference raw links with extracted text to find true citations. | JSON Array (\[url1, url2\]) |

### ---

**5\. The Main Recursive Engine (main.py)**

This ties everything together, managing the queue, enforcing recursion limits, and executing the workflow.

Python

import json  
from collections import deque  
from db\_manager import GraphDBController  
from scraper\_utils import scrape\_and\_clean\_page, determine\_llm\_route  
from agent\_workflow import build\_extraction\_crew, tier\_1\_scout

MAX\_DEPTH \= 3  
IGNORE\_DOMAINS \= \["facebook.com", "twitter.com", "wikipedia.org", "google.com"\]

def run\_scraper(seed\_url):  
    db \= GraphDBController("bolt://localhost:7687", "neo4j", "password")  
    db.initialize\_schema()  
      
    \# Queue stores tuples of (URL, Current\_Depth)  
    queue \= deque(\[(seed\_url, 0)\])  
    visited\_urls \= set()

    while queue:  
        current\_url, depth \= queue.popleft()

        if current\_url in visited\_urls or depth \> MAX\_DEPTH:  
            continue  
              
        if any(domain in current\_url for domain in IGNORE\_DOMAINS):  
            continue

        visited\_urls.add(current\_url)  
        print(f"Scraping Depth {depth}: {current\_url}")

        \# 1\. Traditional Scrape  
        raw\_text, raw\_links \= scrape\_and\_clean\_page(current\_url)  
        if not raw\_text:  
            continue

        \# 2\. Tier 1: Scout Routing & Language Detection  
        scout\_prompt \= f"Detect the language of this text. Reply ONLY with the language name (e.g., English, Malay, Tamil, Chinese): {raw\_text\[:1000\]}"  
        detected\_language \= tier\_1\_scout.invoke(scout\_prompt).content.strip()  
        llm\_route \= determine\_llm\_route(raw\_text, detected\_language)

        \# 3\. Agentic Extraction (Tier 2 or 3\)  
        crew \= build\_extraction\_crew(raw\_text, raw\_links, llm\_route)  
        result \= crew.kickoff()  
          
        \# Parse Crew Output (assuming JSON string output from tasks)  
        \# Note: In production, use CrewAI's structured output parsing  
        try:  
            extraction\_data \= json.loads(result.tasks\_output\[0\].raw)  
            cited\_urls \= json.loads(result.tasks\_output\[1\].raw)  
        except json.JSONDecodeError:  
            print("Failed to parse LLM output. Skipping node.")  
            continue

        \# 4\. Save to Graph DB  
        db.add\_article\_and\_citations(  
            source\_url=current\_url,  
            headline=extraction\_data.get('headline', 'Unknown'),  
            content=extraction\_data.get('content', ''),  
            language=detected\_language,  
            cited\_urls=cited\_urls  
        )

        \# 5\. Append new citations to queue  
        for cite in cited\_urls:  
            if cite not in visited\_urls:  
                queue.append((cite, depth \+ 1))

    db.close()  
    print("Scraping completed.")

if \_\_name\_\_ \== "\_\_main\_\_":  
    run\_scraper("https://example-news-site.com/article-1")

| Engine Component | Variable/Logic | Purpose |
| :---- | :---- | :---- |
| **State Tracking** | visited\_urls \= set() | O(1) lookup to prevent infinite scraping loops. |
| **Depth Control** | MAX\_DEPTH \= 3 | Stops the script from branching infinitely outwards. |
| **Domain Filtering** | IGNORE\_DOMAINS | Prevents agents from attempting to scrape and parse generic web hubs. |

---
