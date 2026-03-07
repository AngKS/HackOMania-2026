import type {
  Source,
  Article,
  Round,
  Vote,
  CreditTransaction,
  User,
  Topic,
  Comment,
} from "@/lib/schemas";

// ── Sources (publishers) ──
export const SOURCES: Source[] = [
  {
    source_id: "s1000000-0000-0000-0000-000000000001",
    name: "The Global Herald",
    domain: "globalherald.com",
    logo_url: null,
    is_credible: true,
  },
  {
    source_id: "s2000000-0000-0000-0000-000000000002",
    name: "Daily Buzz Wire",
    domain: "dailybuzzwire.com",
    logo_url: null,
    is_credible: false,
  },
  {
    source_id: "s3000000-0000-0000-0000-000000000003",
    name: "Reuters Insight",
    domain: "reutersinsight.com",
    logo_url: null,
    is_credible: true,
  },
  {
    source_id: "s4000000-0000-0000-0000-000000000004",
    name: "TruthFirst News",
    domain: "truthfirstnews.com",
    logo_url: null,
    is_credible: true,
  },
  {
    source_id: "s5000000-0000-0000-0000-000000000005",
    name: "The Clickbait Post",
    domain: "clickbaitpost.com",
    logo_url: null,
    is_credible: false,
  },
  {
    source_id: "s6000000-0000-0000-0000-000000000006",
    name: "Asia Pacific Journal",
    domain: "apjournal.com",
    logo_url: null,
    is_credible: true,
  },
];

// ── Publishers for onboarding (SG + International) ──
export type Publisher = {
  id: string;
  name: string;
  region: "sg" | "international";
  credibility: number; // 0-100
  sector: "sg_news" | "international" | "tech_science" | "politics_opinion";
};

export const PUBLISHERS: Publisher[] = [
  // Singapore
  { id: "pub-st", name: "The Straits Times", region: "sg", credibility: 88, sector: "sg_news" },
  { id: "pub-cna", name: "CNA", region: "sg", credibility: 85, sector: "sg_news" },
  { id: "pub-ms", name: "Mothership", region: "sg", credibility: 65, sector: "sg_news" },
  { id: "pub-today", name: "TODAY", region: "sg", credibility: 72, sector: "sg_news" },
  { id: "pub-tnp", name: "The New Paper", region: "sg", credibility: 60, sector: "sg_news" },
  { id: "pub-zb", name: "Zaobao", region: "sg", credibility: 80, sector: "sg_news" },
  // International
  { id: "pub-reuters", name: "Reuters", region: "international", credibility: 92, sector: "international" },
  { id: "pub-bbc", name: "BBC", region: "international", credibility: 87, sector: "international" },
  { id: "pub-ap", name: "AP News", region: "international", credibility: 90, sector: "international" },
  { id: "pub-nyt", name: "New York Times", region: "international", credibility: 78, sector: "international" },
  { id: "pub-cnn", name: "CNN", region: "international", credibility: 62, sector: "international" },
  { id: "pub-guardian", name: "The Guardian", region: "international", credibility: 75, sector: "politics_opinion" },
  { id: "pub-alj", name: "Al Jazeera", region: "international", credibility: 70, sector: "politics_opinion" },
  { id: "pub-fox", name: "Fox News", region: "international", credibility: 40, sector: "politics_opinion" },
  { id: "pub-scmp", name: "SCMP", region: "international", credibility: 68, sector: "politics_opinion" },
  { id: "pub-nature", name: "Nature", region: "international", credibility: 95, sector: "tech_science" },
  { id: "pub-wired", name: "Wired", region: "international", credibility: 72, sector: "tech_science" },
  { id: "pub-tc", name: "TechCrunch", region: "international", credibility: 68, sector: "tech_science" },
  { id: "pub-sciam", name: "Scientific American", region: "international", credibility: 88, sector: "tech_science" },
];

// ── Source Credibility Map Data ──
export type MapSector =
  | "tech_science"
  | "politics_opinion"
  | "business_finance"
  | "health_wellness"
  | "entertainment"
  | "lifestyle"
  | "environment";

export type MapSectorConfig = {
  label: string;
  color: string;       // bubble fill accent
  bgColor: string;     // sector background tint
};

export const SECTOR_CONFIG: Record<MapSector, MapSectorConfig> = {
  tech_science:      { label: "Technology & Science",  color: "#0D9488", bgColor: "#CCFBF1" },
  politics_opinion:  { label: "Politics & Opinion",    color: "#0D9488", bgColor: "#CCFBF1" },
  business_finance:  { label: "Business & Finance",    color: "#0D9488", bgColor: "#CCFBF1" },
  health_wellness:   { label: "Health & Wellness",     color: "#0D9488", bgColor: "#CCFBF1" },
  entertainment:     { label: "Entertainment",         color: "#C2724A", bgColor: "#FEF3C7" },
  lifestyle:         { label: "Lifestyle",             color: "#0D9488", bgColor: "#CCFBF1" },
  environment:       { label: "Environment",           color: "#0D9488", bgColor: "#CCFBF1" },
};

export type MapPublisher = {
  id: string;
  name: string;
  shortName: string;
  credibility: number; // 0-100 (negative = low trust shown as is)
  sector: MapSector;
};

