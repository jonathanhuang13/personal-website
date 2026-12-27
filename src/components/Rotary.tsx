import { useEffect, useRef, useState } from "react";
import { attentionHead, dot, rotate, rotatePair, rotationRates } from "./layerMath";
import { ProjectionOutput } from "./AttentionMap";
import "../styles/rotary.css";

const roles = ["query", "key"] as const;

type Rows = Record<(typeof roles)[number], number>;

// Small illustrative vectors before rotation or scaling.
const becauseQuery = [1, 2, 0, 1];

const wordKeys = {
  The: [0, 1, 2, 0],
  dog: [2, 1, 1, 2],
  chased: [1, 1, 2, 1],
  the: [0, 0, 2, 1],
  cat: [1, 0, 2, 2],
  because: [2, 1, 0, 1],
};

export type Word = keyof typeof wordKeys;

const sentences: Word[][] = [
  ["The", "dog", "chased", "the", "cat", "because"],
  ["The", "cat", "chased", "the", "dog", "because"],
];

export function WordOrder({ selected, select }: { selected: Word; select: (word: Word) => void }) {
  const [preview, setPreview] = useState<Word>();
  const word = preview ?? selected;

  return (
    <figure className="word-order">
      {sentences.map((sentence) => {
        const key = wordKeys[word];

        return (
          <div key={sentence.join(" ")}>
            <div className="order-sentence">
              {sentence.map((token) => (
                <button
                  key={token}
                  className={token === word ? "key" : ""}
                  data-query={token === "because"}
                  aria-label={`Use the key for ${token}`}
                  aria-pressed={selected === token}
                  onPointerEnter={(e) => {
                    if (e.pointerType === "mouse") setPreview(token);
                  }}
                  onPointerLeave={() => setPreview(undefined)}
                  onFocus={(e) => {
                    if (e.currentTarget.matches(":focus-visible")) setPreview(token);
                  }}
                  onBlur={() => setPreview(undefined)}
                  onClick={() => select(token)}
                >
                  {token}
                </button>
              ))}
            </div>
            <div className="order-product">
              <div className="query">
                <var>
                  Q<sub>because</sub>
                </var>
                <span className="bracket">{becauseQuery.join(" ")}</span>
              </div>
              <span>·</span>
              <div className="key">
                <var>
                  K<sub>{word}</sub>
                </var>
                <span className="bracket">{key.join(" ")}</span>
              </div>
              <span className="math-operator">=</span>
              <div>
                <span>Score</span>
                <output>{dot(becauseQuery, key)}</output>
              </div>
            </div>
          </div>
        );
      })}
      <figcaption>
        The attention score is the same even though the two sentences are meaningfully different.
      </figcaption>
    </figure>
  );
}

function numeric(n: number) {
  return (Math.abs(n) < 0.005 ? 0 : n).toFixed(2).replace("-", "−");
}

// Interpolate the rotation so both pairs keep their lengths throughout a turn.
function useRotationProgress(after: boolean) {
  const target = after ? 1 : 0;
  const [progress, setProgress] = useState<number>(target);
  const previous = useRef(progress);

  useEffect(() => {
    const start = performance.now();
    const from = previous.current;

    if (from === target) return;

    const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 750;
    let frame: number;

    function draw(now: number) {
      const t = duration ? Math.max(0, Math.min(1, (now - start) / duration)) : 1;
      const ease = t * t * (3 - 2 * t);
      const next = from + (target - from) * ease;

      previous.current = next;
      setProgress(next);
      if (t < 1) frame = requestAnimationFrame(draw);
    }

    frame = requestAnimationFrame(draw);

    return () => cancelAnimationFrame(frame);
  }, [target]);

  return progress;
}

function Plane({
  vectors,
  angles,
  names,
}: {
  vectors: number[][];
  angles: number[];
  names: string[];
}) {
  const scale = 107 / Math.max(...vectors.map((v) => Math.hypot(...v)), 0.001);
  const ends = vectors.map((v, i) => rotatePair(v, angles[i]));
  const directions = ends.map(([x, y]) => Math.atan2(-y, x));
  const tips = ends.map(([x, y]) => [x * scale, -y * scale]);
  const difference = directions[1] - directions[0];
  const delta = Math.atan2(Math.sin(difference), Math.cos(difference));
  const point = (r: number, a: number) => [r * Math.cos(a), r * Math.sin(a)].join(" ");

  return (
    <svg
      className="rope-plane"
      viewBox="-230 -147 460 294"
      role="img"
      aria-label={`Query for ${names[0]} rotated ${Math.round(angles[0])} degrees, key for ${names[1]} rotated ${Math.round(angles[1])} degrees`}
    >
      <g stroke="currentColor" fill="none" opacity=".18">
        <circle r="112" />
        <path d="M-126 0H126 M0 -126V126" />
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M106 0H112" transform={`rotate(${i * 30})`} />
        ))}
      </g>
      <path
        d={`M0 0 L${point(30, directions[0])} A30 30 0 0 ${Number(delta > 0)} ${point(30, directions[1])}Z`}
        fill="currentColor"
        opacity=".1"
      />
      {roles.map((role, i) => {
        const v = vectors[i];
        const length = scale * Math.hypot(...v);
        const origin = (-Math.atan2(v[1], v[0]) * 180) / Math.PI;
        const turn = angles[i];
        const r = length * 0.82;
        const rad = (-turn * Math.PI) / 180;

        return (
          <g key={role} className={role} transform={`rotate(${origin})`}>
            <path d={`M0 0H${length}`} stroke="currentColor" strokeDasharray="3 4" opacity=".42" />
            {Math.abs(turn) > 0.01 && (
              <path
                d={`M${r} 0 A${r} ${r} 0 ${Number(Math.abs(turn) > 180)} ${Number(turn < 0)} ${point(r, rad)}`}
                fill="none"
                stroke="currentColor"
                opacity=".42"
                strokeDasharray="2 3"
              />
            )}
            <g transform={`rotate(${-turn})`}>
              <path d={`M0 0H${Math.max(0, length - 5)}`} stroke="currentColor" strokeWidth="2.3" />
              <path d={`M${length} 0l-9 -4v8Z`} fill="currentColor" />
            </g>
          </g>
        );
      })}
      <circle r="2.7" fill="currentColor" />
      {roles.map((role, i) => {
        const [x, y] = tips[i];
        const right = x >= 0;
        const below = y > tips[1 - i][1] || (y === tips[1 - i][1] && i === 0);

        return (
          <text
            key={role}
            className={role}
            x={x + (right ? 9 : -9)}
            y={y + (below ? 21 : -9)}
            textAnchor={right ? "start" : "end"}
          >
            {i === 0 ? "Q" : "K"}
            <tspan dy="6">{names[i]}</tspan>
          </text>
        );
      })}
    </svg>
  );
}

