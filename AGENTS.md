# Interactive articles

## Mental model

A scroll-driven essay is a sequence of steps. Each step pairs a passage of text with one visual
state. Only one step is active at a time. Its text is at full opacity and all other steps' text is
dimmed. As the reader scrolls, text focus and the visual change together.

The visualization is a persistent workspace for the reader. Build on what the reader has already
seen, changing only what is necessary to explain the next idea.

## Reading flow and visual continuity

- Establish the desired result before explaining how to compute it.
- Introduce one conceptual change per step. Split a passage when its sentences call for different
  visual states. Reveal each operation when the prose introduces it.
- Show one visual at a time, including at section boundaries. A comparison or an input and its
  output can form one coordinated figure.
- Prefer updating the running visualization. Keep enough context to show where the current operation
  fits in the computation. Hide intermediate details once they have served their purpose.
- Keep the figure pinned beside the prose on desktop and above it on mobile. Keep paragraph spacing
  natural.
- Animate meaningful changes in place. Keep unchanged elements stable so readers can see what
  changed. Scrolling backward should reverse the transition. Respect reduced motion.
- Consecutive steps can share a passage. Keep it in place at full opacity while the visual changes,
  then resume page scrolling.

## Mathematical typography

- Typeset inline and display math with proper subscripts, superscripts, radicals, stacked fractions,
  brackets, and scientific notation. Use conventional operator sizes and spacing.
- Use implicit multiplication for matrix products. Reserve × for dimensions and scalar
  multiplication.
- Keep short inline expressions together and aligned with the surrounding text.
- Use consistent colors for each variable and its associated weights and dimensions across prose,
  equations, diagrams, and captions.
- Derive labels, calculations, and visuals from the same example data. Compute with full precision
  and round for display, typically to two decimal places. Distinguish tiny positive values from
  exact zeros.

## Diagram layout

- Use conventional layouts for arrays, matrices, and plots. Keep sizing and spacing consistent
  across related figures.
- Center titles, variables, dimensions, and captions on the object they describe. For matrices,
  measure from bracket to bracket, excluding external row and column labels.
- In a matrix equation, center each variable above its matrix. Align connectors with the visual
  centers of their sources and destinations.
- Keep captions concise and smaller than body text.

## Interaction

- Let text and figures drive each other. Hovering an inline term should highlight its counterpart in
  the figure. Selecting a point can update an inline value.
- Mark interactive inline terms with dotted underlines. Never box inline text on hover. Keep
  keyboard focus visible and support touch.
- Use subtle, rounded background highlights. When highlighting a whole matrix, include both brackets
  in a single highlight.
- Make dimensions hoverable with contextual definitions. Use small monospace tooltips directly above
  or below their triggers. Skip tooltips that repeat visible information.
- When a result can be inspected, highlight the contributing inputs and update the caption with the
  numerical calculation for that result.
- Clear temporary highlights on exit and preserve explicit selections across steps.

## Editing and verification

- Preserve the author's wording unless asked to rewrite it.
- When fixing a recurring pattern, check the entire article for equivalent cases.
- Run `pnpm check` and `pnpm build`. Inspect rendered MDX after formatting for accidental paragraph
  breaks around inline components, equations, and punctuation.
- In a browser, scroll both ways on desktop and mobile. Inspect each changed state, its transitions,
  and adjacent steps. Check section boundaries, direct links, and the last step on tall screens.
- Exercise interactions from both the prose and the figure. Check hover, keyboard focus, touch, and
  what happens when the interaction ends.