export const MAP_PUBLISHERS: MapPublisher[] = [
  // Technology & Science
  { id: "m-reuters",   name: "Reuters",               shortName: "Reuters",   credibility: 94, sector: "tech_science" },
  { id: "m-apnews",    name: "AP News",                shortName: "AP News",   credibility: 91, sector: "tech_science" },
  { id: "m-bbc",       name: "BBC",                    shortName: "BBC",       credibility: 88, sector: "tech_science" },
  { id: "m-npr",       name: "NPR",                    shortName: "NPR",       credibility: 43, sector: "tech_science" },
  { id: "m-wired",     name: "Wired",                  shortName: "Wired",     credibility: 82, sector: "tech_science" },
  { id: "m-verge",     name: "The Verge",              shortName: "Verge",     credibility: 85, sector: "tech_science" },
  { id: "m-tc",        name: "TechCrunch",             shortName: "TC",        credibility: 26, sector: "tech_science" },
  { id: "m-ars",       name: "Ars Technica",           shortName: "Ars",       credibility: 80, sector: "tech_science" },
  { id: "m-cnet",      name: "CNET",                   shortName: "CNET",      credibility: 81, sector: "tech_science" },
  { id: "m-sciam",     name: "Scientific American",    shortName: "SciAm",     credibility: 88, sector: "tech_science" },
  { id: "m-mit",       name: "MIT Tech Review",        shortName: "MIT",       credibility: 87, sector: "tech_science" },
  { id: "m-zdnet",     name: "ZDNet",                  shortName: "ZDNet",     credibility: 75, sector: "tech_science" },
  { id: "m-engadget",  name: "Engadget",               shortName: "Engd.",     credibility: 38, sector: "tech_science" },
  { id: "m-gizmodo",   name: "Gizmodo",                shortName: "Glz.",      credibility: 33, sector: "tech_science" },
  { id: "m-tnw",       name: "The Next Web",           shortName: "TNW",       credibility: 46, sector: "tech_science" },
  { id: "m-nature",    name: "Nature",                 shortName: "Nat.",      credibility: 41, sector: "tech_science" },

  // Politics & Opinion
  { id: "m-straitstimes", name: "Straits Times",       shortName: "Straits T.", credibility: 29, sector: "politics_opinion" },
  { id: "m-guardian",  name: "The Guardian",           shortName: "Guardian",  credibility: 77, sector: "politics_opinion" },
  { id: "m-aljazeera", name: "Al Jazeera",             shortName: "Al Jaz.",   credibility: 71, sector: "politics_opinion" },
  { id: "m-fox",       name: "Fox News",               shortName: "Fox",       credibility: 22, sector: "politics_opinion" },
  { id: "m-cnn",       name: "CNN",                    shortName: "CNN",       credibility: 41, sector: "politics_opinion" },
  { id: "m-scmp",      name: "SCMP",                   shortName: "SCMP",      credibility: 30, sector: "politics_opinion" },
  { id: "m-msn",       name: "MSN News",               shortName: "MSN",       credibility: 29, sector: "politics_opinion" },
  { id: "m-politico",  name: "Politico",               shortName: "Pol.",      credibility: 23, sector: "politics_opinion" },
  { id: "m-rt",        name: "RT",                     shortName: "RT",        credibility: 18, sector: "politics_opinion" },

  // Business & Finance
  { id: "m-bloomberg", name: "Bloomberg",              shortName: "Bloom.",    credibility: 91, sector: "business_finance" },
  { id: "m-wsj",       name: "Wall Street Journal",    shortName: "WSJ",       credibility: 48, sector: "business_finance" },
  { id: "m-ft",        name: "Financial Times",        shortName: "FT",        credibility: 86, sector: "business_finance" },
  { id: "m-forbes",    name: "Forbes",                 shortName: "Forbes",    credibility: 82, sector: "business_finance" },
  { id: "m-economist", name: "The Economist",          shortName: "Econ.",     credibility: 73, sector: "business_finance" },
  { id: "m-cnbc",      name: "CNBC",                   shortName: "CNBC",      credibility: 44, sector: "business_finance" },
  { id: "m-nikkei",    name: "Nikkei",                 shortName: "Nik.",      credibility: 72, sector: "business_finance" },
  { id: "m-inc",       name: "Inc. Magazine",          shortName: "Inc.",      credibility: 58, sector: "business_finance" },

  // Health & Wellness
  { id: "m-who",       name: "WHO",                    shortName: "WHO",       credibility: 92, sector: "health_wellness" },
  { id: "m-webmd",     name: "WebMD",                  shortName: "WebMD",     credibility: 88, sector: "health_wellness" },
  { id: "m-mayo",      name: "Mayo Clinic",            shortName: "Mayo",      credibility: 90, sector: "health_wellness" },
  { id: "m-healthline",name: "Healthline",             shortName: "H.Line",    credibility: 91, sector: "health_wellness" },
  { id: "m-nih",       name: "NIH",                    shortName: "NIH",       credibility: 95, sector: "health_wellness" },
  { id: "m-mint",      name: "Mint Health",            shortName: "MINT",      credibility: 64, sector: "health_wellness" },
  { id: "m-lancet",    name: "The Lancet",             shortName: "Lancet",    credibility: 91, sector: "health_wellness" },
  { id: "m-draxe",     name: "Dr. Axe",                shortName: "Dr.Ax",     credibility: 27, sector: "health_wellness" },
  { id: "m-neim",      name: "NEIM",                   shortName: "NEIM",      credibility: 91, sector: "health_wellness" },
  { id: "m-cdc",       name: "CDC",                    shortName: "CDC",       credibility: 88, sector: "health_wellness" },

  // Entertainment
  { id: "m-variety",   name: "Variety",                shortName: "Variety",   credibility: 84, sector: "entertainment" },
  { id: "m-thr",       name: "The Hollywood Reporter", shortName: "THR",       credibility: 85, sector: "entertainment" },
  { id: "m-ew",        name: "Entertainment Weekly",   shortName: "EW",        credibility: 76, sector: "entertainment" },
  { id: "m-tmz",       name: "TMZ",                    shortName: "TMZ",       credibility: 39, sector: "entertainment" },
  { id: "m-buzzfeed",  name: "BuzzFeed",               shortName: "Buzz",      credibility: 28, sector: "entertainment" },
  { id: "m-ign",       name: "IGN",                    shortName: "IGN",       credibility: 76, sector: "entertainment" },
  { id: "m-people",    name: "People",                 shortName: "People",    credibility: 65, sector: "entertainment" },
  { id: "m-vulture",   name: "Vulture",                shortName: "Vultr",     credibility: 9,  sector: "entertainment" },
  { id: "m-el",        name: "Entertainment Tonight",  shortName: "ET",        credibility: 31, sector: "entertainment" },
  { id: "m-polygon",   name: "Polygon",                shortName: "Polyg.",    credibility: 74, sector: "entertainment" },
  { id: "m-av",        name: "The A.V. Club",          shortName: "AV",        credibility: 74, sector: "entertainment" },
  { id: "m-db",        name: "Deadline",               shortName: "D8",        credibility: 79, sector: "entertainment" },

  // Lifestyle
  { id: "m-vogue",     name: "Vogue",                  shortName: "Vogue",     credibility: 81, sector: "lifestyle" },
  { id: "m-gq",        name: "GQ",                     shortName: "GQ",        credibility: 55, sector: "lifestyle" },
  { id: "m-elle",      name: "Elle",                   shortName: "Elle",      credibility: 77, sector: "lifestyle" },
  { id: "m-esquire",   name: "Esquire",                shortName: "Esqr",      credibility: 49, sector: "lifestyle" },
  { id: "m-hbazaar",   name: "Harper's Bazaar",        shortName: "H.Bz",      credibility: 67, sector: "lifestyle" },
  { id: "m-tatler",    name: "Tatler",                 shortName: "Tat.",      credibility: 62, sector: "lifestyle" },
  { id: "m-canoo",     name: "Condé Nast",             shortName: "Cano.",     credibility: 52, sector: "lifestyle" },
  { id: "m-instyle",   name: "InStyle",                shortName: "InSl.",     credibility: 61, sector: "lifestyle" },

  // Environment
  { id: "m-natgeo",    name: "National Geographic",    shortName: "Nat Geo",   credibility: 89, sector: "environment" },
  { id: "m-dmail",     name: "Daily Mail",             shortName: "D.Mail",    credibility: 38, sector: "environment" },
  { id: "m-esci",      name: "Earth Science",          shortName: "E.Sci",     credibility: 84, sector: "environment" },
  { id: "m-grnpeace",  name: "Greenpeace",             shortName: "GrPce",     credibility: 47, sector: "environment" },
  { id: "m-cnn-env",   name: "CNN Climate",            shortName: "CNN",       credibility: 76, sector: "environment" },
];

