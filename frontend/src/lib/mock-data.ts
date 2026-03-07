// ── Sources ──────────────────────────────────────────────────────────
export const mockSources = [
  {
    id: "src-main",
    name: "The Daily Herald",
    domain: "dailyherald.com",
    isCredible: true,
    credibilityPct: 78,
    totalRounds: 45,
    correctlyVotedRounds: 35,
    sector: "General News",
  },
  {
    id: "src-2",
    name: "TechInsider Pro",
    domain: "techinsiderpro.com",
    isCredible: true,
    credibilityPct: 85,
    totalRounds: 32,
    correctlyVotedRounds: 27,
    sector: "Technology",
  },
  {
    id: "src-3",
    name: "FinanceToday",
    domain: "financetoday.io",
    isCredible: true,
    credibilityPct: 91,
    totalRounds: 50,
    correctlyVotedRounds: 46,
    sector: "Finance",
  },
  {
    id: "src-4",
    name: "GlobalWatch News",
    domain: "globalwatchnews.net",
    isCredible: false,
    credibilityPct: 34,
    totalRounds: 28,
    correctlyVotedRounds: 10,
    sector: "Politics",
  },
];

// ── Current article under evaluation ─────────────────────────────────
export const mockCurrentArticle = {
  id: "art-1",
  headline:
    "New AI Regulation Framework Expected to Reshape Silicon Valley Operations",
  text: "In a landmark decision, federal regulators announced a comprehensive framework for artificial intelligence oversight that could fundamentally alter how major technology companies develop and deploy AI systems. The proposed regulations draw from both European and Asian policy models and would require companies to submit detailed impact assessments before launching AI products.",
  sourceId: "src-main",
  backSourceIds: ["src-2", "src-3"],
  isSynthetic: false,
  publishedDate: "2026-03-05",
};

// ── Current round ────────────────────────────────────────────────────
export const mockCurrentRound = {
  id: "round-1",
  articleId: "art-1",
  status: "open" as const,
  opensAt: new Date(Date.now() - 1000 * 60 * 60),
  closesAt: new Date(Date.now() + 1000 * 60 * 60 * 2),
  totalCreditsStaked: 4520,
  credibleCredits: 2800,
  notCredibleCredits: 1720,
  result: null,
};

// ── Source voting history (for Graph tab charts) ─────────────────────
export const mockSourceHistories: Record<
  string,
  Array<{ month: string; correct: number; incorrect: number }>
> = {
  main: [
    { month: "Sep", correct: 12, incorrect: 3 },
    { month: "Oct", correct: 15, incorrect: 5 },
    { month: "Nov", correct: 10, incorrect: 8 },
    { month: "Dec", correct: 18, incorrect: 2 },
    { month: "Jan", correct: 14, incorrect: 6 },
    { month: "Feb", correct: 16, incorrect: 4 },
  ],
  src2: [
    { month: "Sep", correct: 8, incorrect: 2 },
    { month: "Oct", correct: 10, incorrect: 4 },
    { month: "Nov", correct: 12, incorrect: 1 },
    { month: "Dec", correct: 9, incorrect: 3 },
    { month: "Jan", correct: 11, incorrect: 2 },
    { month: "Feb", correct: 13, incorrect: 1 },
  ],
  src3: [
    { month: "Sep", correct: 14, incorrect: 1 },
    { month: "Oct", correct: 12, incorrect: 3 },
    { month: "Nov", correct: 16, incorrect: 2 },
    { month: "Dec", correct: 15, incorrect: 0 },
    { month: "Jan", correct: 13, incorrect: 2 },
    { month: "Feb", correct: 17, incorrect: 1 },
  ],
};

// ── Publisher credibility over time (for Credibility tab) ────────────
export const mockCredibilityHistories: Record<
  string,
  Array<{ month: string; score: number }>
> = {
  main: [
    { month: "Sep", score: 72 },
    { month: "Oct", score: 75 },
    { month: "Nov", score: 68 },
    { month: "Dec", score: 82 },
    { month: "Jan", score: 78 },
    { month: "Feb", score: 85 },
  ],
  src2: [
    { month: "Sep", score: 80 },
    { month: "Oct", score: 82 },
    { month: "Nov", score: 88 },
    { month: "Dec", score: 84 },
    { month: "Jan", score: 86 },
    { month: "Feb", score: 90 },
  ],
  src3: [
    { month: "Sep", score: 88 },
    { month: "Oct", score: 85 },
    { month: "Nov", score: 91 },
    { month: "Dec", score: 93 },
    { month: "Jan", score: 89 },
    { month: "Feb", score: 95 },
  ],
};

