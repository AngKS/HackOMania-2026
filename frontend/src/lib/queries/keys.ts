export const queryKeys = {
  articles: {
    all: ["articles"] as const,
    byId: (id: string) => ["articles", id] as const,
    byTopic: (topic: string) => ["articles", "topic", topic] as const,
    backSources: (id: string) => ["articles", id, "backSources"] as const,
    search: (query: string, topic?: string) => ["articles", "search", query, topic] as const,
  },
  rounds: {
    all: ["rounds"] as const,
    byId: (id: string) => ["rounds", id] as const,
    active: ["rounds", "active"] as const,
    settled: ["rounds", "settled"] as const,
    insight: (roundId: string) => ["rounds", roundId, "insight"] as const,
    forArticle: (articleId: string) =>
      ["rounds", "forArticle", articleId] as const,
  },
  sources: {
    all: ["sources"] as const,
    byId: (id: string) => ["sources", id] as const,
  },
  comments: {
    forArticle: (articleId: string) =>
      ["comments", "forArticle", articleId] as const,
    recent: (limit: number) => ["comments", "recent", limit] as const,
  },
  votes: {
    forRound: (roundId: string) => ["votes", "forRound", roundId] as const,
    detailedForRound: (roundId: string) => ["votes", "detailed", roundId] as const,
  },
  user: {
    current: ["user", "current"] as const,
    transactions: ["user", "transactions"] as const,
    stats: ["user", "stats"] as const,
  },
  activity: {
    online: ["activity", "online"] as const,
  },
  reference: {
    publishers: ["reference", "publishers"] as const,
    languages: ["reference", "languages"] as const,
    mapPublishers: ["reference", "mapPublishers"] as const,
    sectorConfig: ["reference", "sectorConfig"] as const,
  },
};