// ── Languages ──
export type Language = {
  code: string;
  name: string;
  nativeName: string;
  flag: string;
};

export const LANGUAGES: Language[] = [
  { code: "en", name: "English", nativeName: "English", flag: "\uD83C\uDDEC\uD83C\uDDE7" },
  { code: "zh", name: "Chinese", nativeName: "\u4E2D\u6587", flag: "\uD83C\uDDE8\uD83C\uDDF3" },
  { code: "ms", name: "Malay", nativeName: "Bahasa Melayu", flag: "\uD83C\uDDF2\uD83C\uDDFE" },
  { code: "ta", name: "Tamil", nativeName: "\u0BA4\u0BAE\u0BBF\u0BB4\u0BCD", flag: "\uD83C\uDDEE\uD83C\uDDF3" },
  { code: "ja", name: "Japanese", nativeName: "\u65E5\u672C\u8A9E", flag: "\uD83C\uDDEF\uD83C\uDDF5" },
  { code: "ko", name: "Korean", nativeName: "\uD55C\uAD6D\uC5B4", flag: "\uD83C\uDDF0\uD83C\uDDF7" },
  { code: "hi", name: "Hindi", nativeName: "\u0939\u093F\u0928\u094D\u0926\u0940", flag: "\uD83C\uDDEE\uD83C\uDDF3" },
];

// ── Articles ──
const now = new Date();
const hoursFromNow = (h: number) => new Date(now.getTime() + h * 3600000).toISOString();
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600000).toISOString();