// ── Source metadata lookup ───────────────────────────────────────────
export const sourceMetaMap: Record<
  string,
  { name: string; domain: string; sector: string; credibilityPct: number; totalRounds: number; isCredible: boolean }
> = {
  main: { name: "The Daily Herald", domain: "dailyherald.com", sector: "General News", credibilityPct: 78, totalRounds: 45, isCredible: true },
  src2: { name: "TechInsider Pro", domain: "techinsiderpro.com", sector: "Technology", credibilityPct: 85, totalRounds: 32, isCredible: true },
  src3: { name: "FinanceToday", domain: "financetoday.io", sector: "Finance", credibilityPct: 91, totalRounds: 50, isCredible: true },
};

// ── Comments ─────────────────────────────────────────────────────────
export const mockComments = [
  {
    id: "c-1",
    username: "skeptical_sam",
    content:
      "The back-sources here are solid. Both TechInsider and FinanceToday have strong track records. I'm leaning credible.",
    upvotes: 12,
    createdAt: new Date(Date.now() - 1000 * 60 * 30),
    replies: [
      {
        id: "c-1r1",
        username: "media_watcher",
        content:
          "Agree on TechInsider, but have you checked the actual data in the article? Some numbers seem inflated.",
        upvotes: 5,
        createdAt: new Date(Date.now() - 1000 * 60 * 20),
      },
    ],
  },
  {
    id: "c-2",
    username: "data_driven_dee",
    content:
      "The language patterns here are unusual. Multiple hedging phrases that are uncommon in traditional journalism. Red flag.",
    upvotes: 8,
    createdAt: new Date(Date.now() - 1000 * 60 * 45),
    replies: [],
  },
  {
    id: "c-3",
    username: "news_nerd_99",
    content:
      "Cross-referenced the claims with two independent databases. The core stats check out, but the framing feels sensationalized.",
    upvotes: 15,
    createdAt: new Date(Date.now() - 1000 * 60 * 55),
    replies: [
      {
        id: "c-3r1",
        username: "truth_hunter",
        content: "Good catch. Sensationalized framing doesn't mean false though. The data matters more than the tone.",
        upvotes: 9,
        createdAt: new Date(Date.now() - 1000 * 60 * 40),
      },
    ],
  },
];

// ── Round results ────────────────────────────────────────────────────
export const mockRoundResults = [
  {
    id: "round-10",
    articleHeadline: "Global Climate Summit Produces Unexpected Agreement on Carbon Tax",
    sourceName: "The Daily Herald",
    sector: "Politics",
    result: "credible" as const,
    userVote: "credible" as const,
    userStake: 50,
    userPayout: 78,
    isCorrect: true,
    totalStaked: 5200,
    crediblePct: 62,
    closedAt: new Date(Date.now() - 1000 * 60 * 60 * 3),
  },
  {
    id: "round-9",
    articleHeadline: "Major Bank Announces Revolutionary Blockchain Payment System",
    sourceName: "FinanceToday",
    sector: "Finance",
    result: "not_credible" as const,
    userVote: "credible" as const,
    userStake: 30,
    userPayout: 0,
    isCorrect: false,
    totalStaked: 3800,
    crediblePct: 45,
    closedAt: new Date(Date.now() - 1000 * 60 * 60 * 6),
  },
  {
    id: "round-8",
    articleHeadline: "New Study Links Social Media Usage to Improved Cognitive Function",
    sourceName: "GlobalWatch News",
    sector: "Science",
    result: "not_credible" as const,
    userVote: "not_credible" as const,
    userStake: 75,
    userPayout: 112,
    isCorrect: true,
    totalStaked: 6100,
    crediblePct: 38,
    closedAt: new Date(Date.now() - 1000 * 60 * 60 * 9),
  },
  {
    id: "round-7",
    articleHeadline: "Tech Giant Unveils Plan for Affordable Quantum Computing",
    sourceName: "TechInsider Pro",
    sector: "Technology",
    result: "credible" as const,
    userVote: null,
    userStake: 0,
    userPayout: 0,
    isCorrect: null,
    totalStaked: 4800,
    crediblePct: 71,
    closedAt: new Date(Date.now() - 1000 * 60 * 60 * 12),
  },
  {
    id: "round-6",
    articleHeadline: "Central Bank Hints at Emergency Interest Rate Decision",
    sourceName: "FinanceToday",
    sector: "Finance",
    result: "credible" as const,
    userVote: null,
    userStake: 0,
    userPayout: 0,
    isCorrect: null,
    totalStaked: 7200,
    crediblePct: 58,
    closedAt: new Date(Date.now() - 1000 * 60 * 60 * 15),
  },
  {
    id: "round-5",
    articleHeadline: "Opposition Party Releases Secret Government Documents",
    sourceName: "GlobalWatch News",
    sector: "Politics",
    result: "not_credible" as const,
    userVote: null,
    userStake: 0,
    userPayout: 0,
    isCorrect: null,
    totalStaked: 8500,
    crediblePct: 29,
    closedAt: new Date(Date.now() - 1000 * 60 * 60 * 18),
  },
  {
    id: "round-4",
    articleHeadline: "Pharmaceutical Company Claims New Drug Reverses Aging by 20 Years",
    sourceName: "GlobalWatch News",
    sector: "Science",
    result: "not_credible" as const,
    userVote: "not_credible" as const,
    userStake: 100,
    userPayout: 165,
    isCorrect: true,
    totalStaked: 9200,
    crediblePct: 22,
    closedAt: new Date(Date.now() - 1000 * 60 * 60 * 24),
  },
];

