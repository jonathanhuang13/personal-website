import { useState } from "react";
import {
  EquationMatrix,
  factor,
  format,
  Input,
  MatrixEquals,
  ResidualConnection,
} from "./AttentionMap";
import { ActivationFunctions } from "./ActivationFunctions";
import Dimensions from "./Dimensions";
import { downWeights, mix, mlp, upWeights } from "./layerMath";
import "../styles/mlp.css";

type Cell = { i: number; j: number };
const embedding = "Embedding dimension";
const hidden = "Hidden dimension";

const up = (
  <span className="learned-weight">
    W<sub>up</sub>
  </span>
);

const down = (
  <span className="learned-weight">
    W<sub>down</sub>
  </span>
);

function HiddenFormula() {
  return (
    <span>
      <var className="mlp-active">h</var> = ReLU(
      <var className="input-matrix">X</var>
      <var>{up}</var>)
    </span>
  );
}

// Only the introductory illustration has a second hidden layer.
const secondLayerWeights = [
  [0.3, -0.2, 0.5, 0.1, -0.7, 0.4],
  [-0.4, 0.6, 0.2, -0.5, 0.8, 0.3],
  [0.2, 0.4, -0.3, 0.6, 0.1, -0.5],
  [0.7, -0.1, 0.3, 0.4, -0.2, 0.5],
  [0.5, 0.2, -0.6, 0.3, 0.4, -0.1],
  [-0.2, 0.7, 0.4, -0.3, 0.5, 0.2],
];

function MlpDiagram({
  model,
  row,
  part,
}: {
  model: ReturnType<typeof mlp>;
  row: number;
  part: string;
}) {
  const [node, setNode] = useState<string>();
  const second = mix(secondLayerWeights, model.active[row]).map((value) => Math.max(0, value));

  const layers = [
    { label: "Input", tone: "input-matrix", values: model.input[row] },
    { label: "Hidden layer 1", tone: "mlp-active", values: model.active[row] },
    { label: "Hidden layer 2", tone: "mlp-active", values: second },
    { label: "Output", tone: "output", values: mix(downWeights, second) },
  ].map(({ label, tone, values }, layer) => ({
    label,
    tone,
    x: 43 + layer * 148,
    nodes: values.map((value, i) => ({
      id: layer + "-" + i,
      value,
      y: 230 + (i - (values.length - 1) / 2) * (tone === "mlp-active" ? 64 : 108),
    })),
  }));

  return (
    <figure className="mlp-diagram">
      <svg viewBox="0 0 530 430" role="group" aria-label="Fully connected MLP for one token">
        {layers.slice(0, -1).map((layer, index) => {
          const next = layers[index + 1];

          return (
            <g key={layer.label}>
              {layer.nodes.flatMap((from) =>
                next.nodes.map((to) => (
                  <line
                    key={from.id + to.id}
                    x1={layer.x}
                    x2={next.x}
                    y1={from.y}
                    y2={to.y}
                    data-lit={node ? node === from.id || node === to.id : undefined}
                  />
                )),
              )}
            </g>
          );
        })}
        {layers.map(({ label, tone, x, nodes }) => (
          <g key={label} className={tone}>
            <text x={x} y="23">
              {label}
            </text>
            {nodes.map(({ id, value, y }, index) => (
              <g
                key={id}
                className="mlp-node"
                tabIndex={0}
                role="img"
                aria-label={label + " " + (index + 1) + ", " + format(value)}
                data-lit={node === id || (part === "input" && label === "Input")}
                onPointerEnter={() => setNode(id)}
                onPointerLeave={() => setNode(undefined)}
                onFocus={() => setNode(id)}
                onBlur={() => setNode(undefined)}
                onClick={(e) => e.currentTarget.focus()}
              >
                <circle cx={x} cy={y} r="27" />
                <text x={x} y={y} dy=".34em">
                  {format(value)}
                </text>
              </g>
            ))}
          </g>
        ))}
      </svg>
      <figcaption>A multilayer perceptron with 2 hidden layers</figcaption>
    </figure>
  );
}

function MlpSummary({ model, part }: { model: ReturnType<typeof mlp>; part: string }) {
  return (
    <ResidualConnection
      model={model}
      part={part}
      title="MLP"
      inputLabel="X"
      resultLabel="X′"
      outputFormula={
        <>
          <span className="mlp-active">h</span> {down}
        </>
      }
    >
      <div className="mlp-flow">
        <span className="flow-arrow head-line" aria-hidden="true" />
        <HiddenFormula />
        <Dimensions
          rows={model.active.length}
          columns={model.active[0].length}
          columnLabel={hidden}
        />
        <span className="flow-arrow head-line" aria-hidden="true" />
      </div>
    </ResidualConnection>
  );
}

