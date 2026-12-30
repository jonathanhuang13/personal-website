import { useState, type ReactNode } from "react";
import { EquationMatrix, factor, format, Fraction, MatrixEquals } from "./AttentionMap";
import Dimensions from "./Dimensions";
import { vocabulary } from "./Transformer";
import { mix, softmax } from "./layerMath";
import "../styles/prediction.css";

// Illustrative states after the remaining transformer layers. Each column of
// the output projection follows the vocabulary order used by the bigram table.
const hidden = [
  [1.8, 0.2, -0.1],
  [0.1, 1.7, 0.2],
  [-1.5, 0.2, 0.1],
  [0.1, -1.8, 0.2],
  [0.2, 0.1, 2.1],
];

const unembed = [
  [0.2, 2.4, 0.1, -2.3, -2.1, 0.3, 0.2, -0.2, 0.1, 0.4, -0.1, 0.2],
  [0.3, 0.1, 2.5, 0.4, 0.2, -2.4, 0.1, -0.1, 0.2, 0.1, 0.3, -0.2],
  [-0.4, 0.2, -0.3, 0.1, 0.3, -0.2, 2.6, 1.1, 0.5, 0.3, 0.1, -0.2],
];

const logits = hidden.map((row) => mix(unembed, row));
const probabilities = logits.map(softmax);
const last = probabilities.length - 1;
const prediction = { i: last, j: probabilities[last].indexOf(Math.max(...probabilities[last])) };
const vocabSize = "Vocabulary size";

const weight = (
  <span>
    W<sub>unembed</sub>
  </span>
);

type Cell = { i: number; j: number };

function probabilityText(value: number) {
  return value > 0 && value < 0.005 ? "<0.01" : format(value);
}

