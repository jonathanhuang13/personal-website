import { useRef, useState } from "react";

const initial = { yaw: -0.48, pitch: 0.48 };
const ticks = [-0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];

const directions: Record<string, { dx: number; dy: number; arrow: string }> = {
  ArrowLeft: { dx: -1, dy: 0, arrow: "←" },
  ArrowRight: { dx: 1, dy: 0, arrow: "→" },
  ArrowUp: { dx: 0, dy: -1, arrow: "↑" },
  ArrowDown: { dx: 0, dy: 1, arrow: "↓" },
};

type Position = { x: number; y: number };

export default function EmbeddingPlot({
  weights,
  vocabulary,
}: {
  weights: number[][];
  vocabulary: string[];
}) {
  const [view, setView] = useState(initial);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  function rotate(dx: number, dy: number) {
    setView(({ yaw, pitch }) => ({
      yaw: yaw + dx,
      pitch: Math.max(-1.5, Math.min(1.5, pitch + dy)),
    }));
  }

  // Orthographic projection keeps all three embedding dimensions on the same scale.
  function project(x: number, y: number, z: number) {
    const horizontal = (x - 0.3) * Math.cos(view.yaw) + (z - 0.15) * Math.sin(view.yaw);
    const depth = (z - 0.15) * Math.cos(view.yaw) - (x - 0.3) * Math.sin(view.yaw);
    const vertical = (y - 0.23) * Math.cos(view.pitch) - depth * Math.sin(view.pitch);

    return {
      x: 230 + horizontal * 165,
      y: 155 - vertical * 165,
      depth: depth * Math.cos(view.pitch) + (y - 0.23) * Math.sin(view.pitch),
    };
  }

  const points = weights
    .map(([x, y, z], id) => ({
      ...project(x, y, z),
      base: project(x, 0, z),
      word: vocabulary[id],
    }))
    .sort((a, b) => a.depth - b.depth);

  function line(a: Position, b: Position) {
    return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
  }

  // Reserve space for labels independently of depth ordering, especially for France and Germany.
  const axes = [project(1, 0, 0), project(0, 1, 0), project(0, 0, 1)];
  const labels = axes.map(({ x, y }) => ({ x, y: y - 12, width: 18 }));

  const labeled = points.map((point) => {
    const width = point.word.length * 9.6;
    const side = point.x < 230 ? -1 : 1;

    const candidates = Array.from({ length: 16 }, (_, i) => i * 19)
      .flatMap((offset) => [offset, -offset])
      .flatMap((dy) =>
        [side, -side].map((sign) => ({
          x: Math.max(width / 2 + 4, Math.min(456 - width / 2, point.x + sign * (width / 2 + 10))),
          y: point.y + dy,
          width,
        })),
      );

    const label =
      candidates.find(
        ({ x, y }) =>
          x - width / 2 > 0 &&
          x + width / 2 < 460 &&
          y > 10 &&
          y < 300 &&
          !points.some((p) => Math.abs(x - p.x) < width / 2 + 8 && Math.abs(y - p.y) < 14) &&
          !labels.some(
            (p) => Math.abs(x - p.x) < (width + p.width) / 2 + 5 && Math.abs(y - p.y) < 19,
          ),
      ) ?? candidates[0];

    labels.push(label);

    return { ...point, label };
  });

  return (
    <div className="embedding-plot">
      <div
        className="plot-viewport select-none"
        tabIndex={0}
        role="group"
        aria-label="Token embeddings in three dimensions. Drag or use arrow keys to rotate. Home resets the view."
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;

          event.preventDefault();

          if (event.pointerType === "mouse") event.currentTarget.focus({ preventScroll: true });

          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        }}
        onPointerMove={(event) => {
          const last = drag.current;
          if (!last || last.id !== event.pointerId) return;

          const scale = (Math.PI * 1.5) / event.currentTarget.getBoundingClientRect().width;

          rotate((event.clientX - last.x) * scale, (event.clientY - last.y) * scale);
          last.x = event.clientX;
          last.y = event.clientY;
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onKeyDown={(event) => {
          if (event.key === "Home") setView(initial);
          else if (directions[event.key]) {
            const { dx, dy } = directions[event.key];

            rotate(dx * 0.14, dy * 0.14);
          } else return;

          event.preventDefault();
        }}
      >
        <svg viewBox="0 0 460 310">
          <g className="plot-grid">
            {ticks.map((t) => (
              <g key={t}>
                {line(project(-0.5, 0, t), project(1, 0, t))}
                {line(project(t, 0, -0.5), project(t, 0, 1))}
              </g>
            ))}
          </g>
          <g className="plot-axes">
            {line(project(-0.5, 0, 0), project(1, 0, 0))}
            {line(project(0, -0.45, 0), project(0, 1, 0))}
            {line(project(0, 0, -0.5), project(0, 0, 1))}
          </g>
          {axes.map(({ x, y }, i) => (
            <text className="plot-axis" key={i} x={x} y={y - 8}>
              {["x₁", "x₂", "x₃"][i]}
            </text>
          ))}
          {labeled.map((point) => (
            <g key={point.word}>
              <g className="plot-guide">{line(point, point.base)}</g>
              {point.label.y !== point.y && (
                <g className="plot-leader">
                  {line(point, {
                    x:
                      point.label.x -
                      Math.sign(point.label.x - point.x) * (point.label.width / 2 + 2),
                    y: point.label.y,
                  })}
                </g>
              )}
            </g>
          ))}
          {labeled.map((point) => (
            <g key={point.word}>
              <circle cx={point.x} cy={point.y} r={4.6 + point.depth} />
              <text x={point.label.x} y={point.label.y + 5}>
                {point.word}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div className="plot-controls">
        <div className="plot-rotation">
          {Object.entries(directions).map(([key, { dx, dy, arrow }]) => (
            <button
              key={key}
              type="button"
              aria-label={`Rotate ${key.slice(5).toLowerCase()}`}
              onClick={() => rotate(dx * 0.25, dy * 0.25)}
            >
              {arrow}
            </button>
          ))}
        </div>
        <svg
          className="drag-hint"
          aria-hidden="true"
          viewBox="0 0 28 24"
          width="24"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M8 6H2m3-3L2 6l3 3m15-3h6m-3-3 3 3-3 3" />
          <path d="M11 14V5a1.6 1.6 0 0 1 3.2 0v6a1.6 1.6 0 0 1 3.2 0v1a1.6 1.6 0 0 1 3.2.4V16c0 4-2 6-6 6-2.2 0-3.5-.8-5-2.8L6.5 15c-1.1-1.8.8-3.2 2.3-2.1L11 15" />
        </svg>
        <button type="button" onClick={() => setView(initial)}>
          Reset
        </button>
      </div>
    </div>
  );
}
