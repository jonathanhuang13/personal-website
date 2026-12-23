import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Rotary, { WordOrder, type Word } from "./Rotary";
import AttentionMap from "./AttentionMap";
import Dimensions from "./Dimensions";
import { weights, vocabulary } from "./Transformer";
import { add, mix, redistribute, rotationRates } from "./layerMath";
import "../styles/layers.css";

const equal = [20, 20, 20, 20, 20];
const example = [5, 20, 5, 60, 10];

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
    const rotation = prose?.querySelector<HTMLElement>("#rope-rotation");
    if (!figure || !stage || !story || !prose || !rotation) return;

    const sections = Array.from(story.querySelectorAll<HTMLElement>("[data-layer]"));
    const mobile = matchMedia("(max-width:759px)");
    let last = "";
    let pin = 0;
    let hold = 0;

    function update() {
      if (!stage || !figure || !story) return;

      const top = mobile.matches ? figure.offsetHeight : 0;
      const line = top + (innerHeight - top) * 0.44;
      const entering = stage.getBoundingClientRect().top < (mobile.matches ? top : line);

      stage.toggleAttribute("data-entered", entering);
      let active = sections[0];

      for (const s of sections) {
        if (s.getBoundingClientRect().top <= line + 1) active = s;
      }
      const step = active.dataset.layer ?? "input";
      const rect = active.getBoundingClientRect();
      let second = step === "input" && line > rect.top + rect.height * 0.5;
      if (step === "rope-rotate") {
        second = pin - story.getBoundingClientRect().top >= hold / 2;
      }

      if (last === step + second) return;

      last = step + second;
      stage.dataset.mode = step;
      sections.forEach((s) => s.toggleAttribute("data-active", s === active));
      setScene({ step, second });
      setPart("");
      setPreview(undefined);
      setHover(undefined);
    }

    const target = (e: Event) =>
      (e.target as HTMLElement).closest<HTMLElement>("[data-part],[data-country],[data-row]");

    const over = (e: Event) => {
      const el = target(e);
      if (!el) return;

      const d = el.dataset;
      if (d.country) setPreview(Number(d.country));

      if (d.part || d.row) setPart(d.part ?? d.row ?? "");
    };

    const out = (e: Event) => {
      if (!target(e)) return;

      setPreview(undefined);
      setPart("");
    };

    const selectPair = (e: Event) => {
      const button = (e.target as HTMLElement).closest<HTMLElement>("[data-pair]");
      if (!button) return;

      setPair(Number(button.dataset.pair));
      // A direct selection should show the rotated values even before the scroll threshold.
      const distance = pin - story.getBoundingClientRect().top;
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

      if (d.row) {
        const role = d.row as Role;

        setRow((old) => ({ ...old, [role]: (old[role] + 1) % 5 }));
      }
    };

    // Hold the entire column so the adjacent paragraphs stay in place too.
    const measure = () => {
      const top = mobile.matches ? figure.offsetHeight : 0;
      const center = top + (innerHeight - top) * 0.48;
      const offset = rotation.getBoundingClientRect().top - prose.getBoundingClientRect().top;

      pin = Math.max(top, center - rotation.offsetHeight / 2) - offset;
      hold = Math.min(360, innerHeight * 0.42);
      prose.style.setProperty("--pin", pin + "px");
      story.style.setProperty("--hold", hold + "px");
      update();
    };

    const observer = new ResizeObserver(measure);

    observer.observe(rotation);

    observer.observe(document.body);
    observer.observe(figure);
    window.addEventListener("scroll", update);
    window.addEventListener("resize", measure);
    story.addEventListener("pointerover", over);
    story.addEventListener("pointerout", out);
    story.addEventListener("focusin", over);
    story.addEventListener("focusout", out);
    stage.addEventListener("click", selectPair);
    story.addEventListener("click", select);
    measure();

    // The initial fragment jump happens before the rotation hold adds scroll distance.
    const summary = story.querySelector<HTMLElement>("#rope-summary:target");
    if (summary) {
      summary.scrollIntoView({ block: "start" });
      update();
    }

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", measure);
      story.removeEventListener("pointerover", over);
      story.removeEventListener("pointerout", out);
      story.removeEventListener("focusin", over);
      story.removeEventListener("focusout", out);
      stage.removeEventListener("click", selectPair);
      story.removeEventListener("click", select);
    };
  }, []);
  const { step, second } = scene;

  const germany = step === "change" || (step === "input" && second);
  const country = preview ?? choice ?? (germany ? 4 : 3);
  const tokens = useMemo(() => [0, 1, 2, country, 5].map((id) => vocabulary[id]), [country]);
  const focus = hover ?? part;

  useEffect(() => {
    const stage = ref.current?.closest<HTMLElement>(".layer-stage");
    if (!stage) return;

    stage.dataset.focus = focus;
    const place = stage.querySelector("[data-place]");
    if (place) place.textContent = tokens[3];

    stage.querySelectorAll<HTMLElement>(".story [data-pair]").forEach((el) => {
      el.setAttribute("aria-pressed", String(Number(el.dataset.pair) === pair));
    });
    stage.querySelectorAll<HTMLElement>("[data-row]").forEach((el) => {
      const role = el.dataset.row as Role;

      el.textContent = tokens[row[role]];
      el.title = "Change " + role + " token";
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

function Sum({ before, update, label }: { before: number[]; update: number[]; label: string }) {
  return (
    <div className="vector-sum">
      {[before, update, add(before, update)].map((values, i) => (
        <div key={i}>
          <span>{["is", "+ " + label, "is′"][i]}</span>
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

function Flow({ expanded, x, tokens }: { expanded: boolean; x: number[][]; tokens: string[] }) {
  const dimensions = <Dimensions rows={x.length} columns={x[0].length} />;

  return (
    <div className="layer-flow" data-expanded={expanded}>
      <div className="layer-chain" inert={expanded}>
        <div className="stream-start">Embeddings</div>
        <div className="stream-rail">
          <div className="stream-label">
            Residual
            <br />
            stream
            {dimensions}
          </div>
          {[0, 1, 2].map((index) => (
            <div key={index} className="stream-branch">
              <div className="stream-state">
                <MatrixGrid rows={x} />
              </div>
              <div className="read-path" aria-hidden="true" />
              {index !== 1 && <div className="opaque-layer">Transformer layer</div>}
              <div className="write-path">
                <span>Update</span>
              </div>
              <span className="add-node" aria-label="Add update">
                +
              </span>
            </div>
          ))}
        </div>
      </div>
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
        <span>Transformer layer</span>
        <div className="updates" inert={!expanded}>
          <span>Attention</span>
          <i className="flow-arrow" aria-hidden="true" />
          <span>MLP</span>
        </div>
      </div>
    </div>
  );
}

export default function Layers() {
  const { ref, step, second, pair, part, setHover, country, setChoice, tokens, row, setRow } =
    useStory();

  const [word, setWord] = useState<Word>("dog");
  const [percent, setPercent] = useState(example);
  const dragStart = useRef<number[] | null>(null);
  const x = [0, 1, 2, country, 5].map((id) => weights[id]);
  const weighted = step === "weighted";
  const factors = weighted ? percent : equal;

  const update = mix(
    x,
    factors.map((n) => n / 100),
  );

  const averaging = ["mean", "change", "weighted"].includes(step);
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
      rect.y -= origin.y;
      next.set(name, rect);
      if (!old || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const dx = old.left - rect.left;
      const dy = old.top - rect.top;

      node.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], {
        duration: 320,
        easing: "cubic-bezier(.22,.68,.25,1)",
      });
    });
    positions.current = next;
  }, [step, ref]);

  return (
    <figure className="layer-figure" ref={ref} data-view={step}>
      <div className="layer-content">
        {(showEmbedding || averaging) && (
          <>
            <div className="layer-prompt">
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
            </div>
            <div className="input-rows">
              {averaging && (
                <div className="amount">
                  {tokens.map((token, index) => (
                    <div className="weight-row" key={index}>
                      {weighted && (
                        <input
                          aria-label={"Weight for " + token}
                          type="range"
                          onPointerDown={(e) => {
                            dragStart.current = percent;
                            e.currentTarget.setPointerCapture(e.pointerId);
                          }}
                          onLostPointerCapture={() => {
                            dragStart.current = null;
                          }}
                          value={factors[index]}
                          onChange={(e) =>
                            setPercent(
                              redistribute(
                                dragStart.current ?? percent,
                                index,
                                Number(e.target.value),
                              ),
                            )
                          }
                          style={{ backgroundSize: factors[index] + "% 100%" }}
                        />
                      )}
                      {factors[index]}%
                    </div>
                  ))}
                </div>
              )}
              <Matrix role="input" rows={x} labels={tokens} selected={4} />
            </div>
            {showEmbedding && (
              <div className="embedding-caption">
                The embedding for <code>is</code> stays the same when you change the country.
              </div>
            )}
            {averaging && (
              <Sum before={x[4]} update={update} label={weighted ? "Weighted" : "Mean"} />
            )}
            {weighted && (
              <button className="reset-mix" onClick={() => setPercent(example)}>
                Reset weights
              </button>
            )}
          </>
        )}
        {(step === "parts" || step === "stack") && (
          <Flow expanded={step === "parts"} x={x} tokens={tokens} />
        )}
        {step === "rope-order" && <WordOrder selected={word} select={setWord} />}
        {step === "rope-rotate" && (
          <Rotary pair={pair} after={second} input={x} tokens={tokens} row={row} setRow={setRow} />
        )}
        {["queries", "query", "key", "dot", "rope-summary"].includes(step) && (
          <AttentionMap
            input={x}
            tokens={tokens}
            step={step}
            row={row}
            setRow={setRow}
            part={part}
            setHover={setHover}
          />
        )}
      </div>
    </figure>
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

export function Country({ id }: { id: 3 | 4 }) {
  return <button data-country={id}>{vocabulary[id]}</button>;
}

export function DotText() {
  return (
    <p>
      To see how much <button data-row="query">is</button> should pay attention to{" "}
      <button data-row="key">France</button>, we’ll take the dot product of the query for{" "}
      <button data-row="query">is</button> and the key for <button data-row="key">France</button>.
    </p>
  );
}
