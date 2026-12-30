// Keep the selected passage while the reader moves into the figure. Only actual
// mouse movement should take control back from scrolling under a still cursor.
export function storyPointer(stage: HTMLElement, update: (event?: PointerEvent) => void) {
  let passage: HTMLElement | null = null;
  let recap = false;

  function move(event: PointerEvent) {
    if (event.pointerType !== "mouse" || !(event.target instanceof Element)) return;

    const section = event.target.closest<HTMLElement>(
      "section:is([data-step],[data-example],[data-token],[data-layer])",
    );

    if (!section || !stage.closest("article")?.contains(section)) return;

    const inNote = !!event.target.closest('[data-token="space"] aside');
    if (section === passage && recap === inNote) return;

    passage = section;
    recap = inNote;
    update(event);
  }

  function scroll() {
    passage = null;
    recap = false;
    update();
  }

  window.addEventListener("pointermove", move);
  window.addEventListener("scroll", scroll);

  return {
    get section() {
      return stage.contains(passage) ? passage : null;
    },
    get recap() {
      return recap;
    },
    // Adjacent figures also need to switch visibility at a chapter boundary.
    entered(fallback: boolean) {
      return passage
        ? !!(stage.compareDocumentPosition(passage) & Node.DOCUMENT_POSITION_FOLLOWING)
        : fallback;
    },
    disconnect() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", scroll);
    },
  };
}