export const ARTICLES: Article[] = [
  {
    article_id: "a1000000-0000-0000-0000-000000000001",
    headline: "Federal Reserve Signals Potential Rate Cut Amid Cooling Inflation Data",
    article_text: `The Federal Reserve on Wednesday signaled that it may be nearing a pivot in its monetary policy stance, as recent inflation data has shown consistent signs of cooling. Chair Jerome Powell, speaking at a press conference following the central bank's latest policy meeting, noted that "the data over recent months has been encouraging" and that "we are approaching a point where adjustments may be appropriate."

The consumer price index (CPI) for February came in at 2.4% year-over-year, the lowest reading in nearly three years and well below the peak of 9.1% recorded in June 2022. Core inflation, which strips out volatile food and energy prices, also showed improvement at 2.8%.

Markets reacted swiftly to the news, with the S&P 500 climbing 1.2% in afternoon trading and Treasury yields falling across the curve. The 10-year yield dropped 8 basis points to 3.92%, its lowest level since early January.

Economists at Goldman Sachs and JPMorgan both updated their forecasts, now predicting the first rate cut could come as early as June. "The Fed has clearly shifted its tone," said Sarah Mitchell, chief economist at Goldman Sachs. "They're no longer asking if they should cut, but when."

However, not all policymakers are convinced. Two regional Fed presidents dissented from the statement, arguing that inflation remains too sticky in the services sector. Housing costs, in particular, continue to run above the Fed's comfort zone.

The labor market also presents a mixed picture. While unemployment remains historically low at 3.7%, job growth has slowed to an average of 150,000 per month over the past quarter, down from 250,000 a year ago. Wage growth has also moderated to 3.5% annually.

The next key data point will be the March jobs report, due out in two weeks. A weaker-than-expected reading could cement expectations for a June cut, while a strong report might push the timeline back to September.`,
    source_id: "s1000000-0000-0000-0000-000000000001",
    topic: "finance",
    image_url: "/images/finance-fed.jpg",
    published_date: hoursAgo(1),
  },
  {
    article_id: "a2000000-0000-0000-0000-000000000002",
    headline: "Scientists Discover high-water at the bottom of the ocean which may change our understanding of climate change",
    article_text: `An international team of marine scientists has announced the discovery of vast reservoirs of heated water deep beneath the Atlantic Ocean floor, a finding that could significantly alter our understanding of global climate patterns and ocean circulation.

The research, published today in the journal Nature Geoscience, details how advanced sonar mapping and deep-sea drilling revealed pockets of geothermally heated water at depths exceeding 4,000 meters. These reservoirs, some spanning hundreds of square kilometers, maintain temperatures between 15-25 degrees Celsius — far warmer than the near-freezing conditions typically found at such depths.

"This is genuinely unprecedented," said Dr. Elena Vasquez, lead author and oceanographer at the Woods Hole Oceanographic Institution. "We've known about hydrothermal vents for decades, but these are something entirely different. These are stable, massive bodies of warm water that appear to have existed for millennia."

The discovery was made during a three-year survey of the Mid-Atlantic Ridge using the research vessel RV Atlantis. The team deployed autonomous underwater vehicles (AUVs) equipped with high-resolution thermal sensors that detected anomalous temperature readings across a 500-kilometer stretch of the ocean floor.

Preliminary analysis suggests these warm water reservoirs may be influencing deep ocean currents more significantly than previously modeled. The Atlantic Meridional Overturning Circulation (AMOC), which plays a critical role in regulating European and North American climates, could be more resilient — or more vulnerable — than current models predict, depending on how these reservoirs interact with existing circulation patterns.

The implications for climate science are substantial. Current climate models do not account for these deep-water heat sources, which could mean that projections for sea-level rise, ocean acidification, and weather pattern changes may need revision.

Critics, however, urge caution. Dr. James Chen of MIT's Department of Earth Sciences noted that "one survey, however impressive, is not sufficient to overturn decades of oceanographic modeling. We need independent verification and a much longer observational record."

The research team plans to return to the site in April for a more comprehensive survey, deploying permanent monitoring equipment that will track temperature, salinity, and current patterns over the next five years.`,
    source_id: "s3000000-0000-0000-0000-000000000003",
    topic: "science",
    image_url: "/images/science-ocean.jpg",
    published_date: hoursAgo(2),
  },
  {
    article_id: "a3000000-0000-0000-0000-000000000003",
    headline: "AI-Generated Deepfakes Used in Southeast Asian Election Campaigns Spark Global Concern",
    article_text: `Multiple Southeast Asian nations are grappling with an unprecedented wave of AI-generated deepfake content being deployed in election campaigns, raising urgent questions about the integrity of democratic processes in the digital age.

In the Philippines, Indonesia, and Thailand, political operatives have been caught distributing hyper-realistic video content showing opposition candidates making inflammatory statements they never actually made. The sophistication of these deepfakes has improved dramatically, with detection tools struggling to keep pace.

"We're seeing deepfakes that fool even trained analysts on first viewing," said Dr. Rina Tanaka, head of the Digital Forensics Lab at the National University of Singapore. "The technology has crossed a threshold where the average voter simply cannot distinguish real from fake."

The Philippine Commission on Elections reported over 200 verified deepfake incidents in the past month alone, a tenfold increase from the previous election cycle. In one particularly damaging case, a fabricated video of a senatorial candidate appeared to show them accepting a bribe. The video circulated for three days on social media before it was debunked, by which point it had been viewed over 12 million times.

Tech companies are under mounting pressure to act. Meta, which owns Facebook — the dominant social media platform in the region — announced an emergency deployment of its deepfake detection AI across Philippine and Indonesian feeds. Google's YouTube has similarly expanded its content moderation teams in Southeast Asia.

However, the challenge extends beyond social media. Deepfake content is being distributed through encrypted messaging apps like Telegram and WhatsApp, where content moderation is technically impossible without compromising end-to-end encryption.

International observers from the United Nations and the International Foundation for Electoral Systems (IFES) have called for urgent multilateral action. "This is not a regional problem," said UN Special Rapporteur on Freedom of Expression Irene Khan. "What we're seeing in Southeast Asia is a preview of what every democracy will face."

Several countries are now fast-tracking legislation to criminalize the creation and distribution of political deepfakes, though free speech advocates warn such laws could be weaponized against legitimate political satire and commentary.`,
    source_id: "s6000000-0000-0000-0000-000000000006",
    topic: "technology",
    image_url: "/images/tech-deepfake.jpg",
    published_date: hoursAgo(1.5),
  },
  {
    article_id: "a4000000-0000-0000-0000-000000000004",
    headline: "New Miracle Supplement Claims to Reverse Aging by 20 Years, Doctors Skeptical",
    article_text: `A startup based in Silicon Valley claims to have developed a dietary supplement that can reverse biological aging by up to 20 years, sparking intense debate in the medical community and drawing scrutiny from federal regulators.

Revitacel Labs, founded by former tech entrepreneur Marcus Webb, announced the results of what it calls a "groundbreaking" clinical trial showing that participants who took their proprietary supplement for six months showed significant improvements in biomarkers associated with aging.

"Our data shows an average reduction of 18 years in biological age as measured by epigenetic clocks," Webb said at a press event in San Francisco. "This is the most significant advancement in longevity science in human history."

The supplement, branded as "ChronoReverse," contains a proprietary blend of ingredients including NMN (nicotinamide mononucleotide), resveratrol, spermidine, and what the company describes as a "novel peptide complex" derived from deep-sea organisms.

However, the scientific community has responded with significant skepticism. The trial involved only 47 participants, had no placebo control group, and was funded entirely by Revitacel Labs itself. The results have not been published in a peer-reviewed journal.

"This has all the hallmarks of pseudoscience dressed up in legitimate-sounding language," said Dr. Patricia Nguyen, a gerontologist at Johns Hopkins University. "A sample size of 47 with no control group tells you nothing. Epigenetic clocks are also highly variable and can be influenced by short-term lifestyle changes like diet and exercise."

The FDA has issued a warning letter to Revitacel Labs, noting that the company's marketing materials make medical claims that have not been evaluated or approved. The agency emphasized that dietary supplements cannot legally claim to treat, cure, or prevent any disease.

Despite the criticism, ChronoReverse has already generated over $12 million in pre-orders, driven largely by influencer marketing campaigns on social media platforms. The product is priced at $299 for a 30-day supply.`,
    source_id: "s5000000-0000-0000-0000-000000000005",
    topic: "health",
    image_url: "/images/health-supplement.jpg",
    published_date: hoursAgo(3),
  },
  {
    article_id: "a5000000-0000-0000-0000-000000000005",
    headline: "G7 Leaders Announce Landmark Trade Agreement Targeting Supply Chain Resilience",
    article_text: `Leaders of the Group of Seven (G7) nations have agreed to a sweeping new trade framework designed to reduce dependency on any single country for critical goods, marking a significant shift in global economic strategy.

The agreement, reached during a summit in Berlin, establishes shared standards for supply chain transparency, creates a joint strategic reserve system for critical minerals, and introduces coordinated tariff structures aimed at diversifying manufacturing away from concentrated production hubs.

"The pandemic and recent geopolitical disruptions taught us that concentrated supply chains are a vulnerability, not just an efficiency," said German Chancellor Friedrich Merkel, who hosted the summit. "This agreement ensures that the free world's economic security rests on a broad foundation."

Key provisions of the framework include mandatory supply chain disclosure requirements for companies above a certain revenue threshold, a coordinated $50 billion investment fund for critical mineral extraction and processing in allied nations, and harmonized customs procedures to reduce trade friction among G7 members.

The agreement notably avoids naming any specific country, though analysts widely interpret it as a collective response to over-reliance on Chinese manufacturing. China's Foreign Ministry spokesperson called the deal "a thinly veiled attempt at economic containment" and warned of potential retaliatory measures.

Trade economists have mixed reactions. "This is ambitious but practical," said Dr. Laura Chen of the Peterson Institute for International Economics. "The question is whether G7 nations have the political will to accept the short-term costs of supply chain restructuring."

Industry groups have generally welcomed the framework, though some smaller manufacturers have expressed concern about compliance costs associated with the new transparency requirements.

Implementation is expected to begin in the third quarter of this year, with full compliance required within three years.`,
    source_id: "s4000000-0000-0000-0000-000000000004",
    topic: "politics",
    image_url: "/images/politics-g7.jpg",
    published_date: hoursAgo(0.5),
  },
  {
    article_id: "a6000000-0000-0000-0000-000000000006",
    headline: "Singapore Announces $2 Billion Green Infrastructure Plan, Targets Carbon Neutrality by 2040",
    article_text: `Singapore's Prime Minister announced a comprehensive $2 billion infrastructure package aimed at accelerating the city-state's transition to carbon neutrality, setting an ambitious 2040 target that would make it one of the first nations in Asia to achieve the milestone.

The plan, unveiled during the annual Budget debate in Parliament, includes the deployment of next-generation solar panels across all public housing blocks, the electrification of the entire public bus fleet by 2032, and the construction of Southeast Asia's largest green hydrogen facility on Jurong Island.

"Climate change is an existential threat, and Singapore — as a low-lying island nation — is on the front line," the Prime Minister said. "This is not just environmental policy. This is national survival."

Key allocations include $800 million for building retrofit programs to improve energy efficiency, $500 million for the green hydrogen pilot project, $400 million for expanding the MRT network to reduce car dependency, and $300 million for coastal protection infrastructure including sea walls and tidal barriers.

The announcement also includes a carbon tax increase from the current $25 per tonne to $80 per tonne by 2030, with revenues ring-fenced for green transition support. Businesses will receive transitional assistance through a Green Economy Fund to offset compliance costs.

Environmental groups have cautiously praised the plan while noting that Singapore's position as a major petrochemical refining hub creates inherent contradictions. "The government deserves credit for the ambition, but the elephant in the room is Jurong Island's existing fossil fuel infrastructure," said Rachel Tan of the Singapore Environmental Council.

Regional neighbors are watching closely. Malaysia and Indonesia, both major palm oil and fossil fuel producers, have signaled interest in the green hydrogen aspect of the plan, which could create new cross-border energy trade opportunities.`,
    source_id: "s6000000-0000-0000-0000-000000000006",
    topic: "environment",
    image_url: "/images/environment-singapore.jpg",
    published_date: hoursAgo(2.5),
  },
  {
    article_id: "a7000000-0000-0000-0000-000000000007",
    headline: "Global Tech Stocks Rally as Nvidia Reports Record Quarterly Revenue",
    article_text: `Technology stocks surged worldwide after Nvidia reported record quarterly revenue of $38.2 billion, beating analyst expectations by over 15% and reinforcing the narrative that artificial intelligence spending shows no signs of slowing down.

The chipmaker's stock jumped 12% in after-hours trading, adding nearly $300 billion to its market capitalization in a single session. The ripple effect was felt across global markets, with the Nasdaq Composite rising 2.8% and technology-heavy indices in Asia and Europe posting significant gains.

CEO Jensen Huang attributed the results to "insatiable demand" for the company's data center GPUs, which are the backbone of AI model training infrastructure. Data center revenue alone reached $30.8 billion, up 280% year-over-year.

"We are at the beginning of a new industrial revolution," Huang said on the earnings call. "Every company, every industry, every country is racing to adopt AI, and Nvidia is the platform they're building on."

The results also revealed a broadening customer base beyond the hyperscale cloud providers that have dominated AI spending. Enterprise customers now account for 25% of data center revenue, up from 12% a year ago, suggesting AI adoption is spreading into traditional industries.

However, some analysts warned about the sustainability of such growth rates. "Nvidia's numbers are extraordinary, but the law of large numbers applies," said Mark Sullivan, tech analyst at Bernstein. "At some point, customers will have built out their AI infrastructure and the replacement cycle will normalize."

Supply chain constraints remain a concern, with Huang acknowledging that demand continues to exceed supply for the company's latest Blackwell architecture chips. The company expects to reach supply-demand equilibrium by mid-year.`,
    source_id: "s1000000-0000-0000-0000-000000000001",
    topic: "business",
    image_url: "/images/business-nvidia.jpg",
    published_date: hoursAgo(4),
  },
  {
    article_id: "a8000000-0000-0000-0000-000000000008",
    headline: "Viral Social Media Post Claims 5G Towers Are Causing Mass Bird Deaths — Experts Debunk",
    article_text: `A viral social media post claiming that 5G cellular towers are responsible for mass bird deaths across Europe has been thoroughly debunked by ornithologists and telecommunications experts, though not before being shared millions of times across multiple platforms.

The original post, which appeared on X (formerly Twitter) and quickly spread to Facebook, TikTok, and Telegram, included dramatic footage of dead birds near a cell tower in rural Germany. The post claimed that "5G radiation at 60GHz disrupts birds' navigation systems and causes organ failure."

The video has been viewed over 45 million times across platforms and has been translated into at least 12 languages. Several prominent anti-5G activist accounts amplified the content, and it was picked up by fringe news outlets in multiple countries.

However, investigation by fact-checking organizations and scientists has revealed that the bird deaths were caused by avian influenza (bird flu), which has been sweeping across European bird populations since late 2025. The specific location shown in the video is in a region where German veterinary authorities had already documented significant H5N1 outbreaks.

"There is zero scientific evidence that 5G radiation harms birds," said Dr. Hans Mueller of the Max Planck Institute for Ornithology. "The frequencies used by 5G networks are non-ionizing and far too weak to cause the effects described. This is a classic case of correlation being mistaken for causation — the tower and the dead birds were in proximity, but one did not cause the other."

Telecommunications industry body GSMA noted that the 60GHz frequency cited in the viral post is not even used by current 5G deployments in Europe, which primarily operate on bands between 700MHz and 3.5GHz.

Despite the debunking, the post continues to circulate and has already influenced policy discussions in several local municipalities, with some calling for moratoriums on new tower construction.`,
    source_id: "s2000000-0000-0000-0000-000000000002",
    topic: "trending",
    image_url: "/images/trending-5g.jpg",
    published_date: hoursAgo(1),
  },
  {
    article_id: "a9000000-0000-0000-0000-000000000009",
    headline: "New Study Links Regular Exercise to Significant Cognitive Improvements in Adults",
    article_text: `A comprehensive study published in The Lancet has found that adults who engage in at least 150 minutes of moderate exercise per week show measurable improvements in cognitive function, memory retention, and problem-solving abilities.`,
    source_id: "s4000000-0000-0000-0000-000000000004",
    topic: "health",
    image_url: "/images/health-exercise.jpg",
    published_date: hoursAgo(5),
  },
];

