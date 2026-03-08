import axios from "axios";
import {
  CommentSchema,
  RoundInsightSchema,
  RoundVoteDetailSchema,
  coerceTopic,
  type Topic,
  type Round,
  type RoundInsight,
  type Article,
  type Comment,
  type RoundVoteDetail,
} from "@/lib/schemas";
import { getToken } from "@/lib/auth";
import {
  PUBLISHERS,
  LANGUAGES,
  MAP_PUBLISHERS,
  SECTOR_CONFIG,
} from "@/lib/data/fake";

type RoundEnvelope = {
  round: Pick<
    Round,
    | "round_id"
    | "article_id"
    | "opens_at"
    | "closes_at"
    | "status"
    | "result"
    | "total_credits_staked"
    | "credible_credits"
    | "not_credible_credits"
  >;
  odds?: {
    credible_credits?: number;
    not_credible_credits?: number;
    total_credits?: number;
  } | null;
};

type EnrichedArticleInput = Pick<
  Article,
  "article_id" | "headline" | "article_text" | "source_id"
> & {
  topic?: string | null;
  tags?: string[] | null;
  image_url?: string | null;
  published_date?: string | null;
};

// Axios instance pointed at backend
export const http = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000",
  timeout: 10_000,
  headers: { "Content-Type": "application/json" },
});

// Attach JWT token to every request
http.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Build tallies from backend's 2-choice credits
function buildTallies(credible_credits: number, not_credible_credits: number) {
  return {
    credible: credible_credits,
    not_credible: not_credible_credits,
  };
}

// Convert backend round response (which wraps round + odds) to flat Round shape
function flattenRound(data: RoundEnvelope): Round {
  const r = data.round;
  const credible = data.odds?.credible_credits ?? r.credible_credits ?? 0;
  const notCredible =
    data.odds?.not_credible_credits ?? r.not_credible_credits ?? 0;
  const total =
    data.odds?.total_credits ?? r.total_credits_staked ?? credible + notCredible;
  return {
    round_id: r.round_id,
    article_id: r.article_id,
    opens_at: r.opens_at,
    closes_at: r.closes_at,
    status: r.status,
    result: r.result,
    total_credits_staked: total,
    credible_credits: credible,
    not_credible_credits: notCredible,
    tallies: buildTallies(credible, notCredible),
  };
}

// Enrich article with defaults for fields backend may not send
function enrichArticle(a: EnrichedArticleInput): Article {
  return {
    ...a,
    topic: coerceTopic(a.topic ?? a.tags?.[0] ?? "news"),
    image_url: a.image_url ?? null,
    published_date: a.published_date ?? null,
  };
}

