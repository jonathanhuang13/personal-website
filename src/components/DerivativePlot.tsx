import { createElement, useState, type PointerEvent, type ReactNode } from "react";
import "../styles/derivative.css";

export const h = 0.01;
const min = -3;
const max = 2;
const f = (x: number) => 3 * x * x + 4 * x - 6;
const X = (x: number) => 270 + 72 * x;
const Y = (y: number) => 178 - 8 * y;

const curve = Array.from({ length: 251 }, (_, i) => {
  const x = min + i / 50;

  return `${i ? "L" : "M"}${X(x)} ${Y(f(x))}`;
}).join(" ");

function decimal(number: number, digits: number) {
  return number.toFixed(digits).replace("-", "−");
}

// Native MathML keeps dynamic values on the same math axis as the static expressions.
const math = (...terms: ReactNode[]) => createElement("math", { display: "block" }, ...terms);
const row = (...terms: ReactNode[]) => createElement("mrow", null, ...terms);
const variable = (name: string) => createElement("mi", null, name);
const number = (value: string | number) => createElement("mn", null, value);
const op = (symbol: string) => createElement("mo", null, symbol);
const paren = (symbol: "(" | ")") => createElement("mo", { lspace: "0", rspace: "0" }, symbol);
const parens = (term: ReactNode) => row(paren("("), term, paren(")"));
const fraction = (top: ReactNode, bottom: ReactNode) => createElement("mfrac", null, top, bottom);

const pointTerm = (name: "base" | "offset", term: ReactNode) =>
  createElement("mrow", { className: name + "-point" }, term);

const input = variable("x");
const fx = row(variable("f"), parens(input));

const polynomial = row(
  number(3),
  createElement("msup", null, input, number(2)),
  op("+"),
  number(4),
  input,
  op("−"),
  number(6),
);

const derivative = fraction(variable("d"), row(variable("d"), input));
const gap = createElement("mspace", { width: "0.18em" });

const difference = fraction(
  row(
    pointTerm("offset", row(variable("f"), parens(row(input, op("+"), number(h))))),
    op("−"),
    pointTerm("base", fx),
  ),
  number(h),
);