// ── Rounds (market windows) ──
export const ROUNDS: Round[] = [
  {
    round_id: "r1000000-0000-0000-0000-000000000001",
    article_id: "a1000000-0000-0000-0000-000000000001",
    opens_at: hoursAgo(1),
    closes_at: hoursFromNow(2),
    status: "open",
    result: null,
    total_credits_staked: 4250,
    credible_credits: 2800,
    not_credible_credits: 1450,
    tallies: { credible: 1800, mostly_credible: 1000, misleading: 650, not_credible: 500, satire: 300 },
  },
  {
    round_id: "r2000000-0000-0000-0000-000000000002",
    article_id: "a2000000-0000-0000-0000-000000000002",
    opens_at: hoursAgo(2),
    closes_at: hoursFromNow(1),
    status: "open",
    result: null,
    total_credits_staked: 3100,
    credible_credits: 1700,
    not_credible_credits: 1400,
    tallies: { credible: 1200, mostly_credible: 500, misleading: 400, not_credible: 800, satire: 200 },
  },
  {
    round_id: "r3000000-0000-0000-0000-000000000003",
    article_id: "a3000000-0000-0000-0000-000000000003",
    opens_at: hoursAgo(1.5),
    closes_at: hoursFromNow(1.5),
    status: "open",
    result: null,
    total_credits_staked: 5800,
    credible_credits: 2900,
    not_credible_credits: 2900,
    tallies: { credible: 1800, mostly_credible: 1100, misleading: 1200, not_credible: 1400, satire: 300 },
  },
  {
    round_id: "r4000000-0000-0000-0000-000000000004",
    article_id: "a4000000-0000-0000-0000-000000000004",
    opens_at: hoursAgo(3),
    closes_at: hoursFromNow(0.1),
    status: "open",
    result: null,
    total_credits_staked: 7200,
    credible_credits: 2200,
    not_credible_credits: 5000,
    tallies: { credible: 600, mostly_credible: 400, misleading: 2800, not_credible: 2200, satire: 1200 },
  },
  {
    round_id: "r5000000-0000-0000-0000-000000000005",
    article_id: "a5000000-0000-0000-0000-000000000005",
    opens_at: hoursAgo(0.5),
    closes_at: hoursFromNow(2.5),
    status: "open",
    result: null,
    total_credits_staked: 1800,
    credible_credits: 1200,
    not_credible_credits: 600,
    tallies: { credible: 800, mostly_credible: 400, misleading: 200, not_credible: 300, satire: 100 },
  },
  {
    round_id: "r6000000-0000-0000-0000-000000000006",
    article_id: "a6000000-0000-0000-0000-000000000006",
    opens_at: hoursAgo(2.5),
    closes_at: hoursFromNow(0.5),
    status: "open",
    result: null,
    total_credits_staked: 3400,
    credible_credits: 2500,
    not_credible_credits: 900,
    tallies: { credible: 1600, mostly_credible: 900, misleading: 400, not_credible: 300, satire: 200 },
  },
  {
    round_id: "r7000000-0000-0000-0000-000000000007",
    article_id: "a7000000-0000-0000-0000-000000000007",
    opens_at: hoursAgo(6),
    closes_at: hoursAgo(3),
    status: "settled",
    result: "credible",
    total_credits_staked: 6100,
    credible_credits: 4500,
    not_credible_credits: 1600,
    tallies: { credible: 3200, mostly_credible: 1300, misleading: 600, not_credible: 700, satire: 300 },
  },
  {
    round_id: "r8000000-0000-0000-0000-000000000008",
    article_id: "a8000000-0000-0000-0000-000000000008",
    opens_at: hoursAgo(5),
    closes_at: hoursAgo(2),
    status: "settled",
    result: "not_credible",
    total_credits_staked: 8900,
    credible_credits: 3200,
    not_credible_credits: 5700,
    tallies: { credible: 1200, mostly_credible: 800, misleading: 2400, not_credible: 3300, satire: 1200 },
  },
  {
    round_id: "r9000000-0000-0000-0000-000000000009",
    article_id: "a9000000-0000-0000-0000-000000000009",
    opens_at: hoursAgo(8),
    closes_at: hoursAgo(5),
    status: "settled",
    result: "credible",
    total_credits_staked: 2200,
    credible_credits: 1800,
    not_credible_credits: 400,
    tallies: { credible: 1200, mostly_credible: 600, misleading: 200, not_credible: 150, satire: 50 },
  },
];

