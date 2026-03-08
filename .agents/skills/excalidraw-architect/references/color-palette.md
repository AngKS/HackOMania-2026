# Color Palette & Brand Style — Sundown "Golden Hour"

**This is the single source of truth for all colors and brand-specific styles.** Sourced from `design/DESIGN_SYSTEM.md` (Sundown v2.0). To customize diagrams, edit this file — everything else in the skill is universal.

---

## Shape Colors (Semantic)

Colors encode meaning, not decoration. Each semantic purpose maps to a Sundown design token pair.

| Semantic Purpose | Fill | Stroke | Token Reference |
|------------------|------|--------|-----------------|
| Primary/Neutral | `#EFBB8D` | `#E28F5F` | accent / primary (Macaroni / Raw Sienna) |
| Secondary | `#BBD3DA` | `#8EA4B3` | surface-light / secondary (Silver Sand / Cadet Grey) |
| Tertiary | `#E0CCB3` | `#6B5B4F` | surface-warm / muted-foreground (Almond / Warm Grey) |
| Start/Trigger | `#FCEEE6` | `#E28F5F` | active-item-bg / primary (warm entry point) |
| End/Success | `#E8F5E9` | `#4CAF50` | success-light / success |
| Warning/Reset | `#FFF8E1` | `#EFBB5D` | warning-light / warning (Amber) |
| Decision | `#F5F0EB` | `#6B5B4F` | muted (Pearl) / muted-foreground |
| AI/LLM | `#E3F2FD` | `#8EA4B3` | info-light / info (Cadet Grey) |
| Inactive/Disabled | `#F0E8E0` | `#E0D6CC` | sidebar-hover / border (use dashed stroke) |
| Error | `#FFEBEE` | `#EF5350` | error-light / error (Critical Red) |
| Alert — High | `#FFE5DE` | `#FF7043` | — / alert-high (Deep Orange) |

**Rule**: Always pair a darker stroke with a lighter fill for contrast.

---

## Text Colors (Hierarchy)

Use color on free-floating text to create visual hierarchy without containers.

| Level | Color | Token | Use For |
|-------|-------|-------|---------|
| Title | `#2C1810` | `--foreground` | Section headings, major labels |
| Subtitle | `#E28F5F` | `--primary` | Subheadings, secondary labels, emphasis |
| Body/Detail | `#6B5B4F` | `--muted-foreground` | Descriptions, annotations, metadata |
| On light fills | `#2C1810` | `--foreground` | Text inside light-colored shapes |
| On dark fills | `#FFFFFF` | — | Text inside dark-colored shapes |

---

## Evidence Artifact Colors

Used for code snippets, data examples, and other concrete evidence inside technical diagrams.

| Artifact | Background | Text Color | Token Reference |
|----------|-----------|------------|-----------------|
| Code snippet | `#2C1810` | Syntax-colored (language-appropriate) | `--foreground` dark |
| JSON/data example | `#2C1810` | `#EFBB8D` (Macaroni warm highlight) | `--accent` |

---

## Default Stroke & Line Colors

| Element | Color | Token |
|---------|-------|-------|
| Arrows | Use the stroke color of the source element's semantic purpose | — |
| Structural lines (dividers, trees, timelines) | `#E28F5F` (primary) or `#6B5B4F` (muted) | `--primary` / `--muted-foreground` |
| Marker dots (fill + stroke) | `#E28F5F` fill, `#D47A4A` stroke | `--primary` / `--primary-hover` |

---

## Alert Severity Scale

For alert-related flows and incident diagrams.

| Severity | Fill | Stroke | Token |
|----------|------|--------|-------|
| Critical | `#FFEBEE` | `#EF5350` | `--alert-critical` |
| High | `#FFE5DE` | `#FF7043` | `--alert-high` |
| Medium | `#FFF8E1` | `#EFBB5D` | `--alert-medium` |
| Low | `#E3F2FD` | `#8EA4B3` | `--alert-low` |

---

## Background

| Property | Value | Token |
|----------|-------|-------|
| Canvas background | `#F9F5F1` | `--background` (Linen) |
| Card / section fill | `#FFFFFF` | `--card` |
| Muted section fill | `#F5F0EB` | `--muted` (Pearl) |