export default function DerivativePlot({ active }: { active: boolean }) {
  const [selected, setSelected] = useState(1);
  const [hover, setHover] = useState<number>();
  const x = hover ?? selected;
  const value = f(x);
  const next = f(x + h);
  const currentText = decimal(value, 4);
  const nextText = decimal(next, 4);
  const subtrahend = value < 0 ? parens(number(currentText)) : number(currentText);
  const estimate = (next - value) / h;
  const slope = 6 * x + 4;
  const secant = (at: number) => Y(value + estimate * (at - x));
  const end = x + h;
  // Separate the dots by 14 SVG units along the secant without changing the data.
  const dx = X(end) - X(x);
  const dy = Y(next) - Y(value);
  const scale = 14 / Math.hypot(dx, dy);
  const markerX = X(x) + dx * scale;
  const markerY = Y(value) + dy * scale;
  const labelOnLeft = estimate >= 0;
  const labelX = X(x) + (labelOnLeft ? -10 : 10);

  function tickVisible(px: number, py: number) {
    const distance = labelOnLeft ? labelX - px : px - labelX;

    return distance < -10 || distance > 145 || py < Y(value) - 46 || py > Y(value) + 3;
  }

  function point(event: PointerEvent<HTMLInputElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));

    return Math.round((min + (max - min) * fraction) * 100) / 100;
  }

  return (
    <div className="derivative-plot" inert={!active}>
      <div className="function-title">{math(fx, op("="), polynomial)}</div>
      <div className="parabola">
        <svg viewBox="0 0 500 260" aria-hidden="true">
          <defs>
            <clipPath id="tangent-bounds">
              <rect x="28" y="10" width="450" height="238" />
            </clipPath>
          </defs>
          {[-5, 0, 5, 10, 15].map((tick) => (
            <g key={tick}>
              <line
                x1="28"
                x2="478"
                y1={Y(tick)}
                y2={Y(tick)}
                stroke="currentColor"
                opacity={tick === 0 ? 0.6 : 0.12}
              />
              <text
                x={X(0) - 9}
                y={Y(tick) + 5}
                textAnchor="end"
                opacity={tickVisible(X(0) - 16, Y(tick)) ? 1 : 0}
              >
                {tick}
              </text>
            </g>
          ))}
          <path d="M270 10V248" stroke="currentColor" opacity=".6" />
          {[-3, -2, -1, 1, 2].map((tick) => (
            <text
              key={tick}
              x={X(tick)}
              y={Y(0) + (tick === -2 ? -9 : 18)}
              textAnchor="middle"
              opacity={tickVisible(X(tick), Y(0) + (tick === -2 ? -14 : 13)) ? 1 : 0}
            >
              {tick}
            </text>
          ))}
          <text x="485" y="182" fontStyle="italic">
            x
          </text>
          <text x="279" y="18" fontStyle="italic">
            y
          </text>
          <path d={curve} stroke="currentColor" fill="none" strokeWidth="2.2" />
          <g stroke="var(--accent)" clipPath="url(#tangent-bounds)">
            <line
              x1={X(min - 1)}
              x2={X(max + 1)}
              y1={secant(min - 1)}
              y2={secant(max + 1)}
              strokeWidth="2"
            />
            <path
              d={`M${X(x)} ${Y(value)}H${markerX}V${markerY}`}
              strokeDasharray="2 1"
              fill="none"
            />
          </g>
          <g className="slope-points">
            <circle className="base-point" cx={X(x)} cy={Y(value)} r="3.8" />
            <circle className="offset-point" cx={markerX} cy={markerY} r="3.8" />
            <text
              className="base-point"
              x={labelX}
              y={Y(value) - (labelOnLeft ? 10 : 31)}
              textAnchor={labelOnLeft ? "end" : "start"}
            >
              ({decimal(x, 2)}, {decimal(value, 2)})
            </text>
            <text
              className="offset-point"
              x={labelX}
              y={Y(value) - (labelOnLeft ? 31 : 10)}
              textAnchor={labelOnLeft ? "end" : "start"}
            >
              ({decimal(end, 2)}, {decimal(next, 2)})
            </text>
          </g>
        </svg>
        <input
          type="range"
          aria-label="Point on the parabola"
          min={min}
          max={max}
          step="0.01"
          value={x}
          aria-valuetext={`From (${x}, ${currentText}) to (${decimal(end, 2)}, ${nextText}), rise ${decimal(next - value, 4)}, run ${h}, slope ${decimal(slope, 2)}`}
          onPointerMove={(event) => setHover(point(event))}
          onPointerLeave={() => setHover(undefined)}
          onPointerCancel={() => setHover(undefined)}
          onPointerUp={(event) => setSelected(point(event))}
          onChange={(event) => {
            setHover(undefined);
            setSelected(event.target.valueAsNumber);
          }}
        />
      </div>
      <div className="slope-work">
        <div className="slope-calculation">
          <div className="slope-label">Estimated slope</div>
          {math(derivative, gap, fx)}
          <span className="relation">{math(op("≈"))}</span>
          {math(difference)}
          <span className="relation">{math(op("="))}</span>
          {math(
            fraction(
              row(pointTerm("offset", number(nextText)), op("−"), pointTerm("base", subtrahend)),
              number(h),
            ),
          )}
          <span className="relation">{math(op("="))}</span>
          <strong>{math(number(decimal(estimate, 2)))}</strong>
        </div>
        <div className="slope-calculation">
          <div className="slope-label">Exact slope</div>
          {math(derivative, gap, parens(polynomial))}
          <span className="relation">{math(op("="))}</span>
          {math(number(6), input, op("+"), number(4))}
          <span className="relation">{math(op("="))}</span>
          {math(number(6), parens(pointTerm("base", number(decimal(x, 2)))), op("+"), number(4))}
          <span className="relation">{math(op("="))}</span>
          <strong>{math(number(decimal(slope, 2)))}</strong>
        </div>
      </div>
    </div>
  );
}