// ── User's past votes (for settled rounds) ──
export const USER_VOTES: Vote[] = [
  {
    vote_id: "v1000000-0000-0000-0000-000000000001",
    round_id: "r7000000-0000-0000-0000-000000000007",
    article_id: "a7000000-0000-0000-0000-000000000007",
    user_id: "u1000000-0000-0000-0000-000000000001",
    vote_choice: "credible",
    credits_staked: 100,
    payout_received: 165,
    is_correct: true,
    voted_at: hoursAgo(5),
  },
  {
    vote_id: "v2000000-0000-0000-0000-000000000002",
    round_id: "r8000000-0000-0000-0000-000000000008",
    article_id: "a8000000-0000-0000-0000-000000000008",
    user_id: "u1000000-0000-0000-0000-000000000001",
    vote_choice: "credible",
    credits_staked: 50,
    payout_received: 0,
    is_correct: false,
    voted_at: hoursAgo(4),
  },
  {
    vote_id: "v3000000-0000-0000-0000-000000000003",
    round_id: "r9000000-0000-0000-0000-000000000009",
    article_id: "a9000000-0000-0000-0000-000000000009",
    user_id: "u1000000-0000-0000-0000-000000000001",
    vote_choice: "credible",
    credits_staked: 10,
    payout_received: 37,
    is_correct: true,
    voted_at: hoursAgo(7),
  },
];