function VocabularyTable({
  tokens,
  kind,
  cell,
  inspect,
  select,
  showCaption = true,
}: {
  showCaption?: boolean;
  tokens: string[];
  kind: "goal" | "logits" | "probabilities";
  cell: Cell;
  inspect?: (cell?: Cell) => void;
  select?: (cell: Cell) => void;
}) {
  const goal = kind === "goal";
  const scores = kind === "logits";
  const values = goal || scores ? logits : probabilities;

  const dimensions = (
    <Dimensions rows={values.length} columns={vocabulary.length} columnLabel={vocabSize} />
  );

  const label = { goal: "Our goal", logits: "Logits", probabilities: "Probabilities" }[kind];

  return (
    <div className="vocab-matrix" data-kind={kind}>
      {goal && <div className="prediction-label">{label}</div>}
      <table
        aria-label={goal ? "Logits" : label}
        data-anchor={goal || scores ? "unembedding" : "probabilities"}
      >
        <thead>
          <tr>
            <th aria-label="Input sequence" />
            {vocabulary.map((word, j) => (
              <th scope="col" key={word} data-lit={kind === "probabilities" && cell.j === j}>
                <span>{word}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tokens.map((token, i) => (
            <tr key={i} data-lit={kind === "probabilities" && cell.i === i}>
              <th scope="row">{token}</th>
              {values[i].map((value, j) => {
                const number = scores ? format(value) : probabilityText(value);
                const text = goal ? "–" : number;
                const position = { i, j };

                return (
                  <td key={j} data-lit={!goal && cell.i === i && cell.j === j}>
                    {select ? (
                      <button
                        aria-label={`${label} after ${tokens.slice(0, i + 1).join(" ")} for ${vocabulary[j]}, ${text}`}
                        onPointerEnter={(event) => {
                          if (event.pointerType === "mouse") inspect?.(position);
                        }}
                        onPointerLeave={() => inspect?.()}
                        onFocus={() => inspect?.(position)}
                        onBlur={() => inspect?.()}
                        onClick={() => select(position)}
                      >
                        {scores ? compactValue(value) : text}
                      </button>
                    ) : (
                      text
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {!goal && showCaption && (
        <div
          className="logit-caption"
          data-anchor={scores ? "logit-caption" : "probability-caption"}
        >
          <var>{label}</var>
          {dimensions}
        </div>
      )}
      {goal && (
        <div className="goal-caption">
          <span>Logits</span>
          {dimensions}
        </div>
      )}
    </div>
  );
}

function compactValue(n: number) {
  // Products in this example are exact to hundredths. Clear floating-point
  // error before truncating the displayed value to a tenth.
  const tenths = Math.trunc(Math.round(n * 100) / 10);

  return (tenths / 10).toFixed(1).replace("-", "−");
}

export default function Prediction({
  children,
  summary,
  step,
  tokens,
  part,
}: {
  children: ReactNode;
  summary: boolean;
  step: string;
  tokens: string[];
  part: string;
}) {
  const [selected, setSelected] = useState(prediction);
  const [preview, setPreview] = useState<Cell & { step: string }>();
  const goal = step === "prediction-goal";
  const project = step === "prediction-logits";
  const next = step === "prediction-next" || summary;
  const cell = preview?.step === step ? preview : selected;
  const { i, j } = cell;

  const word = vocabulary[j];
  const probability = probabilities[i][j];
  const percent = (100 * probability).toFixed(2);
  const tableProps = { tokens, cell };

  function inspect(position?: Cell) {
    setPreview(position && { ...position, step });
  }

  if (goal) {
    return (
      <div className="prediction" data-step={step}>
        <div className="prediction-source">
          <div className="prediction-label">What we have</div>
          <div className="matrix-equation">
            <EquationMatrix
              label="H"
              tone="input-matrix"
              values={hidden}
              tokens={tokens}
              columnLabel="Embedding dimension"
            />
          </div>
        </div>
        <span className="goal-arrow" aria-hidden="true">
          →
        </span>
        <VocabularyTable {...tableProps} kind="goal" />
      </div>
    );
  }

  const logitMatrix = (
    <VocabularyTable {...tableProps} kind="logits" inspect={inspect} select={setSelected} />
  );

  return (
    <div className="prediction unembedding" data-step={step} data-summary={summary}>
      {children}
      <div className="prediction-operation">
        <span className="flow-arrow" aria-hidden="true" />
        <span className="prediction-formula">
          <var>Logits</var>
          <span className="math-operator"> = </span>
          <span>
            <var className="input-matrix">H</var>
            <var className="learned-weight">{weight}</var>
          </span>
        </span>
        {!project && (
          <>
            <span className="flow-arrow" aria-hidden="true" />
            <span className="prediction-formula">
              {!summary && (
                <>
                  <var>Probabilities</var>
                  <span className="math-operator"> = </span>
                </>
              )}
              <span>
                softmax(<var>logits</var>)
              </span>
            </span>
            {summary && <span className="flow-arrow" aria-hidden="true" />}
          </>
        )}
      </div>
      {project ? (
        <div className="matrix-equation">
          {logitMatrix}
          <MatrixEquals />
          <EquationMatrix
            label="H"
            tone="input-matrix"
            values={hidden}
            row={i}
            formatValue={compactValue}
            columnLabel="Embedding dimension"
          />
          <EquationMatrix
            label={weight}
            tone="learned-weight"
            values={unembed}
            column={j}
            formatValue={compactValue}
            rowLabel="Embedding dimension"
            columnLabel={vocabSize}
            highlighted={part === "unembed"}
          />
        </div>
      ) : (
        <div
          className={
            summary ? "matrix-equation probability-detail" : "matrix-equation softmax-equation"
          }
        >
          <VocabularyTable
            {...tableProps}
            kind="probabilities"
            showCaption={!summary}
            inspect={inspect}
            select={setSelected}
          />
          {!summary && (
            <>
              <MatrixEquals />
              <span className="mlp-function">
                <span>softmax</span>
              </span>
              <span className="mlp-paren" aria-hidden="true" />
              {logitMatrix}
              <span className="mlp-paren" aria-hidden="true" />
            </>
          )}
        </div>
      )}
      <div className="prediction-caption">
        {project && (
          <>
            {hidden[i].map((n, k) => (
              <span className="mlp-term" key={k}>
                {k > 0 && " + "}
                <span className="input-matrix">{factor(n)}</span> ×{" "}
                <span className="learned-weight">{factor(unembed[k][j])}</span>
              </span>
            ))}{" "}
            <span className="math-operator">=</span> <strong>{format(logits[i][j])}</strong>
          </>
        )}
        {!project && !next && (
          <span className="prediction-formula">
            <span />
            <span className="math-operator">=</span>
            <span>
              <Fraction
                top={
                  <>
                    <var>e</var>
                    <sup>{format(logits[i][j])}</sup>
                  </>
                }
                bottom={format(logits[i].reduce((sum, n) => sum + Math.exp(n), 0))}
              />{" "}
              <span className="math-operator">≈</span> <strong>{percent}%</strong>
            </span>
          </span>
        )}
        {next && (
          <>
            <div>
              {tokens.slice(0, i + 1).join(" ")} <mark>{word}</mark>
            </div>
            <div>
              <strong>{word}</strong> has a {percent}% chance of being selected.
            </div>
          </>
        )}
      </div>
    </div>
  );
}
