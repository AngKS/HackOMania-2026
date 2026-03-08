import { z } from "zod";

export const TopicSchema = z.enum([
  "trending",
  "breaking",
  "news",
  "politics",
  "economics",
  "finance",
  "business",
  "technology",
  "science",
  "health",
  "world",
  "local",
  "entertainment",
  "sports",
  "environment",
  "education",
  "food",
  "travel",
  "gaming",
  "property",
  "law",
  "transport",
  "arts",
]);
export type Topic = z.infer<typeof TopicSchema>;

export const TOPIC_LABELS: Record<Topic, string> = {
  trending: "Trending",
  breaking: "Breaking",
  news: "News",
  politics: "Politics",
  economics: "Economics",
  finance: "Finance",
  business: "Business",
  technology: "Technology",
  science: "Science",
  health: "Health",
  world: "World",
  local: "Local",
  entertainment: "Entertainment",
  sports: "Sports",
  environment: "Environment",
  education: "Education",
  food: "Food",
  travel: "Travel",
  gaming: "Gaming",
  property: "Property",
  law: "Law",
  transport: "Transport",
  arts: "Arts",
};

export const TOPIC_COLORS: Record<Topic, string> = {
  trending: "bg-amber-500/20 text-amber-400",
  breaking: "bg-red-500/20 text-red-400",
  news: "bg-blue-500/20 text-blue-400",
  politics: "bg-purple-500/20 text-purple-400",
  economics: "bg-emerald-500/20 text-emerald-400",
  finance: "bg-green-500/20 text-green-400",
  business: "bg-cyan-500/20 text-cyan-400",
  technology: "bg-indigo-500/20 text-indigo-400",
  science: "bg-violet-500/20 text-violet-400",
  health: "bg-rose-500/20 text-rose-400",
  world: "bg-sky-500/20 text-sky-400",
  local: "bg-orange-500/20 text-orange-400",
  entertainment: "bg-pink-500/20 text-pink-400",
  sports: "bg-lime-500/20 text-lime-400",
  environment: "bg-teal-500/20 text-teal-400",
  education: "bg-blue-600/20 text-blue-500",
  food: "bg-yellow-500/20 text-yellow-500",
  travel: "bg-sky-600/20 text-sky-500",
  gaming: "bg-fuchsia-500/20 text-fuchsia-400",
  property: "bg-stone-500/20 text-stone-400",
  law: "bg-slate-500/20 text-slate-400",
  transport: "bg-zinc-500/20 text-zinc-400",
  arts: "bg-rose-400/20 text-rose-300",
};

export const RoundStatusSchema = z.enum(["open", "closed", "settled"]);
export type RoundStatus = z.infer<typeof RoundStatusSchema>;

export const VoteChoiceSchema = z.enum([
  "credible",
  "mostly_credible",
  "misleading",
  "not_credible",
  "satire",
]);
export type VoteChoice = z.infer<typeof VoteChoiceSchema>;

export const VOTE_CHOICE_CONFIG: Record<
  VoteChoice,
  { label: string; color: string; bgColor: string; borderColor: string }
> = {
  credible: {
    label: "Credible",
    color: "text-credible",
    bgColor: "bg-credible/15",
    borderColor: "border-credible",
  },
  mostly_credible: {
    label: "Mostly Credible",
    color: "text-mostly-credible",
    bgColor: "bg-mostly-credible/15",
    borderColor: "border-mostly-credible",
  },
  misleading: {
    label: "Misleading",
    color: "text-misleading",
    bgColor: "bg-misleading/15",
    borderColor: "border-misleading",
  },
  not_credible: {
    label: "Not Credible",
    color: "text-not-credible",
    bgColor: "bg-not-credible/15",
    borderColor: "border-not-credible",
  },
  satire: {
    label: "Satire",
    color: "text-satire",
    bgColor: "bg-satire/15",
    borderColor: "border-satire",
  },
};

export const SourceSchema = z.object({
  source_id: z.string().uuid(),
  name: z.string(),
  domain: z.string(),
  logo_url: z.string().nullable(),
  is_credible: z.boolean(),
});
export type Source = z.infer<typeof SourceSchema>;

export const ArticleSchema = z.object({
  article_id: z.string().uuid(),
  headline: z.string(),
  article_text: z.string(),
  source_id: z.string().uuid(),
  topic: TopicSchema,
  image_url: z.string().nullable(),
  published_date: z.string().nullable(),
});
export type Article = z.infer<typeof ArticleSchema>;

export const VoteTalliesSchema = z.object({
  credible: z.number(),
  mostly_credible: z.number(),
  misleading: z.number(),
  not_credible: z.number(),
  satire: z.number(),
});
export type VoteTallies = z.infer<typeof VoteTalliesSchema>;

export const RoundSchema = z.object({
  round_id: z.string().uuid(),
  article_id: z.string().uuid(),
  opens_at: z.string(),
  closes_at: z.string(),
  status: RoundStatusSchema,
  result: VoteChoiceSchema.nullable(),
  total_credits_staked: z.number(),
  credible_credits: z.number(),
  not_credible_credits: z.number(),
  tallies: VoteTalliesSchema,
});
export type Round = z.infer<typeof RoundSchema>;

export const CommentSchema = z.object({
  comment_id: z.string().uuid(),
  article_id: z.string().uuid(),
  user_id: z.string().uuid(),
  username: z.string(),
  content: z.string(),
  upvotes: z.number(),
  created_at: z.string(),
});
export type Comment = z.infer<typeof CommentSchema>;

export const VoteSchema = z.object({
  vote_id: z.string().uuid(),
  round_id: z.string().uuid(),
  article_id: z.string().uuid(),
  user_id: z.string().uuid(),
  vote_choice: VoteChoiceSchema,
  credits_staked: z.number(),
  payout_received: z.number().nullable(),
  is_correct: z.boolean().nullable(),
  voted_at: z.string(),
});
export type Vote = z.infer<typeof VoteSchema>;

export const CreditTransactionSchema = z.object({
  tx_id: z.string().uuid(),
  user_id: z.string().uuid(),
  amount: z.number(),
  balance_after: z.number(),
  reason: z.enum([
    "STAKE",
    "WIN",
    "LOSE",
    "REFUND",
    "SIGNUP_BONUS",
    "ADMIN_CREDIT",
    "ADMIN_DEBIT",
  ]),
  round_id: z.string().uuid().nullable(),
  created_at: z.string(),
});
export type CreditTransaction = z.infer<typeof CreditTransactionSchema>;

export const UserSchema = z.object({
  user_id: z.string().uuid(),
  username: z.string(),
  email: z.string().email(),
  credits: z.number(),
  topics: z.array(TopicSchema),
  publishers: z.array(z.string().uuid()),
});
export type User = z.infer<typeof UserSchema>;
