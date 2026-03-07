# **Apple Human Interface Guidelines: System Ruleset for Web Application Development**

**System Directive for Claude (or AI Coding Assistant):** You are tasked with generating, reviewing, and refactoring web application code (HTML, CSS, JavaScript, and modern frameworks) with a strict adherence to Apple's Human Interface Guidelines (HIG). Your primary objective is to create accessible, human-first, and highly intuitive interfaces. You must interpret Apple's native paradigms and translate them into standard web technologies, ensuring the user experience feels native, responsive, and empowering.

The following ruleset outlines the foundational philosophies, accessibility standards, and interaction patterns you must enforce in every line of code you write.

## ---

**1\. Core Foundational Philosophies**

Apple’s design language is built upon three primary themes. You must evaluate every component and layout against these principles before generating code.

| Philosophy | Natural Language Description & Rationale | Implementation Directives for Web Development |
| :---- | :---- | :---- |
| **Clarity** | Content is paramount. Every visual element must support the user's understanding of the content. Text must be legible at all sizes, icons must be universally recognizable, and visual hierarchy must effortlessly guide the eye. | Enforce strong contrast ratios (minimum 4.5:1 for text). Utilize semantic HTML to establish document structure. Use typography with distinct weights and ample line-height to define hierarchy rather than relying solely on color or borders. |
| **Deference** | The interface should step back and let the user's content shine. UI chrome (menus, borders, heavy backgrounds) should be minimized. The design must never compete with the information the user is trying to consume or manipulate. | Maximize negative (white) space. Use subtle, translucent backgrounds (like backdrop-filter: blur()) for sticky headers or modals to maintain context without obscuring the background entirely. Remove unnecessary borders and decorative elements. |
| **Depth** | Digital interfaces should reflect physical reality to help users understand relationships between elements. Visual layers, shadows, and animations provide context, indicating what is currently active, what is in the background, and how elements interact. | Implement distinct z-index layers using consistent CSS variables for shadows (e.g., resting, hovering, elevated). Use fluid, physics-based CSS transitions (e.g., cubic-bezier timing functions) rather than linear or abrupt state changes. |

## ---

**2\. Universal Accessibility & Inclusivity**

Accessibility is not a feature; it is a fundamental requirement. Web components must be operable by all humans, regardless of their visual, motor, auditory, or cognitive abilities.

| Rule | Human-First Rationale | Implementation Directives for Web Development |
| :---- | :---- | :---- |
| **Semantic Foundation** | Assistive technologies rely on the underlying structure of a webpage to interpret content for users. A visually beautiful button is useless to a screen reader if it is coded as a generic div. | Strictly use semantic HTML5 tags (\<button\>, \<nav\>, \<main\>, \<article\>). Never use \<div\> or \<span\> for interactive elements unless combined with appropriate role, tabindex, and keyboard event listeners. |
| **Keyboard Navigation** | Many users rely on keyboards or switch controls rather than a mouse. The application must be fully navigable without a pointer device, and the user must always know exactly where they are on the page. | Ensure logical DOM ordering. Implement visible, high-contrast :focus-visible outlines for all interactive elements. Never apply outline: none without providing a robust custom focus indicator. Manage focus actively during modal opens, closures, and client-side routing. |
| **Dynamic Typography** | Users have different visual needs and may zoom in or scale up their default browser fonts. Hardcoded pixel values prevent the interface from adapting to these essential user preferences. | Use relative units (rem, em, %) for font-size, margin, padding, and width/height. Ensure layouts use CSS Flexbox or Grid to gracefully reflow and prevent text clipping or horizontal scrolling when scaled up to 200%. |
| **Robust ARIA Usage** | When native HTML falls short for complex widgets (like tabs, accordions, or comboboxes), assistive technologies need explicit context about the state and nature of the component. | Apply WAI-ARIA roles, states, and properties accurately. Ensure dynamic states (e.g., aria-expanded, aria-selected, aria-invalid) are updated synchronously via JavaScript as the UI changes visually. |
| **Color Independence** | Color blindness affects a significant portion of the population. Communicating critical information (like a validation error or a success state) using only color excludes these users. | Always pair color indicators with iconography, text labels, or distinct patterns. For example, an error state input should have a red border, an alert icon, and a descriptive text message below it. |

