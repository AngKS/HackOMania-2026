import {
  ARTICLES,
  ROUNDS,
  SOURCES,
  COMMENTS,
  USER_VOTES,
  TRANSACTIONS,
  CURRENT_USER,
  PUBLISHERS,
  LANGUAGES,
  MAP_PUBLISHERS,
  SECTOR_CONFIG,
  getActiveRounds,
  getSettledRounds,
  getArticlesForTopic,
  getCommentsForArticle,
  getRecentComments,
} from "@/lib/data/fake";
import type { Topic } from "@/lib/schemas";

// When backend is ready, replace these with axios calls + Zod parse.
// e.g. return axios.get('/api/articles').then(r => ArticleSchema.array().parse(r.data))

export const api = {
  // Articles
  getArticles: () => Promise.resolve(ARTICLES),
  getArticle: (id: string) =>
    Promise.resolve(ARTICLES.find((a) => a.article_id === id) ?? null),
  getArticlesByTopic: (topic: Topic) =>
    Promise.resolve(getArticlesForTopic(topic)),

  // Rounds
  getRounds: () => Promise.resolve(ROUNDS),
  getRound: (id: string) =>
    Promise.resolve(ROUNDS.find((r) => r.round_id === id) ?? null),
  getActiveRounds: () => Promise.resolve(getActiveRounds()),
  getSettledRounds: () => Promise.resolve(getSettledRounds()),
  getRoundForArticle: (articleId: string) =>
    Promise.resolve(ROUNDS.find((r) => r.article_id === articleId) ?? null),

  // Sources
  getSources: () => Promise.resolve(SOURCES),
  getSource: (id: string) =>
    Promise.resolve(SOURCES.find((s) => s.source_id === id) ?? null),

  // Comments
  getCommentsForArticle: (articleId: string) =>
    Promise.resolve(getCommentsForArticle(articleId)),
  getRecentComments: (limit: number) =>
    Promise.resolve(getRecentComments(limit)),

  // Votes
  getUserVote: (roundId: string) =>
    Promise.resolve(USER_VOTES.find((v) => v.round_id === roundId) ?? null),

  // User
  getCurrentUser: () => Promise.resolve(CURRENT_USER),
  getTransactions: () => Promise.resolve(TRANSACTIONS),

  // Reference data
  getPublishers: () => Promise.resolve(PUBLISHERS),
  getLanguages: () => Promise.resolve(LANGUAGES),
  getMapPublishers: () => Promise.resolve(MAP_PUBLISHERS),
  getSectorConfig: () => Promise.resolve(SECTOR_CONFIG),
};