function Rotation({ angle, vector, role }: { angle: number; vector: number[]; role: string }) {
  const theta = Math.round(angle) + "°";
  const result = rotatePair(vector, angle);

  return (
    <div className={"rope-equation " + role}>
      <var>{role === "query" ? "Q" : "K"}′</var> =
      <div className="bracket rope-trig">
        <span>cos {theta}</span>
        <span>−sin {theta}</span>
        <span>sin {theta}</span>
        <span>cos {theta}</span>
      </div>
      <div className="bracket">
        {vector.map((n, i) => (
          <span key={i}>{numeric(n)}</span>
        ))}
      </div>
      =
      <div className="bracket">
        {result.map((n, i) => (
          <span key={i}>{numeric(n)}</span>
        ))}
      </div>
    </div>
  );
}

function rotationCaption(before: number, after: number, progress: number) {
  if (progress === 0)
    return "Before rotation, the dot product measures alignment without position.";

  if (progress < 1) return "Both pairs contribute to the dot product.";

  if (Math.abs(after - before) < 1e-9)
    return "The vectors rotate together, so their dot product stays the same.";

  return after > before
    ? "After rotation, the larger dot product means the vectors are more closely aligned."
    : "After rotation, the smaller dot product means the vectors are less closely aligned.";
}

function PairSum({ q, k, pair }: { q: number[]; k: number[]; pair: number }) {
  const first = dot(q.slice(0, 2), k.slice(0, 2));
  const second = dot(q.slice(2), k.slice(2));
  const term = numeric(second);

  return (
    <div className="rope-product">
      <var className="query">Q</var> · <var className="key">K</var> ={" "}
      <button data-pair="0" aria-pressed={pair === 0} aria-description="Show pair 1">
        {numeric(first)}
      </button>{" "}
      +{" "}
      <button data-pair="1" aria-pressed={pair === 1} aria-description="Show pair 2">
        {term.startsWith("−") ? `(${term})` : term}
      </button>{" "}
      = <output>{numeric(first + second)}</output>
    </div>
  );
}

export default function Rotary({ input, tokens, row, setRow, after, pair }: RotaryProps) {
  const model = attentionHead(input);
  const progress = useRotationProgress(after);
  const vectors = roles.map((role) => model[role][row[role]].slice(2 * pair, 2 * pair + 2));
  const angles = roles.map((role) => row[role] * rotationRates[pair] * progress);

  const rotated = {
    query: model.query.map((v, i) => rotate(v, i * progress)),
    key: model.key.map((v, i) => rotate(v, i * progress)),
  };

  const before = dot(model.query[row.query], model.key[row.key]);
  const score = dot(rotated.query[row.query], rotated.key[row.key]);

  return (
    <div className="rotary rotation-preview">
      <div className="projection-pair" data-single="false">
        {roles.map((role) => (
          <div key={role} className={"projection-branch " + role}>
            <ProjectionOutput
              role={role}
              pair={pair}
              tokens={tokens}
              selected={row[role]}
              result={rotated[role]}
              select={(index) => setRow({ ...row, [role]: index })}
            />
          </div>
        ))}
      </div>
      <Plane names={roles.map((role) => tokens[row[role]])} vectors={vectors} angles={angles} />
      <div className="rope-math">
        {roles.map((role, i) => (
          <Rotation key={role} role={role} angle={angles[i]} vector={vectors[i]} />
        ))}
      </div>
      <div className="rotation-summary">
        <PairSum pair={pair} q={rotated.query[row.query]} k={rotated.key[row.key]} />
        <div className="rotation-caption">{rotationCaption(before, score, progress)}</div>
      </div>
    </div>
  );
}

type RotaryProps = {
  input: number[][];
  tokens: string[];
  row: Rows;
  setRow: (rows: Rows) => void;
  after: boolean;
  pair: number;
};