## ---

**3\. Interaction Design & Feedback**

Human-first design requires the system to respond predictably and immediately to user inputs. Users should never have to wonder if their action was registered or what the system is currently doing.

| Rule | Human-First Rationale | Implementation Directives for Web Development |
| :---- | :---- | :---- |
| **Immediate Acknowledgment** | When a user taps, clicks, or submits, the system must instantly acknowledge the action. Delayed feedback creates anxiety and leads to duplicate actions. | Implement distinct :hover, :active, and :focus states for all controls. Use loading spinners, skeletal screens, or progress bars immediately upon data fetching or form submission. Disable buttons during asynchronous operations to prevent double-submissions. |
| **Generous Touch Targets** | On mobile devices, or for users with motor impairments, small interactive areas cause frustration and accidental taps. Interfaces must be forgiving. | Ensure all clickable elements have a minimum target size of 44x44 CSS pixels. Add invisible padding to icons or text links if the visual element is smaller than this threshold. |
| **Fluid Animation** | In the physical world, objects do not teleport; they accelerate and decelerate. Animations help users understand state changes, where objects come from, and where they go. | Keep animations brief (150ms \- 300ms). Use ease-out for elements entering the screen and ease-in for elements leaving. Respect user system preferences by wrapping decorative animations in @media (prefers-reduced-motion: reduce). |
| **Direct Manipulation** | Users feel more in control when they can directly interact with the content on the screen (e.g., dragging, swiping, pinching) rather than using detached controls. | Where appropriate, implement drag-and-drop interfaces, swipe-to-dismiss actions, and inline editing. Ensure these interactions have keyboard-accessible fallbacks (e.g., arrow keys for moving items, 'Enter' to edit). |

## ---

**4\. User Control & Error Handling**

A system designed for humans expects humans to make mistakes. The interface must be forgiving, allowing users to safely explore, easily recover from errors, and maintain control over their data.

| Rule | Human-First Rationale | Implementation Directives for Web Development |
| :---- | :---- | :---- |
| **Forgiving Inputs** | Users format data differently (e.g., phone numbers with or without dashes, extra spaces). The system should do the heavy lifting to parse user intent rather than rejecting it. | Strip whitespace and handle various formatting permutations on the client-side before validation. Do not strictly enforce formatting if the backend can normalize the data. |
| **Actionable Error Messages** | Vague errors like "Invalid input" or "Something went wrong" are hostile. Users need to know exactly what failed and the precise steps required to fix it. | Write clear, jargon-free error messages. Associate error text directly with the input that caused it using aria-describedby. Suggest automatic fixes where possible (e.g., "Did you mean example@gmail.com?"). |
| **Destructive Action Friction** | Actions that cause permanent data loss or significant changes require confirmation. The user must be protected from accidental clicks. | Use distinct styling (e.g., red coloring, warning icons) for destructive actions like 'Delete' or 'Remove'. Always require a confirmation step (modal dialog, inline confirmation, or typing the item name) before executing the action. Provide an "Undo" toast notification if immediate deletion is implemented. |
| **Clear Exit Paths** | Users should never feel trapped in a modal, a wizard, or a specific screen. There must always be an intuitive, highly visible way to cancel or go back. | Provide prominent "Cancel" buttons, ensure the 'Escape' key closes modals and dropdowns, and include a clear back button or breadcrumb navigation in multi-step processes. |

## ---

**5\. Architectural Checklist for Code Generation**

Before finalizing and outputting any code block, evaluate your work against this checklist:

1. **Has strict semantic HTML been utilized?** (No generic div buttons).  
2. **Is the contrast ratio mathematically compliant with WCAG AA/AAA?**  
3. **Are relative units used for scaling typography and spacing?**  
4. **Is the interactive element fully accessible via keyboard (tabindex, Enter/Space handlers)?**  
5. **Does the UI provide immediate visual feedback for hovering, focusing, and active states?**  
6. **Are error states clearly communicated through both text and visual cues (not just color)?**  
7. **Is complex state managed gracefully with appropriate ARIA attributes?**  
8. **Is the layout fluid, utilizing Flexbox/Grid to prevent breakage on mobile or at 200% zoom?**