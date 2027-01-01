import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Rotary, { WordOrder, type Word } from "./Rotary";
import { Exponential } from "./Softmax";
import AttentionMap, {
  AttentionOutput,
  AverageMatrix,
  PositionQuestion,
  WeightEquations,
} from "./AttentionMap";
import Dimensions from "./Dimensions";
import Prediction from "./Prediction";
import Mlp from "./Mlp";
import { weights, vocabulary } from "./Transformer";
import { add, attentionHead, mix, mlp, rotationRates } from "./layerMath";
import StageFigure from "./StageFigure";
import { storyPointer } from "./storyPointer";
import "../styles/layers.css";

function averageWeights(tokens: string[], row: number) {
  return tokens.map((_, column) => (column <= row ? 1 / (row + 1) : 0));
}

const weightedExample = [0.05, 0.2, 0.05, 0.6, 0.1];

function format(n: number, places = 2) {
  const rounded = n.toFixed(places);

  return Number(rounded) === 0 ? (0).toFixed(places) : rounded.replace("-", "−");
}

type Role = "query" | "key";

function useStory() {
  const ref = useRef<HTMLElement>(null);
  const [scene, setScene] = useState({ step: "input", second: false });
  const [choice, setChoice] = useState<number>();
  const [preview, setPreview] = useState<number>();
  const [part, setPart] = useState("");
  const [pair, setPair] = useState(0);
  const [row, setRow] = useState({ query: 4, key: 3 });
  const [hover, setHover] = useState<string>();

  useEffect(() => {
    const figure = ref.current;
    const stage = figure?.closest<HTMLElement>(".layer-stage");
    const story = stage?.querySelector<HTMLElement>(".story");
    const prose = story?.querySelector<HTMLElement>(".layer-prose");
    const wrapper = story?.querySelector<HTMLElement>(".projection-hold");
    const attention = prose?.querySelector<HTMLDetailsElement>(".attention-section");
    const projection = prose?.querySelector<HTMLElement>("#query-key-weights");
    const rotation = prose?.querySelector<HTMLElement>("#rope-rotation");
    if (!figure || !stage || !story || !prose || !rotation || !wrapper || !projection || !attention)
      return;

    const sections = Array.from(story.querySelectorAll<HTMLElement>("[data-layer]"));
    const groups = Array.from(prose.querySelectorAll("details"));
    let visible = sections;
    const mobile = matchMedia("(max-width:759px)");
    let last = "";
    let top = 0;
    let projectionPin = 0;
    let pin = 0;
    let hold = 0;

    function update() {
      if (!stage || !figure || !story || !wrapper || !attention) return;

      const line = top + (innerHeight - top) * 0.44;
      const entering = stage.getBoundingClientRect().top < (mobile.matches ? top : line);

      stage.toggleAttribute("data-entered", pointer.entered(entering));
      let active = sections[0];

      for (const s of visible) {
        const start = s.previousElementSibling?.matches("summary") ? s.previousElementSibling : s;

        if (start.getBoundingClientRect().top <= line + 1) active = s;
      }
      active = pointer.section ?? active;
      const step = active.dataset.layer ?? "input";
      const rect = active.getBoundingClientRect();
      let second = step === "input" && line > rect.top + rect.height * 0.5;
      if (step === "projections") {
        second = projectionPin - story.getBoundingClientRect().top >= hold / 2;
      }

      if (step === "rope-rotate") {
        second = pin - wrapper.getBoundingClientRect().top >= hold / 2;
      }

      if (last === step + second) return;

      last = step + second;
      stage.dataset.previousMode = stage.dataset.mode ?? "";
      stage.dataset.mode = step;
      sections.forEach((s) => s.toggleAttribute("data-active", s === active));
      setScene({ step, second });
      setPart("");
      setPreview(undefined);
      setHover(undefined);
    }

    const target = (e: Event) =>
      (e.target as HTMLElement).closest<HTMLElement>("[data-part],[data-country]");

    const over = (e: Event) => {
      const el = target(e);
      if (!el) return;

      const d = el.dataset;
      if (d.country) setPreview(Number(d.country));

      if (d.part) setPart(d.part);
    };

    const out = (e: Event) => {
      if (!target(e)) return;

      setPreview(undefined);
      setPart("");
    };

    const selectCalculation = (e: Event) => {
      const toggle = (e.target as HTMLElement).closest<HTMLElement>("[data-projection]");
      if (toggle) {
        const distance = projectionPin - story.getBoundingClientRect().top;
        const progress = toggle.dataset.projection === "key" ? 0.75 : 0.25;

        window.scrollBy(0, hold * progress - distance);

        return;
      }

      const button = (e.target as HTMLElement).closest<HTMLElement>("[data-pair]");
      if (!button) return;

      setPair(Number(button.dataset.pair));
      // A direct selection should show the rotated values even before the scroll threshold.
      const distance = pin - wrapper.getBoundingClientRect().top;
      if (distance < hold / 2) window.scrollBy(0, hold * 0.65 - distance);
    };

    const select = (e: Event) => {
      const control = target(e);
      const section = control?.closest<HTMLElement>("[data-layer]");
      if (section && !section.hasAttribute("data-active")) {
        section.scrollIntoView({ block: "start" });
        update();
      }

      const d = control?.dataset;
      if (!d) return;

      if (d.country) setChoice(Number(d.country));

      if (d.part) setPart(d.part);
    };

    // Hold the entire column so the adjacent paragraphs stay in place too.
    const measure = () => {
      visible = sections.filter((s) => !s.closest("details:not([open])"));
      // The reading line stays fixed when the pinned figure changes height.
      top = mobile.matches
        ? story.getBoundingClientRect().top - stage.getBoundingClientRect().top
        : 0;
      const center = top + (innerHeight - top) * 0.48;

      const pinFor = (section: HTMLElement) => {
        const offset = section.getBoundingClientRect().top - prose.getBoundingClientRect().top;

        return Math.max(top, center - section.offsetHeight / 2) - offset;
      };

      if (!attention.open) {
        hold = 0;
        wrapper.style.removeProperty("--pin");
        prose.style.removeProperty("--pin");
        story.style.removeProperty("--hold");
        update();

        return;
      }

      projectionPin = pinFor(projection);
      pin = pinFor(rotation);
      wrapper.style.setProperty("--pin", projectionPin + "px");
      hold = Math.min(360, innerHeight * 0.42);
      prose.style.setProperty("--pin", pin + "px");
      story.style.setProperty("--hold", hold + "px");
      update();
    };

    const pointer = storyPointer(stage, (event) => {
      update();
      if (event) over(event);
    });

    const observer = new ResizeObserver(measure);

    observer.observe(projection);
    observer.observe(rotation);

    observer.observe(document.body);
    observer.observe(figure);

    window.addEventListener("resize", measure);
    story.addEventListener("pointerover", over);
    story.addEventListener("pointerout", out);
    story.addEventListener("focusin", over);
    story.addEventListener("focusout", out);
    stage.addEventListener("click", selectCalculation);
    story.addEventListener("click", select);

    // Scroll to the passage in document space, including any completed holds.
    const showPassage = (section: HTMLElement) => {
      const offset = section.getBoundingClientRect().top - prose.getBoundingClientRect().top;

      const holds = [projection, rotation].filter(
        (stop) => stop.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING,
      );

      const margin = parseFloat(getComputedStyle(section).scrollMarginTop);

      window.scrollBy(0, story.getBoundingClientRect().top + offset + holds.length * hold - margin);
      update();
    };

    const onToggle = (event: Event) => {
      const group = event.currentTarget as HTMLDetailsElement;
      const opening = group.querySelector<HTMLElement>("[data-layer]");

      measure();
      if (group.open && opening && group.getBoundingClientRect().top >= 0) showPassage(opening);
    };

    groups.forEach((group) => group.addEventListener("toggle", onToggle));

    const revealTarget = () => {
      const target = prose.querySelector<HTMLElement>(":target");
      const group = target?.closest("details");
      if (!target) return;

      if (group) group.open = true;

      measure();

      const section =
        target.closest<HTMLElement>("[data-layer]") ??
        group?.querySelector<HTMLElement>("[data-layer]");

      if (section) showPassage(section);
    };

    measure();
    window.addEventListener("hashchange", revealTarget);
    revealTarget();

    return () => {
      window.removeEventListener("hashchange", revealTarget);
      groups.forEach((group) => group.removeEventListener("toggle", onToggle));
      observer.disconnect();
      pointer.disconnect();
      window.removeEventListener("resize", measure);
      story.removeEventListener("pointerover", over);
      story.removeEventListener("pointerout", out);
      story.removeEventListener("focusin", over);
      story.removeEventListener("focusout", out);
      stage.removeEventListener("click", selectCalculation);
      story.removeEventListener("click", select);
    };
  }, []);
  const { step, second } = scene;

  const defaultCountry = second ? 4 : 3;
  const country = step === "input" ? (preview ?? choice ?? defaultCountry) : 3;
  const tokens = useMemo(() => [0, 1, 2, country, 5].map((id) => vocabulary[id]), [country]);
  const focus = hover ?? part;

  useEffect(() => {
    const stage = ref.current?.closest<HTMLElement>(".layer-stage");
    if (!stage) return;

    stage.dataset.focus = focus;
    stage.querySelectorAll("[data-place]").forEach((el) => {
      el.textContent = tokens[3];
    });

    stage.querySelectorAll<HTMLElement>(".story [data-pair]").forEach((el) => {
      el.setAttribute("aria-pressed", String(Number(el.dataset.pair) === pair));
    });
    stage.querySelectorAll<HTMLElement>("[data-row]").forEach((el) => {
      const role = el.dataset.row as Role;

      el.textContent = tokens[row[role]];
    });
    stage
      .querySelectorAll("[data-country]")
      .forEach((el) =>
        el.setAttribute(
          "aria-pressed",
          String(el.getAttribute("data-country") === String(country)),
        ),
      );
  }, [focus, country, row, tokens, pair]);

  return {
    ref,
    step,
    second,
    pair,
    part,
    setHover,
    country,
    setChoice,
    tokens,
    row,
    setRow,
  };
}

