# Implementation Plan: Vote, Results, Portfolio Pages

## Page 4: Vote (`/vote`)

### Overview
After reading an article, the user is directed to a canvas-like page. An animated diagram reveals the article's source network, allows source inspection, and provides a voting interface.

### Entry Animation (GSAP Timeline)
1. **3 source circles** pop up sequentially with scale + fade animation
2. **Lines draw** between the 3 circles, connecting them like a network diagram
3. **Labels reveal** inside each circle (Main Source, Source 2, Source 3)
4. **4th circle** ("Vote for current source") appears separately below — **no line links** to the other 3

### Components

#### `SourceDiagram`
- SVG-based canvas displaying 4 circles and 3 connecting lines
- Circle layout: triangle formation for 3 sources, vote circle below
- **Main Source** — the article's primary publisher (hidden identity during voting)
- **Source 2** — first back-source cited by the article
- **Source 3** — second back-source cited by the article
- **Vote circle** — standalone, no connecting lines, labeled "Vote for current source"
- Circles are **selectable** (tap/click)
- Selected circle gets a visible active state (glow, ring, etc.)
- Non-selected circles dim when one is selected
- Tapping the same circle again deselects it

#### `SourcePanel` (appears below diagram when a source circle is selected)
- **Pill tab bar** with 2 tabs: **Graph** | **Credibility**
- Slides/fades in when a source is selected, hides when deselected

##### Tab 1: Graph
- **Past Results Chart**
  - Bar chart or similar visualization
  - Shows community voting history for articles from this source
  - X-axis: time periods (months)
  - Y-axis: count of votes
  - Two series: correct votes vs incorrect votes
  - Purpose: let the user see how reliably the community has judged this source before
- **Comment Section** (below the chart)
  - Threaded comments for this specific article
  - Each comment shows: avatar/initial, username, timestamp, content, upvote count
  - Reply support (indented under parent comment)
  - Upvote button per comment
  - Reply button per comment

##### Tab 2: Credibility
- **Publisher-focused** — all data here is about the publisher/source itself, not the current article
- **Credibility Score** — large headline number (percentage)
- **Credibility Over Time Chart**
  - Line or area chart
  - X-axis: time periods (months)
  - Y-axis: credibility score (0-100%)
  - Shows trend of how the publisher's credibility rating has changed
- **Publisher Metadata**
  - Domain name
  - Sector/category (e.g., Technology, Finance, Politics)
  - Total rounds featured
  - Overall verdict (credible / low credibility)
  - Any other relevant publisher info that helps the user make an informed vote

#### `VotePanel` (appears when Vote circle is tapped)
- Bottom sheet / modal overlay
- Shows current round odds: % credible vs % not credible (visua/l bar)
- Total pool size
- Two vote buttons: **Credible** | **Not Credible**
- Stake amount input with increment/decrement controls
- Quick-select preset amounts (e.g., 10, 25, 50, 100)
- Current credit balance display
- Confirm button (disabled until a side is selected)
- Success state after staking (confirmation message, option to dismiss)

#### `CountdownTimer`
- Shows remaining time in the current round (h:m:s)
- Updates every second
- Displays "Closed" when round ends

#### Article Header
- Article headline (from the article the user just read)
- Round status badge (live indicator + countdown)
- Total credits staked in the pool

---

## Page 5: Results (`/results`)

### Overview
Displays resolved round outcomes. Three pill tabs allow filtering by different dimensions.

### Components

#### Top-Level Pill Tab Bar
Three tabs: **Round** | **Publisher** | **Sector**

#### Tab 1: Round
- **Section 1: "Your Results"**
  - Lists rounds the user participated in (voted + staked)
  - Each result card shows:
    - Article headline
    - Source name (revealed post-settlement)
    - Sector tag
    - Round result: Credible or Not Credible (colored badge)
    - User's vote choice
    - User's stake amount
    - User's payout (profit or loss)
    - Win/Loss indicator
    - Time since closed
- **Section 2: "Other Rounds"**
  - Lists resolved rounds the user did NOT participate in
  - Same card format but without user vote/stake/payout info
  - Shows: headline, source, sector, result, total pool size, vote split %

#### Tab 2: Publisher
- **Filter chips row** (horizontally scrollable)
  - Options: All, [each publisher name]
  - Default selection: **All**
  - Single-select — tapping a chip filters the list below
- **Filtered results list**
  - Shows ALL resolved results ever (not just user's)
  - Filtered by selected publisher
  - Same result card format as the Round tab
  - Empty state message when no results match

#### Tab 3: Sector
- **Filter chips row** (horizontally scrollable)
  - Options: All, Politics, Finance, Technology, Science, General News, etc.
  - Default selection: **All**
  - Single-select filter
- **Filtered results list**
  - Same as Publisher tab but filtered by sector
  - Same card format
  - Empty state message when no results match

#### `ResultCard` (shared component)
- Article headline
- Source name badge
- Sector badge
- Result badge (Credible / Not Credible) with color coding
- Time since closed
- If user participated: vote choice, stake, payout, win/loss indicator
- If user did not participate: total pool size, vote split percentage

#### `FilterChips` (shared component)
- Horizontal scrollable row of pill-shaped buttons
- Single-select behavior
- Active chip has distinct visual state
- Used by both Publisher and Sector tabs

---

## Page 6: Portfolio (`/portfolio`)

### Overview
Personal dashboard showing the user's performance statistics and complete betting history.

### Components

#### Profile Header
- User avatar (initial-based)
- Username
- Join date

#### Credit Balance Card
- Large prominent credit balance number
- Net profit/loss indicator with direction arrow

#### P&L Chart
- Area or line chart showing cumulative profit & loss over time
- X-axis: days or time periods
- Y-axis: credit value
- Filled area under the line for visual weight

#### Stats Grid
- Grid of stat cards (2 columns), each showing:
  - **Win Rate** — percentage of correct votes
  - **Total Bets** — number of rounds participated in
  - **Wins / Losses** — count of each
  - **Current Streak** — consecutive correct votes
  - **Total Staked** — lifetime credits wagered
  - **Best Streak** — highest consecutive wins ever

#### `StatCard` (shared component)
- Icon
- Label (small, muted)
- Value (large, bold)
- Optional accent color for the value

#### Bet History List
- Header with count of total bets
- Scrollable list of all past bets, most recent first
- Each bet card shows:
  - **Win/Loss indicator** (icon + color)
  - **Article headline** (truncated if long)
  - **Vote choice** (Credible / Not Credible) as colored pill
  - **Source name**
  - **Time ago**
  - **Stake amount** (debit)
  - **Payout amount** (credit, or 0 if lost)

#### `BetCard` (shared component)
- Compact row layout
- Left: win/loss directional icon
- Center: headline + metadata (vote, source, time)
- Right: stake and payout numbers

---

## Shared Data Requirements (hardcoded mock data for now)

| Data | Used By |
|---|---|
| Sources (name, domain, sector, credibility %) | Vote, Results |
| Current article (headline, back-sources) | Vote |
| Current round (status, pool size, odds, closes_at) | Vote |
| Source voting history (correct/incorrect per month) | Vote (Graph tab) |
| Publisher credibility over time (score per month) | Vote (Credibility tab) |
| Comments (threaded, with upvotes) | Vote (Graph tab) |
| Resolved round results (headline, source, result, user vote, payout) | Results |
| Publisher filter options | Results |
| Sector filter options | Results |
| User profile (credits, win rate, streak, etc.) | Portfolio, Vote |
| Bet history (vote, stake, payout, outcome per bet) | Portfolio |
| Cumulative P&L over time | Portfolio |