// ── Credit transactions ──
export const TRANSACTIONS: CreditTransaction[] = [
  {
    tx_id: "t1000000-0000-0000-0000-000000000001",
    user_id: "u1000000-0000-0000-0000-000000000001",
    amount: 100,
    balance_after: 100,
    reason: "SIGNUP_BONUS",
    round_id: null,
    created_at: hoursAgo(48),
  },
  {
    tx_id: "t2000000-0000-0000-0000-000000000002",
    user_id: "u1000000-0000-0000-0000-000000000001",
    amount: -50,
    balance_after: 50,
    reason: "STAKE",
    round_id: "r7000000-0000-0000-0000-000000000007",
    created_at: hoursAgo(5),
  },
  {
    tx_id: "t3000000-0000-0000-0000-000000000003",
    user_id: "u1000000-0000-0000-0000-000000000001",
    amount: 68,
    balance_after: 118,
    reason: "WIN",
    round_id: "r7000000-0000-0000-0000-000000000007",
    created_at: hoursAgo(3),
  },
  {
    tx_id: "t4000000-0000-0000-0000-000000000004",
    user_id: "u1000000-0000-0000-0000-000000000001",
    amount: -30,
    balance_after: 88,
    reason: "STAKE",
    round_id: "r8000000-0000-0000-0000-000000000008",
    created_at: hoursAgo(4),
  },
  {
    tx_id: "t5000000-0000-0000-0000-000000000005",
    user_id: "u1000000-0000-0000-0000-000000000001",
    amount: -30,
    balance_after: 58,
    reason: "LOSE",
    round_id: "r8000000-0000-0000-0000-000000000008",
    created_at: hoursAgo(2),
  },
];

