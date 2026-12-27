import { useState } from "react";
import "../styles/softmax.css";

const x = (n: number) => 290 + 80 * n;
const y = (n: number) => 262 - 30 * n;

const curve = Array.from({ length: 151 }, (_, i) => {
  const n = -3 + i / 30;

  return x(n) + "," + y(Math.exp(n));
}).join(" ");

export function Exponential() {
  const [score, setScore] = useState(-1);
  const value = Math.exp(score);
  const label = score.toFixed(1).replace("-", "−");

  return (
    <div className="exp-plot">
      <div className="exp-result">
        <var>e</var>
        <sup>{label}</sup> = <strong>{value.toFixed(3)}</strong>
      </div>
      <svg viewBox="0 0 500 310" role="img" aria-label="Exponential curve passing through (0, 1)">
        {[1, 2, 4, 6, 8].map((n) => (
          <g key={n}>
            <path className="exp-grid" d={`M50 ${y(n)}H450`} />
            <text x="35" y={y(n) + 5} textAnchor="end">
              {n}
            </text>
          </g>
        ))}
        <path className="exp-axis" d="M50 262H465 M290 262V14" />
        {[-3, -2, -1, 0, 1, 2].map((n) => (
          <text key={n} x={x(n)} y="290" textAnchor="middle">
            {String(n).replace("-", "−")}
          </text>
        ))}
        <text className="exp-symbol" x="477" y="268">
          x
        </text>
        <text className="exp-symbol" x="463" y="45">
          e
          <tspan dy="-9" fontSize="16">
            x
          </tspan>
        </text>
        <polyline points={curve} fill="none" stroke="var(--green)" strokeWidth="3" />
        <path
          d={`M${x(score)} 262V${y(value)}H50`}
          stroke="var(--blue)"
          strokeDasharray="4 4"
          fill="none"
        />
        <circle
          cx={x(score)}
          cy={y(value)}
          r="6"
          fill="var(--blue)"
          stroke="var(--color-paper)"
          strokeWidth="2"
        />
      </svg>
      <input
        type="range"
        min="-3"
        max="2"
        step="0.1"
        value={score}
        aria-label="Score x"
        aria-valuetext={`Score ${score}, exponential ${value.toFixed(3)}`}
        onChange={(e) => setScore(e.currentTarget.valueAsNumber)}
      />
      <p>
        Even when <var>x</var> is negative,{" "}
        <var>
          e<sup>x</sup>
        </var>{" "}
        is positive.
      </p>
    </div>
  );
}
