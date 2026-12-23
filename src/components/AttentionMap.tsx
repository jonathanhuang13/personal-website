import { useId, useState } from "react";
import Dimensions from "./Dimensions";
import { attentionHead, dot, WQ, WK } from "./layerMath";
import "../styles/attention.css";

type Role = "query" | "key";
type Rows = Record<Role, number>;
type Cell = { role: Role; i: number; j: number };
const weights = { query: WQ, key: WK };
const symbols = { query: "Q", key: "K" };

function format(n: number) {
  return (Math.abs(n) < 0.005 ? 0 : n).toFixed(2).replace("-", "−");
}

function Input({
  input,
  tokens,
  selected,
}: {
  input: number[][];
  tokens: string[];
  selected?: number;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const peak = Math.max(...input.flat().map(Math.abs));

  return (
    <div className="projection-input">
      <div
        className="input-preview"
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setOpen(false);
        }}
      >
        <button
          aria-describedby={id}
          aria-expanded={open}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") setOpen(true);
          }}
          onFocus={(e) => {
            if (e.currentTarget.matches(":focus-visible")) setOpen(true);
          }}
          onBlur={() => setOpen(false)}
          onClick={(e) => {
            e.currentTarget.focus();
            setOpen(!open || e.detail === 0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
        >
          <span>
            Input <var>X</var>
          </span>
          <span className="input-squares" aria-hidden="true">
            {input.map((r, i) => (
              <span key={i} data-lit={i === selected}>
                {r.map((n, j) => (
                  <i key={j} style={{ opacity: 0.25 + (0.75 * Math.abs(n)) / (peak || 1) }} />
                ))}
              </span>
            ))}
          </span>
        </button>
        <div id={id} role="tooltip" hidden={!open}>
          <div className="input-values">
            <div>
              {tokens.map((token, i) => (
                <div key={i} data-lit={i === selected}>
                  {token}
                </div>
              ))}
            </div>
            <div className="bracket">
              {input.map((r, i) => (
                <div key={i} data-lit={i === selected}>
                  {r.map((n, j) => (
                    <span key={j}>{format(n)}</span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <Dimensions rows={input.length} columns={input[0].length} />
    </div>
  );
}

function DotProduct({
  q,
  k,
  names,
  rotated,
}: {
  rotated: boolean;
  q: number[];
  k: number[];
  names: Record<Role, string>;
}) {
  const term = (n: number) =>
    rotated ? format(n) : String(Number(n.toFixed(6))).replace("-", "−");

  return (
    <div className="projection-dot">
      <div className="dot-terms">
        {q.map((n, i) => (
          <div key={i}>
            <span className="query">{format(n)}</span>
            <span>×</span>
            <span className="key">{term(k[i])}</span>
            {!rotated && <span className="dot-product">{term(n * k[i])}</span>}
          </div>
        ))}
      </div>
      <div className="dot-total">
        <var className="query">
          q<sub>{names.query}</sub>
        </var>{" "}
        ·{" "}
        <var className="key">
          k<sub>{names.key}</sub>
        </var>{" "}
        = <strong>{term(dot(q, k))}</strong>
      </div>
    </div>
  );
}

function ScoreMatrix({
  scores,
  tokens,
  selected,
  preview,
  select,
}: {
  scores: number[][];
  tokens: string[];
  selected: Rows;
  preview: (rows?: Rows) => void;
  select: (rows: Rows) => void;
}) {
  return (
    <>
      <div className="projection-fork score-join" aria-hidden="true" />
      <div className="score-formula">
        Scores = <var className="query">Q</var>
        <var className="key">
          K<sup>T</sup>
        </var>
      </div>
      <table className="score-matrix" aria-label="Unscaled scores by query row and key column">
        <thead>
          <tr>
            <th aria-label="Query" />
            {tokens.map((token, key) => (
              <th key={key} scope="col" data-lit={selected.key === key}>
                {token}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {scores.map((values, query) => (
            <tr key={query}>
              <th scope="row" data-lit={selected.query === query}>
                {tokens[query]}
              </th>
              {values.map((score, key) => {
                const rows = { query, key };
                const active = selected.query === query && selected.key === key;

                return (
                  <td key={key}>
                    <button
                      aria-label={`Query ${tokens[query]}, key ${tokens[key]}, score ${format(score)}`}
                      data-lit={active}
                      onPointerEnter={(e) => {
                        if (e.pointerType === "mouse") preview(rows);
                      }}
                      onPointerLeave={() => preview()}
                      onFocus={(e) => {
                        if (e.currentTarget.matches(":focus-visible")) preview(rows);
                      }}
                      onBlur={() => preview()}
                      onClick={() => select(rows)}
                    >
                      {format(score)}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export function ProjectionOutput({
  role,
  result,
  tokens,
  selected,
  column,
  rotated,
  pair,
  inspect,
  select,
}: {
  role: Role;
  result: number[][];
  tokens: string[];
  selected: number;
  column?: number;
  rotated?: boolean;
  pair?: number;
  inspect?: (cell?: Cell) => void;
  select: (i: number, k: number) => void;
}) {
  const label = symbols[role];

  return (
    <div className="projection-output">
      {rotated ? (
        <span className="rotated-label">
          RoPE(<var>{label}</var>)
        </span>
      ) : (
        <var>{label}</var>
      )}
      <div className="bracket projection-result">
        {result.map((r, i) => (
          <div key={i} data-lit={i === selected}>
            <button
              className="projection-row-label"
              aria-pressed={i === selected}
              onClick={() => select(i, 0)}
            >
              {tokens[i]}
            </button>
            {r.map((n, k) => {
              const cell = { role, i, j: k };

              return (
                <button
                  key={k}
                  aria-label={
                    label + " for " + tokens[i] + ", component " + (k + 1) + ", " + format(n)
                  }
                  data-pair={pair === undefined ? undefined : Math.floor(k / 2)}
                  data-selected-pair={pair === Math.floor(k / 2)}
                  data-lit={i === selected && column === k}
                  onPointerEnter={(e) => {
                    if (e.pointerType === "mouse") inspect?.(cell);
                  }}
                  onPointerLeave={() => inspect?.()}
                  onFocus={(e) => {
                    if (e.currentTarget.matches(":focus-visible")) inspect?.(cell);
                  }}
                  onBlur={() => inspect?.()}
                  onClick={() => select(i, k)}
                >
                  {format(n)}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <Dimensions rows={result.length} columns={result[0].length} columnLabel="Head dimension" />
    </div>
  );
}

export default function AttentionMap({
  input,
  tokens,
  step,
  row,
  setRow,
  part,
  setHover,
}: {
  input: number[][];
  tokens: string[];
  step: string;
  row: Rows;
  setRow: (next: Rows) => void;
  part: string;
  setHover: (value?: string) => void;
}) {
  const model = attentionHead(input);
  const [hovered, setPreview] = useState<Cell & { step: string }>();
  const preview = hovered?.step === step ? hovered : undefined;
  const [columns, setColumns] = useState({ query: 0, key: 0 });
  const fromText = part === "query" || part === "key" ? part : undefined;
  const current = step === "query" || step === "key" ? step : undefined;
  const focus = current ?? preview?.role ?? fromText;
  const rotated = step === "rope-summary";
  const matrices = rotated ? { query: model.rotatedQ, key: model.rotatedK } : model;
  const [scorePreview, setScorePreview] = useState<Rows>();
  const selected = { ...(rotated && scorePreview ? scorePreview : row) };
  if (preview) selected[preview.role] = preview.i;

  const showWork = focus && step !== "dot" && !rotated;

  function inspect(cell?: Cell) {
    setPreview(cell ? { ...cell, step } : undefined);
    setHover(cell?.role);
  }

  function calculation(role: Role) {
    const i = selected[role];
    const j = preview?.j ?? columns[role];

    return (
      <div className={"projection-work " + role}>
        <var>
          x<sub>{tokens[i]}</sub>
        </var>
        <div className="bracket">
          {input[i].map((n, k) => (
            <span key={k}>{format(n)}</span>
          ))}
        </div>
        ×
        <div className="bracket">
          {weights[role].map((r, k) => (
            <span key={k}>{format(r[j])}</span>
          ))}
        </div>
        = <strong>{format(model[role][i][j])}</strong>
      </div>
    );
  }

  function branch(role: Role) {
    const label = symbols[role];

    const w = weights[role];
    const result = matrices[role];
    const j = preview?.j ?? columns[role];
    const highlight = current === role;

    return (
      <div className={"projection-branch " + role} key={role}>
        {current && (
          <>
            <div className="projection-source">
              <var>X</var>
              <div className="bracket">
                {input.map((r, i) => (
                  <div key={i} data-lit={i === selected[role]}>
                    {r.map((n, k) => (
                      <span key={k}>{format(n)}</span>
                    ))}
                  </div>
                ))}
              </div>
              <Dimensions rows={input.length} columns={input[0].length} />
            </div>
            <span className="projection-operator">×</span>
            <div className="projection-operand">
              <var>
                W<sub>{label}</sub>
              </var>
              <div className="bracket">
                {w.map((r, i) => (
                  <div key={i}>
                    {r.map((n, k) => (
                      <span key={k} data-lit={highlight && j === k}>
                        {format(n)}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
              <Dimensions
                rows={w.length}
                columns={w[0].length}
                rowLabel="Embedding dimension"
                columnLabel="Head dimension"
              />
            </div>
            <span className="projection-operator">=</span>
          </>
        )}
        <ProjectionOutput
          role={role}
          rotated={rotated}
          result={result}
          tokens={tokens}
          selected={selected[role]}
          column={highlight ? j : undefined}
          inspect={inspect}
          select={(i, k) => {
            setColumns({ ...columns, [role]: k });
            setRow({ ...row, [role]: i });
          }}
        />
        {!current && !rotated && (
          <div className="projection-token">
            <var>
              {label.toLowerCase()}
              <sub>{tokens[selected[role]]}</sub>
            </var>
          </div>
        )}
      </div>
    );
  }

  const intro = step === "queries";

  return (
    <div
      className="attention-map"
      data-intro={intro}
      data-scores={rotated}
      role="group"
      aria-label={rotated ? "Rotated queries and keys" : "Queries and keys"}
    >
      <Input input={input} tokens={tokens} selected={focus ? selected[focus] : undefined} />
      <div className="projection-fork" aria-hidden="true" />
      <div className="projection-formulas">
        {(["query", "key"] as const).map((role) => (
          <var
            className={"projection-formula " + role}
            key={role}
            data-dim={!!current && current !== role}
          >
            {symbols[role]} = <span>X</span> W<sub>{symbols[role]}</sub>
          </var>
        ))}
      </div>
      {!intro && (
        <>
          <div className="projection-pair" data-single={!!current}>
            {current ? (
              branch(current)
            ) : (
              <>
                {branch("query")}
                {branch("key")}
              </>
            )}
          </div>
          {showWork && calculation(focus)}
          {rotated && (
            <ScoreMatrix
              scores={model.rawScores}
              tokens={tokens}
              selected={selected}
              preview={setScorePreview}
              select={setRow}
            />
          )}
          {(step === "dot" || rotated) && (
            <DotProduct
              rotated={rotated}
              q={matrices.query[selected.query]}
              k={matrices.key[selected.key]}
              names={{ query: tokens[selected.query], key: tokens[selected.key] }}
            />
          )}
          {!rotated && (
            <div className="projection-next" aria-hidden="true">
              <div>
                <span>
                  RoPE(<var>Q</var>)
                </span>
                <span>
                  RoPE(<var>K</var>)
                </span>
              </div>
              <div className="projection-fork" />
              <span>Scaled scores</span>
              <span>Causal mask</span>
              <span>Softmax</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