// ── User profile ─────────────────────────────────────────────────────
export const mockUserProfile = {
  id: "user-1",
  username: "truth_seeker_42",
  email: "user@example.com",
  credits: 1250,
  totalBets: 47,
  wins: 31,
  losses: 16,
  winRate: 65.96,
  totalStaked: 2350,
  totalEarned: 3180,
  netProfit: 830,
  streak: 3,
  bestStreak: 7,
  joinedAt: new Date("2025-11-15"),
};

// ── Bet history ──────────────────────────────────────────────────────
export const mockBetHistory = [
  { id: "bet-1", articleHeadline: "Global Climate Summit Produces Unexpected Agreement on Carbon Tax", sourceName: "The Daily Herald", sector: "Politics", vote: "credible" as const, stake: 50, payout: 78, isCorrect: true, date: new Date(Date.now() - 1000 * 60 * 60 * 3) },
  { id: "bet-2", articleHeadline: "Major Bank Announces Revolutionary Blockchain Payment System", sourceName: "FinanceToday", sector: "Finance", vote: "credible" as const, stake: 30, payout: 0, isCorrect: false, date: new Date(Date.now() - 1000 * 60 * 60 * 6) },
  { id: "bet-3", articleHeadline: "New Study Links Social Media Usage to Improved Cognitive Function", sourceName: "GlobalWatch News", sector: "Science", vote: "not_credible" as const, stake: 75, payout: 112, isCorrect: true, date: new Date(Date.now() - 1000 * 60 * 60 * 9) },
  { id: "bet-4", articleHeadline: "Breakthrough in Renewable Energy Storage Could Eliminate Fossil Fuels", sourceName: "TechInsider Pro", sector: "Technology", vote: "credible" as const, stake: 40, payout: 65, isCorrect: true, date: new Date(Date.now() - 1000 * 60 * 60 * 24) },
  { id: "bet-5", articleHeadline: "Leaked Documents Reveal Secret Trade Agreement Details", sourceName: "GlobalWatch News", sector: "Politics", vote: "not_credible" as const, stake: 60, payout: 95, isCorrect: true, date: new Date(Date.now() - 1000 * 60 * 60 * 30) },
  { id: "bet-6", articleHeadline: "Federal Reserve Signals Major Policy Shift on Digital Currency", sourceName: "FinanceToday", sector: "Finance", vote: "credible" as const, stake: 25, payout: 0, isCorrect: false, date: new Date(Date.now() - 1000 * 60 * 60 * 48) },
  { id: "bet-7", articleHeadline: "Pharmaceutical Company Claims New Drug Reverses Aging by 20 Years", sourceName: "GlobalWatch News", sector: "Science", vote: "not_credible" as const, stake: 100, payout: 165, isCorrect: true, date: new Date(Date.now() - 1000 * 60 * 60 * 24) },
];

// ── Filter options ───────────────────────────────────────────────────
export const mockPublishers = ["All", "The Daily Herald", "TechInsider Pro", "GlobalWatch News", "FinanceToday"];
export const mockSectors = ["All", "Politics", "Finance", "Technology", "Science", "General News"];

// ── Helpers ──────────────────────────────────────────────────────────
export function timeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
