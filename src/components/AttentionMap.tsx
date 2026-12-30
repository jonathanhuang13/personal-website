import { renderToString } from "katex";
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Dimensions from "./Dimensions";
import { attentionHead, dot, WQ, WK, WV, WO } from "./layerMath";
import "../styles/attention.css";

type Role = "query" | "key";
type Rows = Record<Role, number>;
type Cell = { role: Role; i: number; j: number };
const weights = { query: WQ, key: WK, value: WV };
const symbols = { query: "Q", key: "K", value: "V" };

export function format(n: number) {
  if (n === -Infinity) return "−∞";

  return (Math.abs(n) < 0.005 ? 0 : n).toFixed(2).replace("-", "−");
}

function formatWeight(weight: number) {
  return weight > 0 && weight < 0.005 ? "<0.01" : format(weight);
}

function MatrixPreview({
  values,
  tokens,
  selected,
  children,
}: {
  values: number[][];
  tokens?: string[];
  selected?: number;
  children: ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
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
          e.currentTarget.focus({ preventScroll: true });
          setOpen(
            !open ||
              e.detail === 0 ||
              (e.currentTarget.matches(":hover") && matchMedia("(hover: hover)").matches),
          );
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      >
        {children}
      </button>
      <div id={id} role="tooltip" hidden={!open}>
        <div className="input-values">
          {tokens && (
            <div>
              {tokens.map((token, i) => (
                <div key={i} data-lit={i === selected}>
                  {token}
                </div>
              ))}
            </div>
          )}
          <div className="bracket">
            {values.map((r, i) => (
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
  );
}

function ProjectionFormula({
  role,
  preview = false,
  rotated = false,
}: {
  role: keyof typeof symbols;
  preview?: boolean;
  rotated?: boolean;
}) {
  const rotate = rotated && role !== "value";

  const weight = (
    <var className={role}>
      W<sub>{symbols[role]}</sub>
    </var>
  );

  return (
    <>
      <var>{symbols[role]}</var> <span className="math-operator">=</span>{" "}
      {rotate && <span className="rope-function">RoPE(</span>}
      <var className="input-matrix">X</var>
      {preview ? <MatrixPreview values={weights[role]}>{weight}</MatrixPreview> : weight}
      {rotate && <span className="rope-function">)</span>}
    </>
  );
}

function WeightsFormula() {
  return (
    <>
      <var className="attention-weights">Weights</var> <span className="math-operator">=</span>{" "}
      softmax(masked_scores)
    </>
  );
}

function ProjectionFormulas({
  active,
  preview = false,
  rotated = false,
}: {
  active?: Role;
  preview?: boolean;
  rotated?: boolean;
}) {
  return (
    <div className="projection-formulas" data-anchor="projection-formulas">
      {(["query", "key"] as const).map((role) => (
        <div
          className={"projection-formula " + role}
          key={role}
          data-dim={!!active && role !== active}
        >
          <ProjectionFormula role={role} preview={preview} rotated={rotated} />
        </div>
      ))}
    </div>
  );
}

export function Input({
  input,
  tokens,
  selected,
}: {
  input: number[][];
  tokens: string[];
  selected?: number;
}) {
  const peak = Math.max(...input.flat().map(Math.abs));

  return (
    <div className="projection-input" data-anchor="head-input">
      <MatrixPreview values={input} tokens={tokens} selected={selected}>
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
      </MatrixPreview>
      <Dimensions rows={input.length} columns={input[0].length} />
    </div>
  );
}

export function AverageMatrix({
  tokens,
  weights,
  explainZeros,
}: {
  tokens: string[];
  weights: number[][];
  explainZeros: boolean;
}) {
  const [cell, setCell] = useState<Rows>();
  const { query, key } = cell ?? { query: 4, key: 3 };

  const weight = weights[query][key];

  let caption = (
    <>
      <code>{tokens[query]}</code> takes <strong>{weight === 1 / 3 ? "33⅓" : weight * 100}%</strong>{" "}
      from <code>{tokens[key]}</code>.
    </>
  );

  if (explainZeros && !cell) {
    caption = (
      <>
        Each <code>0.00</code> marks a future token.
      </>
    );
  } else if (explainZeros && weight === 0) {
    caption = (
      <>
        <code>{tokens[query]}</code> can’t attend to <code>{tokens[key]}</code> yet.
      </>
    );
  }

  return (
    <>
      <ScoreMatrix step="averages" tokens={tokens} scores={weights} preview={setCell} />
      <div className="embedding-caption">{caption}</div>
    </>
  );
}

const rootFour = renderToString(String.raw`\sqrt{4}`);

export function RootFour() {
  return <span className="inline-root" dangerouslySetInnerHTML={{ __html: rootFour }} />;
}

export function Fraction({ top, bottom }: { top: ReactNode; bottom: ReactNode }) {
  return (
    <span className="score-fraction">
      <span>{top}</span>
      <span>{bottom}</span>
    </span>
  );
}

export function ScoreFormula({ step }: { step: string }) {
  const product = (
    <>
      <var className="query">Q</var>
      <var className="key">
        K<sup>T</sup>
      </var>
    </>
  );

  if (step === "mask" || step === "softmax")
    return <div className="score-formula">Masked scores</div>;

  return (
    <div className="score-formula">
      <var>Scores</var> <span className="math-operator">=</span>{" "}
      {step === "scaling" ? <Fraction top={product} bottom={<RootFour />} /> : product}
    </div>
  );
}

function WeightCalculation({
  scores,
  column,
  weight,
}: {
  scores: number[];
  column: number;
  weight: number;
}) {
  const terms = scores.map(Math.exp);
  const sum = terms.reduce((total, term) => total + term, 0);
  const percent = weight * 100;
  const numerator = terms[column];
  const displayTerm = (n: number) => (n > 0 && n < 1 ? n.toPrecision(3) : format(n));

  return (
    <div className="score-detail weight-calculation">
      <Fraction
        top={
          <>
            <var>e</var>
            <sup>{format(scores[column])}</sup>
          </>
        }
        bottom={
          <>
            ∑ <var>e</var>
            <sup>s</sup>
          </>
        }
      />
      ≈
      <Fraction top={displayTerm(numerator)} bottom={displayTerm(sum)} />≈{" "}
      <strong>{percent > 0 && percent < 0.01 ? "<0.01" : percent.toFixed(2)}%</strong>
    </div>
  );
}

export function PositionQuestion() {
  return (
    <div
      className="attention-map position-question"
      role="group"
      aria-label="What happens to each query and key before we calculate scores?"
    >
      <div className="projection-input" data-anchor="head-input">
        Input <var>X</var>
      </div>
      <div className="projection-fork" aria-hidden="true" />
      <ProjectionFormulas />
      <div className="projection-pair">
        <span className="rotated-label query">
          <span className="flow-arrow" aria-hidden="true" />?
        </span>
        <span className="rotated-label key">
          <span className="flow-arrow" aria-hidden="true" />?
        </span>
      </div>
      <div className="projection-fork score-join" aria-hidden="true" />
      <ScoreFormula step="rope-question" />
    </div>
  );
}

function ScoreMatrix({
  step,
  scores,
  tokens,
  selected,
  preview,
  select,
}: {
  step: string;
  scores: number[][];
  tokens: string[];
  selected?: Rows;
  preview: (rows?: Rows) => void;
  select?: (rows: Rows) => void;
}) {
  const averaging = step === "averages";
  const showingWeights = averaging || step === "attention-weights";
  const corner = useRef<HTMLTableCellElement>(null);

  useLayoutEffect(() => {
    const header = corner.current;
    const panel = header?.closest<HTMLElement>(".layer-content");
    if (!header || !panel) return;

    // The table includes row labels to the left of the brackets.
    const align = () => {
      panel.style.setProperty("--matrix-gutter", header.getBoundingClientRect().width + "px");
    };

    const observer = new ResizeObserver(align);

    align();
    observer.observe(header);

    return () => {
      observer.disconnect();
      panel.style.removeProperty("--matrix-gutter");
    };
  }, []);

  return (
    <>
      {!showingWeights && <ScoreFormula step={step} />}
      <table
        className="score-matrix"
        data-averaging={averaging}
        data-weights={showingWeights}
        aria-label={
          showingWeights
            ? "Attention weights by receiving row and source column"
            : "Scores by query row and key column"
        }
      >
        <thead>
          <tr>
            <th ref={corner} aria-label={showingWeights ? "Receiving token" : "Query"} />
            {tokens.map((token, key) => (
              <th key={key} scope="col" data-lit={selected?.key === key}>
                {token}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {scores.map((values, query) => (
            <tr key={query} data-emphasis={step === "softmax" && query === 4}>
              <th scope="row" data-lit={selected?.query === query}>
                {tokens[query]}
              </th>
              {values.map((score, key) => {
                const rows = { query, key };
                const active = selected?.query === query && selected?.key === key;

                const value = showingWeights ? formatWeight(score) : format(score);

                return (
                  <td key={key} data-masked={score === -Infinity}>
                    <button
                      aria-label={
                        showingWeights
                          ? `${tokens[query]} takes ${value} from ${tokens[key]}`
                          : `Query ${tokens[query]}, key ${tokens[key]}, score ${value}`
                      }
                      data-zero={showingWeights && score === 0}
                      data-lit={active}
                      onPointerEnter={(e) => {
                        if (averaging || e.pointerType === "mouse") preview(rows);
                      }}
                      onPointerLeave={() => preview()}
                      onFocus={(e) => {
                        if (e.currentTarget.matches(":focus-visible")) preview(rows);
                      }}
                      onBlur={() => preview()}
                      onClick={select && (() => select(rows))}
                    >
                      {averaging ? <span key={value}>{value}</span> : value}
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
  hideLabel,
  pair,
  inspect,
  select,
}: {
  role: Role;
  result: number[][];
  tokens: string[];
  selected: number;
  column?: number;
  hideLabel?: boolean;
  pair?: number;
  inspect?: (cell?: Cell) => void;
  select: (i: number, k: number) => void;
}) {
  const label = symbols[role];

  return (
    <div className="projection-output">
      {!hideLabel && <var>{label}</var>}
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

type Position = { i: number; j: number };

export function EquationMatrix({
  tokens,
  plainDimensions = false,
  formatValue = format,
  label,
  rowLabel,
  columnLabel = "Head dimension",
  values,
  tone,
  row,
  column,
  highlighted,
  inspect,
  select,
  describe,
}: {
  tokens?: string[];
  plainDimensions?: boolean;
  formatValue?: (value: number) => string;
  label: ReactNode;
  rowLabel?: string;
  columnLabel?: string;
  values: number[][];
  tone: string;
  row?: number;
  column?: number;
  highlighted?: boolean;
  inspect?: (position?: Position) => void;
  select?: (position: Position) => void;
  describe?: (position: Position) => string;
}) {
  return (
    <div className={"equation-matrix " + tone}>
      <div className="matrix-slot">
        <div className="bracket" data-highlighted={highlighted}>
          {values.map((r, i) => (
            <div key={i} data-token={tokens?.[i]}>
              {r.map((n, j) => {
                const lit =
                  (row !== undefined || column !== undefined) &&
                  (row === undefined || row === i) &&
                  (column === undefined || column === j);

                const position = { i, j };

                return select ? (
                  <button
                    key={j}
                    data-lit={lit}
                    aria-label={describe?.(position) + ", " + formatValue(n)}
                    onPointerEnter={(e) => {
                      if (e.pointerType === "mouse") inspect?.(position);
                    }}
                    onPointerLeave={() => inspect?.()}
                    onFocus={() => inspect?.(position)}
                    onBlur={() => inspect?.()}
                    onClick={() => select(position)}
                  >
                    {formatValue(n)}
                  </button>
                ) : (
                  <span key={j} data-lit={lit}>
                    {formatValue(n)}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <var>{label}</var>
      <Dimensions
        plain={plainDimensions}
        rows={values.length}
        columns={values[0].length}
        rowLabel={rowLabel}
        columnLabel={columnLabel}
      />
    </div>
  );
}

export function MatrixEquals() {
  return (
    <span className="matrix-operator">
      <span>=</span>
    </span>
  );
}

export function WeightEquations({
  model,
  tokens,
  choice,
  showScores,
  part,
  selected,
  choose,
}: {
  model: ReturnType<typeof attentionHead>;
  tokens: string[];
  choice: Role;
  showScores: boolean;
  part: string;
  selected: Rows;
  choose: (rows: Rows) => void;
}) {
  const fromText = part === "query" || part === "key" ? part : undefined;
  const [component, setComponent] = useState<Position>();
  const [pair, setPair] = useState<Position>();
  const role = fromText ?? choice;
  const label = symbols[role];
  const keyTranspose = model.key[0].map((_, j) => model.key.map((r) => r[j]));
  const query = pair?.i ?? selected.query;
  const key = pair?.j ?? selected.key;

  return (
    <div
      className="attention-map weight-equations"
      data-sum={showScores}
      role="group"
      aria-label="Query and key weights"
    >
      <Input input={model.input} tokens={tokens} selected={showScores ? undefined : component?.i} />
      <div className="projection-fork" aria-hidden="true" />
      <ProjectionFormulas active={showScores ? undefined : role} preview={showScores} />
      <div
        className="projection-fork score-join"
        data-branch={showScores ? "both" : role}
        aria-hidden="true"
      />
      {showScores && <ScoreFormula step="projection-scores" />}
      {!showScores ? (
        <div className="matrix-equation" key="projection">
          <EquationMatrix
            tone={role}
            label={label}
            values={model[role]}
            row={component?.i ?? selected[role]}
            column={component?.j}
            inspect={setComponent}
            select={({ i }) => choose({ ...selected, [role]: i })}
            describe={({ i, j }) => label + " for " + tokens[i] + ", component " + (j + 1)}
          />
          <MatrixEquals />
          <EquationMatrix
            tone="input-matrix"
            columnLabel="Embedding dimension"
            label="X"
            values={model.input}
            row={component?.i}
          />
          <EquationMatrix
            tone={role}
            label={
              <>
                W<sub>{label}</sub>
              </>
            }
            rowLabel="Embedding dimension"
            values={weights[role]}
            column={component?.j}
            highlighted={!!fromText}
          />
        </div>
      ) : (
        <div className="matrix-equation" key="scores">
          <EquationMatrix
            tone="score-values"
            columnLabel="Input sequence length"
            label="Scores"
            values={model.query.map((q) => model.key.map((k) => dot(q, k)))}
            row={query}
            column={key}
            inspect={setPair}
            select={({ i, j }) => choose({ query: i, key: j })}
            describe={({ i, j }) => "Query " + tokens[i] + ", key " + tokens[j] + ", score"}
          />
          <MatrixEquals />
          <EquationMatrix tone="query" label="Q" values={model.query} row={query} />
          <EquationMatrix
            tone="key"
            label={
              <>
                K<sup>T</sup>
              </>
            }
            rowLabel="Head dimension"
            columnLabel="Input sequence length"
            values={keyTranspose}
            column={key}
          />
        </div>
      )}
      {!showScores && (
        <div className="projection-toggle" role="group" aria-label="Show calculation">
          {(["query", "key"] as const).map((r) => (
            <button key={r} className={r} aria-pressed={role === r} data-projection={r}>
              {r === "query" ? "Query" : "Key"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function factor(n: number) {
  return n < 0 ? "(" + format(n) + ")" : format(n);
}

function HeadShape({ matrix, scores = false }: { matrix: number[][]; scores?: boolean }) {
  return (
    <Dimensions
      rows={matrix.length}
      columns={matrix[0].length}
      columnLabel="Head dimension"
      plain={scores}
    />
  );
}

function weightFactor(weight: number) {
  if (weight === 0 || weight >= 0.005) return format(weight);

  const [base, exponent] = weight.toExponential(1).split("e");

  return (
    <>
      {base} × 10<sup>{exponent.replace("-", "−")}</sup>
    </>
  );
}

function HeadProduct({
  model,
  tokens,
  part,
  setHover,
  selected,
  select,
}: {
  model: ReturnType<typeof attentionHead>;
  tokens: string[];
  part: string;
  setHover: (value?: string) => void;
  selected: Position;
  select: (cell: Position) => void;
}) {
  const [preview, setPreview] = useState<Position>();
  const { i, j } = preview ?? selected;

  return (
    <div className="output-equation head-product">
      <div className="matrix-equation">
        <EquationMatrix
          tone="mix"
          label="Head"
          tokens={tokens}
          values={model.mixValues}
          row={i}
          column={j}
          highlighted={part === "mix"}
          inspect={(cell) => {
            setPreview(cell);
            setHover(cell && "mix");
          }}
          select={select}
          describe={({ i, j }) => "Head for " + tokens[i] + ", component " + (j + 1)}
        />
        <MatrixEquals />
        <EquationMatrix
          tone="attention-weights"
          label="Weights"
          values={model.weights}
          row={i}
          highlighted={part === "weights"}
          plainDimensions
          formatValue={formatWeight}
        />
        <EquationMatrix
          tone="value"
          label="V"
          values={model.value}
          column={j}
          highlighted={part === "value"}
        />
      </div>
      <div className="intro-equation">
        <var className="mix">
          Head
          <sub>
            {tokens[i]}, {j + 1}
          </sub>
        </var>
        <span className="equation-operator math-operator">≈</span>
        {model.weights[i].map((weight, k) => (
          <span key={k}>
            {k > 0 && <span className="equation-operator">+</span>}
            <span className="attention-weights">{weightFactor(weight)}</span>
            <span className="math-operator">×</span>
            <span className="value">{factor(model.value[k][j])}</span>
          </span>
        ))}
        <span className="equation-operator math-operator">≈</span>
        <strong className="mix">{format(model.mixValues[i][j])}</strong>
      </div>
    </div>
  );
}

function HeadFlow({
  model,
  stopAtHead = false,
}: {
  model: ReturnType<typeof attentionHead>;
  stopAtHead?: boolean;
}) {
  return (
    <div className="head-flow">
      <div className="head-fork" aria-hidden="true" />
      {(["query", "key", "value"] as const).map((role) => (
        <div key={role} className={"head-projection " + role}>
          <div>
            <ProjectionFormula role={role} rotated />
          </div>
          <HeadShape matrix={model[role]} />
        </div>
      ))}
      <div className="score-path">
        <div className="head-join" aria-hidden="true" />
        <div className="head-operation">
          <ScoreFormula step="scaling" />
          <HeadShape matrix={model.scores} scores />
        </div>
        <span className="flow-arrow head-line" aria-hidden="true" />
        <div className="head-operation">
          <div>
            <WeightsFormula />
          </div>
          <span className="attention-weights">
            <HeadShape matrix={model.weights} scores />
          </span>
        </div>
      </div>
      <div className="value-rail" aria-hidden="true" />
      <div className="head-join mix-join" aria-hidden="true" />
      <div className="head-operation head-mix">
        <div>
          <var className="mix">Head</var> <span className="math-operator">=</span>{" "}
          <var className="attention-weights">Weights</var> <var className="value">V</var>
        </div>
        {!stopAtHead && <HeadShape matrix={model.mixValues} />}
      </div>
      {!stopAtHead && <span className="flow-arrow head-line" aria-hidden="true" />}
    </div>
  );
}

export function ResidualConnection({
  model,
  part,
  title,
  inputLabel,
  resultLabel,
  children,
  outputFormula,
}: {
  model: Pick<ReturnType<typeof attentionHead>, "input" | "update" | "residual">;
  part: string;
  title: string;
  inputLabel: string;
  resultLabel: string;
  children: ReactNode;
  outputFormula: ReactNode;
}) {
  const { input, update, residual } = model;

  return (
    <div
      className="attention-map attention-output residual-view"
      role="group"
      aria-label={title + " output added to the residual stream"}
    >
      <div
        className="residual-input input-matrix"
        data-anchor="head-input"
        data-lit={part === "input"}
      >
        <span>
          Input <var>{inputLabel}</var>
        </span>
        <Dimensions rows={input.length} columns={input[0].length} />
      </div>
      <div className="residual-paths">
        <div className="residual-bypass" data-lit={part === "stream" || part === "input"}>
          <span>Residual stream</span>
        </div>
        <div className="residual-arrow input-matrix" aria-hidden="true" />
        <div className="attention-box">
          <div className="attention-title">{title}</div>
          {children}
          <div className="residual-output" data-lit={part === "output"}>
            <var>
              <span className="output">Output</span> = {outputFormula}
            </var>
            <span className="output">
              <Dimensions rows={update.length} columns={update[0].length} />
            </span>
          </div>
        </div>
        <div className="residual-arrow output" aria-hidden="true" />
      </div>
      <span className="residual-plus math-operator" data-lit={part === "stream"}>
        +
      </span>
      <div className="residual-arrow" aria-hidden="true" />
      <div className="residual-result" data-lit={part === "stream"}>
        <var>
          <span className="input-matrix">{resultLabel}</span> ={" "}
          <span className="input-matrix">{inputLabel}</span> +{" "}
          <span className="output">Output</span>
        </var>
        <Dimensions rows={residual.length} columns={residual[0].length} />
      </div>
    </div>
  );
}

export function AttentionOutput({
  model,
  tokens,
  step,
  headCell,
  selectHead,
  part,
  setHover,
}: {
  model: ReturnType<typeof attentionHead>;
  tokens: string[];
  step: "head" | "output" | "attention-summary";
  headCell: Position;
  selectHead: (cell: Position) => void;
  part: string;
  setHover: (value?: string) => void;
}) {
  const [selected, select] = useState<Position>({ i: tokens.length - 1, j: 0 });

  if (step === "attention-summary") {
    return (
      <ResidualConnection
        model={model}
        part={part}
        title="Attention"
        inputLabel="X"
        resultLabel="X′"
        outputFormula={
          <>
            <span className="mix">Head</span>{" "}
            <span className="learned-weight">
              W<sub>O</sub>
            </span>
          </>
        }
      >
        <HeadFlow model={model} />
      </ResidualConnection>
    );
  }

  return (
    <div
      className="attention-map attention-output"
      role="group"
      aria-label={step === "head" ? "Attention head" : "Attention output"}
    >
      <Input input={model.input} tokens={tokens} />
      <HeadFlow model={model} stopAtHead={step === "head"} />
      {step === "head" ? (
        <HeadProduct
          model={model}
          tokens={tokens}
          part={part}
          setHover={setHover}
          selected={headCell}
          select={selectHead}
        />
      ) : (
        <ProjectionEquation
          model={model}
          tokens={tokens}
          part={part}
          selected={selected}
          select={select}
          setHover={setHover}
          output
        />
      )}
    </div>
  );
}

function ProjectionEquation({
  output = false,
  model,
  tokens,
  part,
  selected,
  select,
  setHover,
}: {
  output?: boolean;
  model: ReturnType<typeof attentionHead>;
  tokens: string[];
  part: string;
  selected: Position;
  select: (cell: Position) => void;
  setHover: (value?: string) => void;
}) {
  const [preview, setPreview] = useState<Position>();
  const { i, j } = preview ?? selected;

  const source = output ? model.mixValues : model.input;
  const matrix = output ? WO : WV;
  const result = output ? model.update : model.value;
  const symbol = output ? "Output" : "V";
  const sourceLabel = output ? "Head" : "X";
  const tone = output ? "output" : "value";
  const sourceTone = output ? "mix" : "input-matrix";
  const inputDimension = output ? "Head dimension" : "Embedding dimension";
  const resultDimension = output ? "Embedding dimension" : "Head dimension";

  const weightTone = output ? "learned-weight" : "value";

  const weightLabel = (
    <span className={weightTone}>
      W<sub>{output ? "O" : "V"}</sub>
    </span>
  );

  return (
    <div className={output ? "output-equation" : "value-equation"}>
      {output && (
        <var>
          <span className="output">Output</span> = <span className="mix">Head</span> {weightLabel}
        </var>
      )}
      <div className="matrix-equation">
        <EquationMatrix
          tone={tone}
          label={symbol}
          columnLabel={resultDimension}
          values={result}
          row={i}
          column={j}
          highlighted={part === tone}
          inspect={(cell) => {
            setPreview(cell);
            setHover(cell && tone);
          }}
          select={select}
          describe={({ i, j }) =>
            (output ? "Output for " : "Value for ") + tokens[i] + ", component " + (j + 1)
          }
        />
        <MatrixEquals />
        <EquationMatrix
          tone={sourceTone}
          label={sourceLabel}
          values={source}
          row={i}
          columnLabel={inputDimension}
          highlighted={output && part === "mix"}
        />
        <EquationMatrix
          tone={weightTone}
          label={weightLabel}
          columnLabel={resultDimension}
          values={matrix}
          column={j}
          rowLabel={inputDimension}
          highlighted={part === tone + "-weight"}
        />
      </div>
      <div className="intro-equation">
        <var className={tone}>
          {symbol}
          <sub>
            {tokens[i]}, {j + 1}
          </sub>
        </var>
        <span className="equation-operator math-operator">≈</span>
        {source[i].map((n, k) => (
          <span key={k}>
            {k > 0 && <span className="equation-operator">+</span>}
            <span className={sourceTone}>{factor(n)}</span>
            <span className="math-operator">×</span>
            <span className={weightTone}>{factor(matrix[k][j])}</span>
          </span>
        ))}
        <span className="equation-operator math-operator">≈</span>
        <strong className={tone}>{format(result[i][j])}</strong>
      </div>
    </div>
  );
}

export default function AttentionMap({
  model,
  tokens,
  step,
  row,
  setRow,
  part,
  setHover,
}: {
  model: ReturnType<typeof attentionHead>;
  tokens: string[];
  step: string;
  row: Rows;
  setRow: (next: Rows) => void;
  part: string;
  setHover: (value?: string) => void;
}) {
  const { input } = model;

  const [hovered, setPreview] = useState<Cell & { step: string }>();
  const preview = hovered?.step === step ? hovered : undefined;
  const fromText = part === "query" || part === "key" ? part : undefined;
  const focus = preview?.role ?? fromText;
  const values = step === "values";
  const [valueCell, setValueCell] = useState<Position>({ i: 3, j: 0 });
  const result = step === "attention-weights" || values;
  const masked = step === "mask" || step === "softmax";
  const rotated = step === "rope-summary" || step === "scaling" || masked || result;
  const matrices = rotated ? { query: model.rotatedQ, key: model.rotatedK } : model;
  const [scorePreview, setScorePreview] = useState<{ rows: Rows; step: string }>();

  const [choices, setChoices] = useState<Record<string, Rows>>({
    mask: { query: 1, key: 3 },
    softmax: { query: 4, key: 3 },
    "attention-weights": { query: 4, key: 3 },
  });

  const initial = choices[step] ?? row;

  function choose(rows: Rows) {
    if (masked || result) setChoices({ ...choices, [step]: rows });
    else setRow(rows);
  }

  const selected = { ...(scorePreview?.step === step ? scorePreview.rows : initial) };
  if (preview) selected[preview.role] = preview.i;

  const singlePair = step === "queries";
  const showDotProduct = singlePair || step === "query-scores" || step === "rope-summary";

  const rawScores = rotated
    ? model.rawScores
    : model.query.map((q) => model.key.map((k) => dot(q, k)));

  const unmasked = step === "scaling" ? model.scores : rawScores;
  const scores = masked ? model.mask : unmasked;
  const score = scores[selected.query][selected.key];

  function inspect(cell?: Cell) {
    setPreview(cell ? { ...cell, step } : undefined);
    setHover(cell?.role);
  }

  function branch(role: Role) {
    return (
      <div className={"projection-branch " + role} key={role} data-highlighted={fromText === role}>
        <ProjectionOutput
          role={role}
          hideLabel={rotated}
          result={matrices[role]}
          tokens={tokens}
          selected={selected[role]}
          inspect={inspect}
          select={(i) => {
            choose({ ...initial, [role]: i });
          }}
        />
      </div>
    );
  }

  const resultLabel = values ? "Values" : "Attention weights";
  const label = rotated ? "Rotated queries and keys" : "Queries and keys";

  return (
    <div
      className="attention-map"
      data-scores="true"
      data-result={result}
      role="group"
      aria-label={result ? resultLabel : label}
    >
      <Input
        input={input}
        tokens={tokens}
        selected={focus && rotated ? selected[focus] : undefined}
      />
      <div className="attention-paths" data-values={values}>
        <div className="weight-path" inert={values}>
          <div className="projection-fork" aria-hidden="true" />
          {rotated && <ProjectionFormulas preview={!values} rotated />}
          {!result && (
            <div className="projection-pair" data-single="false">
              {branch("query")}
              {branch("key")}
            </div>
          )}
          <div className="projection-fork score-join" aria-hidden="true" />
          {result && (
            <>
              <ScoreFormula step="scaling" />
              <div className="softmax-line">
                <span className="flow-arrow" aria-hidden="true" />
                <WeightsFormula />
              </div>
            </>
          )}
        </div>
        {values && (
          <div className="value-path">
            <div className="projection-fork" aria-hidden="true" />
            <div className="projection-formula value">
              <ProjectionFormula role="value" />
            </div>
            <div className="value-link" aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="attention-details">
        <div className="score-details" inert={values}>
          <div className="score-reveal" inert={singlePair}>
            <div>
              <ScoreMatrix
                step={result ? "attention-weights" : step}
                scores={result ? model.weights : scores}
                tokens={tokens}
                selected={selected}
                preview={(rows) => setScorePreview(rows && { rows, step })}
                select={choose}
              />
            </div>
          </div>
          {result && (
            <WeightCalculation
              scores={model.mask[selected.query]}
              column={selected.key}
              weight={model.weights[selected.query][selected.key]}
            />
          )}
        </div>
        {values && (
          <ProjectionEquation
            model={model}
            tokens={tokens}
            part={part}
            selected={valueCell}
            select={setValueCell}
            setHover={setHover}
          />
        )}
      </div>
      {showDotProduct && (
        <div className="intro-equation">
          <var className="query">
            Q<sub>{tokens[selected.query]}</sub>
          </var>
          ·
          <var className="key">
            K<sub>{tokens[selected.key]}</sub>
          </var>
          <span className="equation-operator math-operator">=</span>
          {matrices.query[selected.query].map((n, i) => (
            <span key={i}>
              {i > 0 && <span className="equation-operator">+</span>}
              <span className="query">{format(n)}</span>
              <span className="math-operator">×</span>
              <span className="key">{format(matrices.key[selected.key][i])}</span>
            </span>
          ))}
          <span className="equation-operator math-operator">≈</span>
          <strong>{format(score)}</strong>
        </div>
      )}
      {(masked || step === "scaling") && (
        <div className="score-detail" data-scaling={step === "scaling"}>
          {step === "scaling" ? (
            <>
              <Fraction
                top={
                  <>
                    <var className="query">
                      q<sub>{tokens[selected.query]}</sub>
                    </var>
                    {" · "}
                    <var className="key">
                      k<sub>{tokens[selected.key]}</sub>
                    </var>
                  </>
                }
                bottom={<RootFour />}
              />
              <span className="math-operator">=</span>
              <Fraction top={format(model.rawScores[selected.query][selected.key])} bottom={2} />
              <span className="math-operator">=</span>
              <strong>{format(score)}</strong>
            </>
          ) : (
            <>
              <code className="query">{tokens[selected.query]}</code>{" "}
              {score === -Infinity ? "can’t" : "can"} attend to{" "}
              <code className="key">{tokens[selected.key]}</code>
              {score === -Infinity ? " because it comes later." : "."}
            </>
          )}
        </div>
      )}
      {showDotProduct && (
        <div className="score-reveal" inert={singlePair}>
          <div className="score-caption">
            Taking the dot product of one query with every key gives one row of scores.
          </div>
        </div>
      )}
    </div>
  );
}
