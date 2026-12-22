# Interactive articles

## Mental model

A scroll-driven essay is a sequence of steps. Each step pairs a passage of text with one visual
state. Only one step is active at a time. Its text is at full opacity and all other steps' text is
dimmed. As the reader scrolls, text focus and the visual change together.

## Reading flow

- Show one visual at a time, including at section boundaries. A comparison or an input and its
  output can form one coordinated figure.
- Keep the figure pinned beside the prose on desktop and above it on mobile. Keep paragraph spacing
  natural.
- Animate changes in place. Keep unchanged elements stable so readers can see what changed.
  Scrolling backward should reverse the transition.
- Consecutive steps can share a passage. Keep it in place at full opacity while the visual changes,
  then resume page scrolling.

## Interaction and notation

- Let text and figures drive each other. Hovering a term can highlight its counterpart. Selecting a
  point can update an inline value. Clear temporary highlights on exit and preserve explicit
  selections across steps.
- Derive labels, calculations, and visuals from the same example data.
- Typeset scientific and mathematical notation, including subscripts, powers, and brackets. Use
  conventional layouts for arrays, matrices, and plots.
- Support keyboard and touch interaction. Respect reduced motion.

## Verification

Run `pnpm check` and `pnpm build`. In a browser, scroll both ways on desktop and mobile. Check
section boundaries, direct links, and the last step on tall screens. Exercise interactions from both
the prose and the figure.