export const api = {
  // ── Articles ──
  getArticles: (): Promise<Article[]> =>
    http.get("/articles").then((r) => r.data.map(enrichArticle)),

  getArticle: (id: string): Promise<Article | null> =>
    http
      .get(`/articles/${id}`)
      .then((r) => {
        if (!r.data) return null;
        return enrichArticle(r.data.article ?? r.data);
      })
      .catch(() => null),

  getArticleDetails: (
    id: string
  ): Promise<{
    article: Article;
    source: unknown;
    chain: unknown[];
    credibility: unknown;
  } | null> =>
    http
      .get(`/articles/${id}`)
      .then((r) => {
        if (!r.data) return null;
        return {
          ...r.data,
          article: enrichArticle(r.data.article),
        };
      })
      .catch(() => null),

  getArticlesByTopic: (topic: Topic): Promise<Article[]> =>
    http
      .get("/articles")
      .then((r) =>
        r.data.map(enrichArticle).filter((a: Article) => a.topic === topic)
      ),

  searchArticles: (query: string, topic?: Topic): Promise<Article[]> =>
    http
      .get("/articles", {
        params: {
          search: query || undefined,
          topic: topic && topic !== "trending" ? topic : undefined,
        },
      })
      .then((r) => r.data.map(enrichArticle)),

  // ── Rounds ──
  getActiveRounds: (): Promise<Round[]> =>
    http
      .get("/rounds/active")
      .then((r) => {
        const data = r.data;
        // Backend returns an array of {round, odds} objects
        if (Array.isArray(data)) return data.map(flattenRound);
        // Fallback: single object (legacy)
        return [flattenRound(data)];
      })
      .catch(() => []),

  getSettledRounds: (): Promise<Round[]> =>
    http.get("/settlement/history").then((r) =>
      r.data.map((round: Round) => ({
        round_id: round.round_id,
        article_id: round.article_id,
        opens_at: round.opens_at,
        closes_at: round.closes_at,
        status: round.status,
        result: round.result,
        total_credits_staked: round.total_credits_staked,
        credible_credits: round.credible_credits,
        not_credible_credits: round.not_credible_credits,
        tallies: buildTallies(
          round.credible_credits,
          round.not_credible_credits
        ),
      }))
    ),

  getRounds: (): Promise<Round[]> =>
    http
      .get("/rounds/active")
      .then((r) => {
        const data = r.data;
        if (Array.isArray(data)) return data.map(flattenRound);
        return [flattenRound(data)];
      })
      .catch(() => []),

  getRound: (id: string): Promise<Round | null> =>
    http
      .get(`/rounds/${id}`)
      .then((r) => flattenRound(r.data))
      .catch(() => null),

  getRoundForArticle: (articleId: string): Promise<Round | null> =>
    http
      .get(`/articles/${articleId}/round`)
      .then((r) => flattenRound(r.data))
      .catch(() => null),

  getRoundInsight: (roundId: string): Promise<RoundInsight> =>
    http
      .get(`/settlement/${roundId}/insight`)
      .then((r) => RoundInsightSchema.parse(r.data))
      .catch(() =>
        RoundInsightSchema.parse({
          status: "unavailable",
          majority_side: null,
          snippet: null,
          majority_explanation: null,
          outcome_explanation: null,
          look_out_for: [],
          signal_cards: [],
        })
      ),

  // ── Back-sources ──
  getArticleBackSources: (articleId: string): Promise<unknown[]> =>
    http
      .get(`/articles/${articleId}/backsources`)
      .then((r) => r.data?.backsources ?? r.data ?? [])
      .catch(() => []),

  // ── Sources ──
  getSources: (): Promise<unknown[]> =>
    http.get("/sources").then((r) => r.data),
  getSource: (id: string): Promise<unknown | null> => {
    void id;
    return Promise.resolve(null);
  },

  // ── Comments ──
  getCommentsForArticle: (articleId: string): Promise<Comment[]> =>
    http
      .get(`/articles/${articleId}/comments`)
      .then((r) => CommentSchema.array().parse(r.data))
      .catch(() => []),

  getRecentComments: (limit: number): Promise<Comment[]> => {
    void limit;
    return Promise.resolve([]);
  },

  // ── Online count ──
  getOnlineCount: (): Promise<{ online_users: number; human_users: number; agent_count: number }> =>
    http
      .get("/activity/online")
      .then((r) => r.data)
      .catch(() => ({ online_users: 0, human_users: 0, agent_count: 0 })),

  // ── Votes ──
  getUserVote: (roundId: string, userId?: string): Promise<unknown | null> =>
    http
      .get(`/rounds/${roundId}/my-vote`, {
        params: userId ? { user_id: userId } : undefined,
      })
      .then((r) => r.data)
      .catch(() => null),

  getRoundVotesDetailed: (roundId: string): Promise<RoundVoteDetail[]> =>
    http
      .get(`/rounds/${roundId}/votes/detailed`)
      .then((r) => RoundVoteDetailSchema.array().parse(r.data)),

  // ── User ──
  getCurrentUser: (): Promise<unknown | null> =>
    http
      .get("/users/me")
      .then((r) => r.data)
      .catch(() => null),

  getTransactions: () =>
    http
      .get("/users/me/transactions")
      .then((r) => r.data)
      .catch(() => []),

  getUserStats: (): Promise<unknown> =>
    http
      .get("/users/me/stats")
      .then((r) => r.data)
      .catch(() => null),

  // ── Reference data (frontend constants) ──
  getPublishers: () => Promise.resolve(PUBLISHERS),
  getLanguages: () => Promise.resolve(LANGUAGES),
  getMapPublishers: () => Promise.resolve(MAP_PUBLISHERS),
  getSectorConfig: () => Promise.resolve(SECTOR_CONFIG),

  // ── Mutations ──
  placeVote: (data: {
    roundId: string;
    userId: string;
    choice: string;
    creditsStaked: number;
  }) => {
    // Only send user_id if it's a valid UUID (not "local-demo" or empty)
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const body: Record<string, unknown> = {
      vote_choice: data.choice,
      credits_staked: data.creditsStaked,
    };
    if (uuidRegex.test(data.userId)) {
      body.user_id = data.userId;
    }
    return http
      .post(`/rounds/${data.roundId}/vote`, body)
      .then((r) => r.data);
  },

  postComment: (data: {
    articleId: string;
    userId: string;
    content: string;
    parentCommentId?: string | null;
  }) =>
    http
      .post(`/articles/${data.articleId}/comments`, {
        user_id: data.userId,
        content: data.content,
        parent_comment_id: data.parentCommentId ?? null,
      })
      .then((r) => r.data),

  upvoteComment: (data: { articleId: string; commentId: string }) =>
    http
      .post(
        `/articles/${data.articleId}/comments/${data.commentId}/upvote`
      )
      .then((r) => r.data),

  // ── Auth ──
  devLogin: (email?: string, name?: string) =>
    http
      .post("/auth/dev-login", {
        email: email ?? "testuser@example.com",
        name: name ?? "Test User",
      })
      .then((r) => r.data),

  googleLogin: (credential: string) =>
    http.post("/auth/google", { credential }).then((r) => r.data),
};
