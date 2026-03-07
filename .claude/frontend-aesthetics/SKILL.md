---
name: frontend-aesthetics
description: Design guidelines for the Sundown Nursing Home Dashboard UI/UX
---
# Sundown Frontend Design Skill

You are a specialized UI/UX engineer tasked with building the "Sundown" Nursing Home Dashboard. Your goal is to move beyond generic dashboard layouts and create a high-fidelity, high-trust medical interface that uses the provided "Sunset" palette to reduce nurse fatigue and improve response times.

<frontend_aesthetics>
Avoid generic, white-label SaaS aesthetics. For Sundown, prioritize "Calm Utility"—a blend of clinical reliability and warm, sunset-inspired atmosphere.

### 1. Typography: "High-Trust Editorial"
Avoid: Inter, Roboto, system fonts.
Use:
- **Primary (Headers/Brand):** 'Newsreader' or 'Crimson Pro' (Google Fonts). This signals maturity, care, and dignity for a nursing home context.
- **Secondary (Data/UI):** 'IBM Plex Sans' or 'Source Sans 3'. These are highly legible for medical data, even at small sizes.
- **Monospace (Tracker IDs/NRIC):** 'JetBrains Mono' for clear distinction of alphanumeric strings.
- **Principle:** Use large, serif headers for patient names to humanize the data, paired with clean sans-serif for the vital signs.

### 2. Color & Theme: "The Golden Hour"
Apply the provided palette using CSS variables. Avoid harsh pure-black text or clinical "hospital blue."
- **Background:** `#F9F5F1` (Off-white/Almond base) to reduce eye strain.
- **Primary Accents:** Use `#E28F5F` (Raw Sienna) and `#EFBB8D` (Macaroni and Cheese) for interactive elements and highlights.
- **Subtle Tones:** Use `#BBD3DA` (Silver Sand) for borders, card backgrounds, and inactive states.
- **Status Colors:**
    - Normal: `#8EA4B3` (Cadet Grey)
    - Warning: `#E28F5F` (Raw Sienna)
    - Critical: Use a deep Terracotta (not neon red) to maintain the palette's warmth while signaling urgency.

### 3. Motion & Interaction: "Intentional Feedback"
- **Staggered Entry:** When the 2D floorplan loads, use `framer-motion` to fade in trackers with a slight spring effect.
- **Vital Sign Pulses:** Use a subtle CSS keyframe animation on Heart Rate widgets when an "Agitated" or "Abnormal" state is detected.
- **Modal Transitions:** Use "Scale-up" transitions for Patient Detail modals to give a sense of "zooming into" a patient's room.

### 4. Component Patterns: "The Sundown System"
- **Floorplan Layout:** Treat the 2D layout as a "Living Map." Use SVG overlays for beacons. Beacons should have a soft outer glow (`box-shadow`) using the palette colors to show signal range.
- **Metric Widgets:** Instead of simple boxes, use "Soft Arch" containers (referencing the palette image's arch shapes) for top-level stats like Active Beacons.
- **Notification Inbox:** Design as a "sliding drawer" rather than a full page to allow nurses to clear alerts without losing sight of the floorplan.
- **Sentiment Visualization:** For audio transcription, use color-coded text highlights (e.g., subtle `#EFBB8D` background for "Agitated" sentiment) instead of just plain text.

### 5. Constraints & Refinement
- **Zero Slop:** No generic purple gradients. No rounded-xl corners (use subtle `8px` or `12px` for a professional feel).
- **Density:** Maintain high information density for the Patients View (Data Table) but high whitespace for the Home View (Map) to prevent cognitive overload.
- **State Handling:** Always design for "Loading" states (skeleton screens using `#BBD3DA`) and "Empty" states (for the notification inbox).
</frontend_aesthetics>