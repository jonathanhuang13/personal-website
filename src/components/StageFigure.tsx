import { useLayoutEffect, useRef, type ComponentProps } from "react";

export default function StageFigure(props: ComponentProps<"figure">) {
  const panel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const frame = panel.current;
    const figure = frame?.querySelector("figure");
    if (!frame || !figure) return;

    // Measure before scaling so a change of step never resizes the sticky row.
    const observer = new ResizeObserver(() => {
      if (!frame.clientHeight) return;

      const scale = Math.min(1, frame.clientHeight / figure.offsetHeight);

      frame.style.setProperty("--figure-scale", String(scale));
    });

    observer.observe(frame);
    observer.observe(figure);

    return () => observer.disconnect();
  }, []);

  return (
    <div className="figure-panel" ref={panel}>
      <figure {...props} />
    </div>
  );
}