// ── Current user ──
export const CURRENT_USER: User = {
  user_id: "u1000000-0000-0000-0000-000000000001",
  username: "truthseeker42",
  email: "demo@truthstake.app",
  credits: 450,
  topics: ["finance", "technology", "politics", "science"],
  publishers: [
    "s1000000-0000-0000-0000-000000000001",
    "s3000000-0000-0000-0000-000000000003",
    "s6000000-0000-0000-0000-000000000006",
  ],
};

export function getArticle(id: string): Article | undefined {
  return ARTICLES.find((a) => a.article_id === id);
}

export function getRound(id: string): Round | undefined {
  return ROUNDS.find((r) => r.round_id === id);
}

export function getRoundForArticle(articleId: string): Round | undefined {
  return ROUNDS.find((r) => r.article_id === articleId);
}

export function getSource(id: string): Source | undefined {
  return SOURCES.find((s) => s.source_id === id);
}

export function getActiveRounds(): Round[] {
  return ROUNDS.filter((r) => r.status === "open");
}

export function getSettledRounds(): Round[] {
  return ROUNDS.filter((r) => r.status === "settled");
}

export function getUserVote(roundId: string): Vote | undefined {
  return USER_VOTES.find((v) => v.round_id === roundId);
}

// ── Community comments ──
export const COMMENTS: Comment[] = [
  {
    comment_id: "c1000000-0000-0000-0000-000000000001",
    article_id: "a1000000-0000-0000-0000-000000000001",
    user_id: "u2000000-0000-0000-0000-000000000002",
    username: "macro_watcher",
    content: "The CPI data is solid but the services sector inflation is still sticky. I'm leaning mostly credible but the headline oversells the pivot.",
    upvotes: 24,
    created_at: hoursAgo(0.5),
  },
  {
    comment_id: "c2000000-0000-0000-0000-000000000002",
    article_id: "a1000000-0000-0000-0000-000000000001",
    user_id: "u3000000-0000-0000-0000-000000000003",
    username: "bond_trader_99",
    content: "Two dissenters is a big deal. The market is front-running a cut that might not happen until September.",
    upvotes: 18,
    created_at: hoursAgo(0.3),
  },
  {
    comment_id: "c3000000-0000-0000-0000-000000000003",
    article_id: "a3000000-0000-0000-0000-000000000003",
    user_id: "u4000000-0000-0000-0000-000000000004",
    username: "sg_digital",
    content: "I've seen these deepfakes firsthand. The quality is terrifying. This article is credible but the scale might even be understated.",
    upvotes: 31,
    created_at: hoursAgo(1),
  },
  {
    comment_id: "c4000000-0000-0000-0000-000000000004",
    article_id: "a4000000-0000-0000-0000-000000000004",
    user_id: "u5000000-0000-0000-0000-000000000005",
    username: "skeptic_md",
    content: "47 participants, no control group, funded by the company itself? This is textbook misleading pseudoscience marketing.",
    upvotes: 42,
    created_at: hoursAgo(2),
  },
  {
    comment_id: "c5000000-0000-0000-0000-000000000005",
    article_id: "a4000000-0000-0000-0000-000000000004",
    user_id: "u6000000-0000-0000-0000-000000000006",
    username: "longevity_fan",
    content: "NMN has real science behind it though. The article is sensationalized but the underlying compounds aren't fake.",
    upvotes: 8,
    created_at: hoursAgo(1.5),
  },
  {
    comment_id: "c6000000-0000-0000-0000-000000000006",
    article_id: "a5000000-0000-0000-0000-000000000005",
    user_id: "u7000000-0000-0000-0000-000000000007",
    username: "trade_policy_nerd",
    content: "The $50B investment fund is the real story here. If G7 actually follows through, this reshapes global supply chains for a decade.",
    upvotes: 15,
    created_at: hoursAgo(0.2),
  },
  {
    comment_id: "c7000000-0000-0000-0000-000000000007",
    article_id: "a2000000-0000-0000-0000-000000000002",
    user_id: "u8000000-0000-0000-0000-000000000008",
    username: "ocean_researcher",
    content: "Woods Hole is extremely reputable. But one survey isn't enough to rewrite AMOC models. Credible reporting on preliminary findings.",
    upvotes: 27,
    created_at: hoursAgo(1.2),
  },
  {
    comment_id: "c8000000-0000-0000-0000-000000000008",
    article_id: "a8000000-0000-0000-0000-000000000008",
    user_id: "u9000000-0000-0000-0000-000000000009",
    username: "debunk_king",
    content: "60GHz isn't even used in European 5G. This is classic misinformation. Easy not credible.",
    upvotes: 56,
    created_at: hoursAgo(0.8),
  },
];

export function getCommentsForArticle(articleId: string): Comment[] {
  return COMMENTS.filter((c) => c.article_id === articleId).sort(
    (a, b) => b.upvotes - a.upvotes
  );
}

export function getRecentComments(limit: number = 5): Comment[] {
  return [...COMMENTS]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, limit);
}

export function getArticlesForTopic(topic: Topic): Article[] {
  if (topic === "trending") return ARTICLES.slice(0, 4);
  if (topic === "breaking") return ARTICLES.filter((a) => {
    const round = getRoundForArticle(a.article_id);
    return round?.status === "open" && new Date(round.closes_at).getTime() - Date.now() < 3600000;
  });
  if (topic === "news") return ARTICLES;
  return ARTICLES.filter((a) => a.topic === topic);
}
