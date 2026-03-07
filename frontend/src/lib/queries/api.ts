import axios from "axios";
import {
  ArticleSchema,
  RoundSchema,
  SourceSchema,
  CommentSchema,
  VoteSchema,
  CreditTransactionSchema,
  UserSchema,
} from "@/lib/schemas";
import type { Topic } from "@/lib/schemas";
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

// Axios instance — point to backend when ready
export const http = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000",
  timeout: 10_000,
  headers: { "Content-Type": "application/json" },
});

// ── Data layer ──
// Currently returns fake data wrapped in Promises.
// When backend is ready, swap each method to:
//   http.get('/api/articles').then(r => ArticleSchema.array().parse(r.data))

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

  // ── Mutations (ready for backend) ──
  placeVote: (data: { roundId: string; choice: string; creditsStaked: number }) =>
    Promise.resolve({ success: true, ...data }),

  postComment: (data: { articleId: string; content: string }) =>
    Promise.resolve({ success: true, commentId: crypto.randomUUID(), ...data }),

  upvoteComment: (commentId: string) =>
    Promise.resolve({ success: true, commentId }),
};