function Matrix({
  rows,
  labels,
  selected,
  role,
}: {
  rows: number[][];
  labels?: string[];
  selected?: number;
  role?: string;
}) {
  return (
    <div className="num-array" data-anchor={role}>
      {labels && (
        <div className="array-labels">
          {labels.map((label, i) => (
            <span key={i} data-lit={selected === i}>
              {label}
            </span>
          ))}
        </div>
      )}
      <div className="bracket">
        {rows.map((row, i) => (
          <div className="array-line" key={i} data-lit={selected === i}>
            {row.map((n, j) => (
              <span key={j}>
                <span key={n}>{format(n)}</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function Sum({ before, update }: { before: number[]; update: number[] }) {
  return (
    <div className="vector-sum">
      {[before, update, add(before, update)].map((values, i) => (
        <div key={i}>
          <span>{["is", "+ Mean", "is′"][i]}</span>
          <div className="bracket array-line">
            {values.map((n, j) => (
              <span key={j}>
                <span key={n}>{format(n, 3)}</span>
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function MatrixGrid({ rows }: { rows: number[][] }) {
  return (
    <div className="matrix-grid" aria-hidden="true">
      {rows.map((row, i) => (
        <div key={i}>
          {row.map((_, j) => (
            <span key={j} />
          ))}
        </div>
      ))}
    </div>
  );
}

function LayerUpdates({ hidden = false }: { hidden?: boolean }) {
  return (
    <div className="updates" inert={hidden}>
      <span>Attention</span>
      <i className="flow-arrow" aria-hidden="true" />
      <span>MLP</span>
    </div>
  );
}

function Flow({
  stacked = false,
  overview = false,
  expanded,
  final,
  x,
  tokens,
}: {
  stacked?: boolean;
  overview?: boolean;
  expanded: boolean;
  final?: boolean;
  x: number[][];
  tokens: string[];
}) {
  const layers = [0, 1, 2];
  const dimensions = <Dimensions rows={x.length} columns={x[0].length} />;

  return (
    <div className="layer-flow" data-expanded={expanded} data-final={final && !overview}>
      <div className="layer-chain" inert={expanded}>
        <div className="stream-start">
          Embeddings
          {dimensions}
        </div>
        <div className="stream-rail">
          {stacked ? (
            <div className="stream-state">
              <span className="stream-caption">Residual stream</span>
              <MatrixGrid rows={x} />
              {dimensions}
            </div>
          ) : (
            <div className="stream-label">Residual stream</div>
          )}
          {(stacked ? layers.slice(-1) : layers).map((index) => (
            <div key={index} className="stream-branch">
              <div className="stream-state">
                <MatrixGrid rows={x} />
                {index === 2 && !overview && (
                  <span className="stream-end" aria-hidden={!final}>
                    Final hidden representation, <var>H</var>
                  </span>
                )}
                {dimensions}
              </div>
              <div className="read-path" aria-hidden="true" />
              {overview ? (
                <div className="summary-layer">
                  <LayerUpdates />
                  <span>Transformer layer {index + 1}</span>
                </div>
              ) : (
                !stacked && index !== 1 && <div className="opaque-layer">Transformer layer</div>
              )}
              <div className="write-path" aria-hidden="true" />
              <span className="add-node" aria-label="Add update">
                +
              </span>
            </div>
          ))}
        </div>
        {overview && (
          <div className="summary-hidden">
            Final hidden representation, <var>H</var>
          </div>
        )}
      </div>
      {!overview && (
        <>
          <div className="layer-detail" inert={!expanded}>
            <div className="flow-input">
              <div className="matrix-caption">Input embeddings {dimensions}</div>
              <Matrix
                role={expanded ? "input" : undefined}
                rows={x}
                labels={tokens}
                selected={x.length - 1}
              />
            </div>
            <div className="detail-slot" aria-hidden="true">
              <span className="flow-arrow" />
              <span className="flow-arrow" />
            </div>
            <div className="flow-result">
              <div className="matrix-caption">Layer output {dimensions}</div>
              <MatrixGrid rows={x} />
            </div>
          </div>
          <div className="layer-boundary">
            <span>{stacked ? "Transformer layers" : "Transformer layer"}</span>
            <LayerUpdates hidden={!expanded} />
          </div>
        </>
      )}
    </div>
  );
}

export default function Layers({
  display,
}: {
  display?: { step: string; part: string; country: number; select: (value: number) => void };
} = {}) {
  const story = useStory();
  const { ref, second, pair, setHover, row, setRow } = story;

  const { step, part, country } = display ?? story;

  const setChoice = display?.select ?? story.setChoice;
  const tokens = useMemo(() => [0, 1, 2, country, 5].map((id) => vocabulary[id]), [country]);

  const [headCell, setHeadCell] = useState({ i: tokens.length - 1, j: 0 });
  const [word, setWord] = useState<Word>("dog");

  const model = useMemo(
    () => attentionHead([0, 1, 2, country, 5].map((id) => weights[id])),
    [country],
  );

  const network = useMemo(() => mlp(model.residual), [model]);
  const x = model.input;

  useEffect(() => {
    const stage = ref.current?.closest(".layer-stage");
    if (!stage) return;

    const scores = model.mask[4];
    const numbers = scores.map(Math.exp);
    const total = numbers.reduce((sum, n) => sum + n, 0);

    const values = {
      "data-scores-row": "[" + scores.map((n) => format(n).replace(/\.00$/, "")).join(", ") + "]",
      "data-numerator": format(numbers[3]),
      "data-denominator": format(total),
      "data-weight": format(model.weights[4][3] * 100) + "%",
    };

    for (const [attr, value] of Object.entries(values)) {
      stage.querySelectorAll("[" + attr + "]").forEach((el) => {
        el.textContent = value;
      });
    }
  }, [model, ref]);
  const overview = step.startsWith("prediction-summary");
  const showWeights = step === "equal-weights" || step === "zero-weights" || step === "weighted";
  const averages = tokens.map((_, i) => averageWeights(tokens, i));
  const last = tokens.length - 1;

  if (step === "weighted") averages[last] = weightedExample;

  const averaging = step === "mean";
  const showEmbedding = step === "input" || step === "attention";

  // Anchor the input as the surrounding math reflows.
  const positions = useRef(new Map<string, DOMRect>());

  useLayoutEffect(() => {
    const next = new Map<string, DOMRect>();

    const figure = ref.current;
    if (!figure) return;

    const origin = figure.getBoundingClientRect();

    figure.querySelectorAll<HTMLElement>("[data-anchor]").forEach((node) => {
      const name = node.dataset.anchor ?? "";
      const rect = node.getBoundingClientRect();
      const old = positions.current.get(name);

      rect.x -= origin.x;
      rect.y -= origin.y + (name === "probabilities" && innerWidth >= 760 ? origin.height / 2 : 0);
      next.set(name, rect);
      if (!old || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      // The caption changes from two lines to one. Move its center without stretching the text.
      const caption = name.endsWith("-caption");
      const dx = old.left - rect.left + (caption ? (old.width - rect.width) / 2 : 0);
      const dy = old.top - rect.top + (caption ? (old.height - rect.height) / 2 : 0);

      const scale =
        name === "unembedding" || name === "probabilities"
          ? `scale(${old.width / rect.width}, ${old.height / rect.height})`
          : "";

      node.animate([{ transform: `translate(${dx}px,${dy}px) ${scale}` }, { transform: "none" }], {
        duration: 320,
        easing: "cubic-bezier(.22,.68,.25,1)",
      });
    });
    positions.current = next;
  }, [step, ref]);

  return (
    <StageFigure className="layer-figure" ref={ref} data-view={step}>
      <div className="layer-content">
        {(showEmbedding || averaging || showWeights) && (
          <>
            <div className="layer-prompt" data-anchor="prompt">
              {step === "input" ? (
                <>
                  The capital of{" "}
                  <select
                    aria-label="Country"
                    value={country}
                    onChange={(e) => setChoice(Number(e.target.value))}
                  >
                    {[3, 4].map((id) => (
                      <option key={id} value={id}>
                        {vocabulary[id]}
                      </option>
                    ))}
                  </select>{" "}
                  is
                </>
              ) : (
                tokens.join(" ")
              )}
            </div>
            {showWeights ? (
              <AverageMatrix
                tokens={tokens}
                weights={averages}
                explainZeros={step === "zero-weights"}
              />
            ) : (
              <div className="input-rows">
                {averaging && (
                  <div className="amount">
                    {averages[last].map((weight, index) => (
                      <div className="weight-row" key={index}>
                        {weight * 100}%
                      </div>
                    ))}
                  </div>
                )}
                <Matrix role="input" rows={x} labels={tokens} selected={4} />
              </div>
            )}
            {step === "input" && (
              <div className="embedding-caption">
                The embedding for <code>is</code> stays the same when you change the country.
              </div>
            )}
            {averaging && <Sum before={x[last]} update={mix(x, averages[last])} />}
          </>
        )}
        {step.startsWith("mlp-") && (
          <Mlp step={step} model={network} tokens={tokens} part={part} setHover={setHover} />
        )}
        {(step === "parts" || step === "stack" || step === "final-stream") && (
          <Flow final={step === "final-stream"} expanded={step === "parts"} x={x} tokens={tokens} />
        )}
        {step.startsWith("prediction-") && (
          <Prediction summary={overview} step={step} tokens={tokens} part={part}>
            <Flow
              stacked={!overview}
              overview={overview}
              final
              expanded={false}
              x={x}
              tokens={tokens}
            />
          </Prediction>
        )}
        {step === "rope-question" && <PositionQuestion />}
        {step === "rope-order" && <WordOrder selected={word} select={setWord} />}
        {step === "rope-rotate" && (
          <Rotary pair={pair} after={second} input={x} tokens={tokens} row={row} setRow={setRow} />
        )}
        {step === "exponential" && <Exponential />}
        {(step === "projections" || step === "projection-scores") && (
          <WeightEquations
            model={model}
            tokens={tokens}
            choice={second ? "key" : "query"}
            showScores={step === "projection-scores"}
            selected={row}
            choose={setRow}
            part={part}
          />
        )}
        {(step === "head" || step === "output" || step === "attention-summary") && (
          <AttentionOutput
            model={model}
            tokens={tokens}
            step={step}
            headCell={headCell}
            selectHead={setHeadCell}
            part={part}
            setHover={setHover}
          />
        )}
        {[
          "queries",
          "query-scores",
          "rope-summary",
          "scaling",
          "mask",
          "softmax",
          "attention-weights",
          "values",
        ].includes(step) && (
          <AttentionMap
            model={model}
            tokens={tokens}
            step={step}
            row={row}
            setRow={setRow}
            part={part}
            setHover={setHover}
          />
        )}
      </div>
    </StageFigure>
  );
}

export function RotationTable() {
  const tokens = [0, 1, 2, 3, 5].map((id) => vocabulary[id]);

  return (
    <table>
      <thead>
        <tr>
          <th>Token</th>
          {tokens.map((token, i) => (
            <th key={i}>
              <span data-place={i === 3 ? "" : undefined}>{token}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">Position</th>
          {tokens.map((_, i) => (
            <td key={i}>{i}</td>
          ))}
        </tr>
        {rotationRates.map((rate, index) => (
          <tr key={rate}>
            <th scope="row">
              <button data-pair={index}>Pair {index + 1}</button>
            </th>
            {tokens.map((_, i) => (
              <td key={i}>{rate * i}°</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