export default function Mlp({
  step,
  model,
  tokens,
  part,
  setHover,
}: {
  step: string;
  model: ReturnType<typeof mlp>;
  tokens: string[];
  part: string;
  setHover: (part?: string) => void;
}) {
  const { input } = model;

  const [selected, setSelected] = useState({ row: tokens.length - 1, hidden: 0, output: 0 });
  const [preview, setPreview] = useState<Cell & { step: string }>();

  if (step === "mlp-intro") {
    return <MlpDiagram model={model} row={selected.row} part={part} />;
  }

  if (step === "mlp-summary") return <MlpSummary model={model} part={part} />;

  if (step === "mlp-functions") return <ActivationFunctions part={part} setHover={setHover} />;

  const relu = step === "mlp-relu";
  const neuron = step === "mlp-neuron";
  const activation = relu || neuron;
  const projection = step === "mlp-projection";
  const source = projection ? model.active : input;
  const weights = projection ? downWeights : upWeights;
  const product = projection ? model.update : model.expanded;
  const result = activation ? model.active : product;
  const sourceTone = projection ? "mlp-active" : "input-matrix";
  const resultTone = projection ? "output" : "mlp-hidden";
  const column = projection ? "output" : "hidden";
  const example = neuron && part === "neuron" ? { i: 3, j: 1 } : undefined;

  const { i, j } =
    preview?.step === step ? preview : (example ?? { i: selected.row, j: selected[column] });

  const productName = projection ? "Output" : "Pre-activation";

  const operands = relu ? (
    <EquationMatrix
      label={
        <>
          <span className="input-matrix">X</span>
          {up}
        </>
      }
      tone="mlp-hidden"
      values={model.expanded}
      row={i}
      column={j}
      columnLabel={hidden}
    />
  ) : (
    <>
      <EquationMatrix
        label={projection ? "h" : "X"}
        tone={sourceTone}
        values={source}
        row={i}
        columnLabel={projection ? hidden : embedding}
        highlighted={part === (projection ? "active" : "input")}
      />
      <EquationMatrix
        label={projection ? down : up}
        tone="learned-weight"
        values={weights}
        formatValue={neuron ? (n) => String(n).replace("-", "−") : undefined}
        column={j}
        rowLabel={projection ? hidden : embedding}
        columnLabel={projection ? embedding : hidden}
        highlighted={part === (projection ? "down" : "up")}
      />
    </>
  );

  const productLabel = projection ? "Output" : "Result";

  const resultMatrix = (
    <EquationMatrix
      label={activation ? "h" : productLabel}
      tone={activation ? "mlp-active" : resultTone}
      values={result}
      columnLabel={projection ? embedding : hidden}
      highlighted={activation && part === "active"}
      row={i}
      column={j}
      inspect={(position) => {
        setPreview(position && { ...position, step });
        setHover(position && relu ? "active" : undefined);
      }}
      select={(position) => setSelected({ ...selected, row: position.i, [column]: position.j })}
      describe={({ i, j }) =>
        (activation ? "Activation" : productName) +
        " for " +
        tokens[i] +
        (neuron ? ", neuron " : ", component ") +
        (j + 1)
      }
    />
  );

  return (
    <div
      className="attention-map mlp-view"
      role="group"
      aria-label={activation ? "ReLU activation" : productName + " calculation"}
    >
      <Input input={input} tokens={tokens} selected={i} />
      <span className="flow-arrow head-line" aria-hidden="true" />
      <div className="mlp-formula">
        {activation || projection ? (
          <HiddenFormula />
        ) : (
          <var>
            <span className="mlp-hidden">Result</span> = <span className="input-matrix">X</span>
            {up}
          </var>
        )}
      </div>
      <div className="mlp-join">
        {projection && (
          <>
            <span className="flow-arrow head-line" aria-hidden="true" />
            <var>
              <span className="output">Output</span> = <span className="mlp-active">h</span> {down}
            </var>
          </>
        )}
      </div>
      <div className="matrix-equation mlp-equation" data-down={projection} data-neuron={neuron}>
        {resultMatrix}
        <MatrixEquals />
        {activation && (
          <span className="mlp-function">
            <span>ReLU</span>
          </span>
        )}
        {activation && <span className="mlp-paren" aria-hidden="true" />}
        {operands}
        {activation && <span className="mlp-paren" aria-hidden="true" />}
      </div>
      <div className="mlp-caption">
        {neuron && (
          <>
            <div>
              Neuron {j + 1} in <var>{up}</var> {result[i][j] > 0 ? "did" : "did not"} activate for
              token {i + 1} since{" "}
              <span className="mlp-term">
                <var>
                  h
                  <sub>
                    {i + 1},{j + 1}
                  </sub>
                </var>{" "}
                = <strong>{format(result[i][j])}</strong>.
              </span>
            </div>
            <div className="neuron-legend">
              <span>Activation</span>
              <span>Neuron</span>
            </div>
          </>
        )}
        {relu && (
          <div>
            ReLU(<span className="mlp-hidden">{format(product[i][j])}</span>) ={" "}
            <strong className="mlp-active">{format(result[i][j])}</strong>
          </div>
        )}
        {!activation && (
          <>
            {source[i].map((n, k) => (
              <span className="mlp-term" key={k}>
                {k > 0 && " + "}
                <span className={sourceTone}>{factor(n)}</span> ×{" "}
                <span className="learned-weight">{factor(weights[k][j])}</span>
              </span>
            ))}{" "}
            ≈ <strong className={resultTone}>{format(product[i][j])}</strong>
          </>
        )}
      </div>
    </div>
  );
}
