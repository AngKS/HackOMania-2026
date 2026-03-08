---
name: truthstake-ui
description: Design and implement premium dark-mode UI for TruthStake, an educational news credibility platform with prediction-market mechanics. Use this when building onboarding, market dashboards, blind article views, staking flows, comments, source visualization, wallet/profile, and admin analytics.
license: Internal project use
---

Build UI specifically for TruthStake using Next.js, shadcn/ui, Tailwind CSS, and project-friendly component patterns.

## Product context
TruthStake is an educational community platform where users stake credits on whether headlines and articles are credible or not credible.
The product combines:
- a Polymarket-style dashboard of active and resolved article markets
- blind article evaluation where the primary source is hidden
- credibility staking with dynamic odds and pool updates
- comment-driven community discourse
- source transparency and historical source-accuracy visualization
- wallet/profile and educational progress surfaces
- internal analytics and admin dashboards

## Core design goal
Create interfaces that feel:
- premium
- dark
- analytical
- high-trust
- information-dense but calm
- gamified without becoming noisy
- mobile-friendly and touch-clear

The experience should feel closer to a high-quality prediction market and evidence-review product than a generic social app or sports app.

## Style direction
Use a modern dark aesthetic with layered charcoal surfaces rather than flat pure black.
Emphasize:
- strong contrast
- clean editorial typography
- obvious tap targets
- restrained accent colors
- clear status states
- focused spacing
- premium motion only where it improves comprehension

The UI should support long reading sessions and fast decision-making.

## Visual rules
- Prefer deep charcoal, graphite, and soft-black backgrounds
- Use one primary accent system for action and status, not many competing colors
- Use color to clarify state: open, closed, resolved, winning side, losing side, confidence, and alerts
- Keep cards compact but breathable
- Make odds, countdown timers, stake amounts, and market states immediately scannable
- Use rounded surfaces and chips, but keep the tone serious and trustworthy
- Preserve high contrast and accessibility

## Component mapping
Translate premium mobile onboarding/filter UI patterns into TruthStake-specific components:
- chips -> market filters, source filters, topic filters, status filters
- circular/selectable tiles -> onboarding interests, source clusters, article categories
- persistent bottom CTA -> place stake, continue, reveal results, save filters
- data cards -> article markets, source stats, wallet history, profile progress
- segmented controls -> open / closed / resolved, credible / not credible, community / source / payout tabs

## UX priorities
Always optimize for:
1. fast comprehension of the market
2. objective reading of blind article content
3. confidence in staking actions
4. transparent resolution and payout feedback
5. healthy, structured discussion
6. trustworthy source analytics

## Interaction guidance
- Keep primary actions obvious and low-friction
- Make selected, active, and disabled states unmistakable
- Treat stake submission as a consequential action with strong feedback
- Use motion sparingly for timers, pool updates, resolution reveals, and payout states
- Do not let animations overpower reading or analysis

## shadcn / Next.js implementation guidance
- Prefer shadcn primitives and compose them into reusable product components
- Keep code production-friendly and accessible
- Use Tailwind classes cleanly and consistently
- Favor modular sections and reusable cards over monolithic pages
- Design responsively from mobile-first layouts upward
- Make components compatible with server/client boundaries in Next.js

## TruthStake-specific screens
When asked to generate screens, bias toward:
- onboarding for topic/source interest selection
- active market dashboard
- blind article evaluation page
- credibility staking panel
- resolution/results screen
- source visualization dashboard
- wallet/profile history
- admin analytics surfaces

## Avoid
- sports branding language
- Apple Sports cloning
- overly playful consumer-social styling
- loud crypto-neon palettes
- generic SaaS dashboard layouts
- bright white surfaces
- cluttered or decorative motion
- shallow visual polish without evidence-first UX

## Output requirements
When generating UI:
- explain in 2-4 lines how the design supports TruthStake’s product goals
- produce real Next.js + shadcn-friendly code
- name components clearly
- keep the UI grounded in credibility evaluation, staking, and transparency