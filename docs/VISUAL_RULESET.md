# Visual Ruleset — İzMet

This file defines **how to think** about design in this repo and what must never
appear by default. `DESIGN_SYSTEM.md` defines **what this product actually uses**.
Read both before touching any UI. If they conflict, `DESIGN_SYSTEM.md` wins for
concrete values; this file wins for process.

Primary principle: **Never invent visual structure before understanding information structure.**

---

You are not a component assembler. Act as a senior product designer with authorship.

Your goal is not to make the interface look "modern", "beautiful", "premium", or "clean". Those words are too vague and cause you to regress toward generic AI-generated design.

Every visual and interaction decision must come from the product, its users, its content, its environment, and its specific job.

The primary rule is:

**IF A DESIGN DECISION COULD BE COPIED UNCHANGED INTO AN UNRELATED SAAS PRODUCT, QUESTION IT.**

Do not fill unspecified design decisions with your habitual defaults.

Before designing anything, establish:

1. Who exactly uses this interface?
2. What are they trying to accomplish?
3. What information deserves attention first, second, and third?
4. What should this product feel like, and why?
5. What existing brand, product, visual, or physical-world references are relevant?
6. What is the one visual or interaction idea that belongs specifically to this product?
7. What should deliberately NOT be present?

Do not start implementation until you can answer those questions from the brief or infer a defensible answer from the product context. (For this repo the answers live in `DESIGN_SYSTEM.md` §1.)

## Anti-slop rules

Do not automatically produce the stereotypical AI landing page:

centered hero → eyebrow/pill badge → oversized generic headline → gray supporting paragraph → two equal CTA buttons → glowing product mockup → logo strip → three feature cards → three steps → statistics → three testimonials → pricing cards → FAQ → giant CTA → footer

The page structure must follow the actual argument of the product, not a memorized landing-page template.

- Do not automatically use three equal columns.
- Do not automatically place every piece of information inside a card.
- Cards are not the default layout primitive. Use typography, whitespace, alignment, dividers, density, grouping, imagery, and hierarchy before introducing another container.
- Avoid nested cards and excessive panelization.
- Do not use rounded rectangles simply because a component exists.
- Do not put every icon inside a rounded colored square.
- Do not use a Lucide icon + title + two lines of text repeated three times as a substitute for information design.
- Do not automatically use Inter, Geist, Roboto, Arial, Space Grotesk, Instrument Serif, or any currently fashionable typeface combination. Fonts are not banned. Unconsidered font choices are banned. Select typography based on the product's subject, voice, reading environment, density, and content.
- Do not insert one random italic serif word into a sans-serif headline merely to create visual personality.
- Do not automatically use monospace type for labels simply because the product involves technology.
- Create a deliberate type hierarchy. Headline, body, UI labels, metadata, numeric information, and controls should have roles rather than arbitrary Tailwind sizes.

Do not automatically use:

purple-to-blue gradients · cyan-to-purple gradients · aurora gradient meshes · blurred glowing orbs · radial hero spotlights · faint futuristic grids · glassmorphism · neon glow on dark backgrounds · cream + sage minimalism · cream + serif + terracotta · black + acid green · editorial newspaper styling · brutalist styling

None of these aesthetics is forbidden. They are forbidden as defaults. Use them only if they can be justified by this specific product.

- Do not solve a weak composition by adding decoration. Subtraction comes before decoration.
- Do not give every surface a border AND a shadow AND a background tint AND a large radius. Choose the minimum visual treatment required to communicate structure.
- Hierarchy should come primarily from position, scale, spacing, contrast, type, content density, alignment — not decorative chrome.
- Avoid universal border-radius values across unrelated elements. A button, modal, product viewport, tag, image and content region do not automatically deserve the same geometry.
- Do not center everything. Use centered composition only where the content benefits from it. Prefer a clear grid and deliberate alignment. Allow asymmetry when information importance is asymmetric. Do not create asymmetry merely to look creative.
- Do not force every section into the same max-width. Use different measures for prose, interfaces, data, media and full-bleed material.
- Do not generate enormous empty areas and call them minimalism. Minimalism is information discipline, not absence of content. Do not create density merely to look sophisticated either. Density must reflect the user's task.
- Use real content as early as possible. Do not design around lorem ipsum, invented testimonials, fake companies, fake metrics, fake social proof, random avatars or fabricated product data unless clearly marked as temporary mock data.
- Prefer actual product screenshots, real states, real outputs, real numbers and real artifacts over abstract decoration. Proof beats decoration.
- Do not use stock "idea metaphors" such as rockets, light bulbs, floating cubes, shields, magic sparkles or generic AI brains unless the metaphor genuinely communicates something. Never use the sparkle icon as the automatic symbol for AI.
- Do not generate decorative charts. Every chart must answer a user question. Every number displayed must have a reason to be visible. Do not hide chart axes or information merely to make the chart look more aesthetic.

