import { useState } from "react";

export function ComfortCurve() {
  return (
    <svg
      className="comfort-curve"
      viewBox="0 0 420 188"
      role="img"
      aria-label="Illustrative comfort rises from cold at zero degrees Celsius to comfortable at 22, then falls toward hot at 40."
    >
      <path d="M35 18V142H393" stroke="var(--rule)" fill="none" />
      <path
        d="M35 129C118 128 147 35 232 35S320 128 393 129"
        fill="none"
        stroke="var(--green)"
        strokeWidth="2.5"
      />
      {[
        [35, 129, 0],
        [232, 35, 22],
        [393, 129, 40],
      ].map(([x, y, temp]) => (
        <g key={temp}>
          <path d={`M${x} ${y}V142`} stroke="var(--rule)" strokeDasharray="3 4" />
          <circle cx={x} cy={y} r="4" fill="var(--green)" />
          <text x={x} y="163">
            {temp}°C
          </text>
        </g>
      ))}
      <text x="232" y="20">
        Comfortable
      </text>
      <text x="72" y="106">
        Too cold
      </text>
      <text x="364" y="106">
        Too hot
      </text>
    </svg>
  );
}

const scaleX = (x: number) => 178 + x * 36;

function plot(id: string, label: string, ticks: number[], fn: (x: number) => number) {
  const min = ticks[0];
  const max = ticks[ticks.length - 1];
  const scaleY = (y: number) => 112 - ((y - min) / (max - min)) * 96;

  const points = Array.from({ length: 201 }, (_, i) => {
    const x = (i - 100) / 25;

    return scaleX(x) + "," + scaleY(fn(x));
  }).join(" ");

  return { id, label, points, ticks, scaleY };
}

const functions = [
  plot("relu", "ReLU", [0, 2, 4], (x) => Math.max(0, x)),
  plot("sigmoid", "sigmoid", [0, 0.5, 1], (x) => 1 / (1 + Math.exp(-x))),
  plot("tanh", "tanh", [-1, 0, 1], Math.tanh),
];

export function ActivationFunctions({
  part,
  setHover,
}: {
  part: string;
  setHover: (part?: string) => void;
}) {
  const [hover, setPreview] = useState<string>();
  const active = hover ?? (functions.some((fn) => fn.id === part) ? part : "relu");

  function preview(id?: string) {
    setPreview(id);
    setHover(id);
  }

  return (
    <figure className="activation-plot">
      {functions.map(({ id, label, points, ticks, scaleY }) => (
        <button
          key={id}
          data-part={id}
          aria-pressed={active === id}
          onPointerEnter={() => preview(id)}
          onPointerLeave={() => preview()}
          onFocus={() => preview(id)}
          onBlur={() => preview()}
          onClick={() => preview(id)}
          onKeyDown={(e) => {
            if (e.key === "Escape") preview();
          }}
        >
          <span>{label}</span>
          <svg viewBox="0 0 356 144" role="img" aria-label={label + " for inputs from −4 to 4"}>
            {[-4, -2, 0, 2, 4].map((n) => (
              <g key={n}>
                <path className="function-grid" d={`M${scaleX(n)} 16V112`} />
                <text x={scaleX(n)} y="135">
                  {n}
                </text>
              </g>
            ))}
            {ticks.map((n) => (
              <g key={n}>
                <path className="function-grid" d={`M34 ${scaleY(n)}H322`} />
                <text x="25" textAnchor="end" y={scaleY(n) + 5}>
                  {n}
                </text>
              </g>
            ))}
            <path d={`M34 ${scaleY(0)}H330M178 112V8`} stroke="var(--rule)" />
            <text className="function-axis" x="342" y={scaleY(0) + 5}>
              x
            </text>
            <polyline points={points} fill="none" stroke="currentColor" strokeWidth="3" />
          </svg>
        </button>
      ))}
      <figcaption>Nonlinear activation functions</figcaption>
    </figure>
  );
}