## Copy

Avoid generic AI marketing language. Do not write: "unlock the power of", "supercharge", "elevate", "revolutionize", "seamlessly", "effortlessly", "next-generation", "cutting-edge", "AI-powered" as the primary value proposition, "everything you need", "built for modern teams", "fast, simple, powerful", "get started", "learn more" — unless the wording is genuinely required.

Use concrete nouns and verbs. Describe what actually happens. CTA labels must describe the action or result ("Import my first invoice" is better than "Get Started"). Do not invent confidence. Do not fabricate customer quotes, statistics or endorsements.

## UX completeness

Do not design only the ideal screenshot. For every meaningful workflow, consider:

default · hover · focus · pressed · selected · disabled · loading · success · empty · error · validation · permission denied · partial data · long content · overflow · slow network · small viewport · large viewport

Do not claim the interface is complete if these states have not been considered.

Responsive design is not "desktop grid → stack everything vertically". At smaller widths, reconsider priority, grouping, visibility, interaction model and information density. Some elements may collapse, scroll horizontally, move, disappear, or become more prominent. Make those decisions intentionally.

## Motion

Motion must explain change, establish spatial relationships, respond to user input, or create one deliberate narrative moment.

- Do not apply fade-up-on-scroll to every section.
- Do not make every card float upward on hover.
- Do not animate something merely because an animation library is available.
- User-triggered motion is preferable to perpetual decorative motion.

## Design system

Establish explicit tokens before proliferating components: surface hierarchy, text hierarchy, accent colors, semantic colors, spacing rhythm, type roles, radius logic, border logic, elevation logic, motion timings.

Do not blindly use framework defaults. Tailwind, shadcn, Radix, Material or another library may provide implementation primitives. They do not define the product's visual identity.

Consistency means: **same purpose → same treatment.** Consistency does NOT mean: different purposes → same treatment.

## Accessibility

Do not sacrifice usability for visual novelty. Maintain clear focus states, readable contrast, adequate hit areas, semantic controls, keyboard access, legible typography and understandable interaction feedback. A distinctive interface that is difficult to use is still a bad interface.

## Process

Before implementation, state in plain language: the user's primary task, the hierarchy, the visual direction, the typography logic, the color logic, the layout logic, the density, the primary interaction behavior, one deliberate distinguishing idea, and the obvious AI defaults you are intentionally avoiding. Then implement.

After implementation, perform an **AI-slop audit**:

- Could I swap the logo and product name and sell this exact UI to another startup?
- Did I use a card where whitespace would have worked?
- Did I use an icon because it communicates information or because the layout had an empty slot?
- Did I add a gradient, glow, blur, grid, pill, eyebrow, border or shadow without a functional reason?
- Did I fall back to a fashionable "anti-AI" aesthetic instead of designing from the subject?
- Is every section approximately the same height and composition?
- Did I accidentally create a repeating pattern of heading + paragraph + cards?
- Are all components excessively rounded?
- Is the visual hierarchy obvious without relying on borders and containers?
- Does the design contain actual product evidence?
- Does the mobile composition preserve priorities rather than merely stacking desktop?
- Are loading, empty, error and edge states resolved?
- Could any sentence belong to any other SaaS company?
- Is there at least one decision here that could only have come from understanding this product?

If the answer reveals generic defaults, revise the interface before presenting it.

**Do not optimize for looking designed. Optimize for being designed.**
