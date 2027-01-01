import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ChainGraph from "./ChainGraph";
import type { chainEquations, lossEquations } from "./lossEquations";
import DerivativePlot from "./DerivativePlot";
import StageFigure from "./StageFigure";
import { storyPointer } from "./storyPointer";
import "../styles/bigram.css";
import "../styles/loss.css";

const vocabulary = [
  "The",
  "capital",
  "of",
  "France",
  "Germany",
  "is",
  "Paris",
  "Berlin",
  "Rome",
  "London",
  ".",
  "END",
];

const sentence = ["The", "capital", "of", "France", "is", "Paris", ".", "END"];

// Illustrative distributions in vocabulary order, in hundredths so the displayed rows sum to one.
const rows = [
  [8, 6, 11, 9, 7, 10, 8, 6, 9, 7, 11, 8],
  [7, 8, 10, 8, 6, 9, 11, 8, 7, 10, 9, 7],
  [9, 10, 7, 5, 9, 8, 12, 7, 10, 6, 8, 9],
  [8, 7, 8, 10, 7, 12, 6, 9, 8, 11, 8, 6],
  [10, 6, 9, 7, 11, 8, 7, 8, 9, 7, 8, 10],
  [6, 9, 11, 7, 8, 7, 9, 10, 7, 8, 9, 9],
  [11, 8, 7, 9, 10, 6, 8, 9, 7, 10, 7, 8],
].map((values, i) => {
  const probabilities = values.map((value) => value / 100);
  const target = vocabulary.indexOf(sentence[i + 1]);

  const prefix = sentence
    .slice(0, i + 1)
    .join(" ")
    .replace(" .", ".");

  return { prefix, token: sentence[i], probabilities, target, p: probabilities[target] };
});

export const firstChance = rows[0].p * 100 + "%";
export const probabilities = rows.map((row) => row.p);

const x = (p: number) => 80 + 290 * p;
const y = (log: number) => 58 - 34 * log;

const curve = Array.from({ length: 100 }, (_, i) => {
  const p = (i + 1) / 100;

  return (i ? "L" : "M") + x(p) + " " + y(Math.log(p));
}).join(" ");

function LogCurve({ probability, choose }: { probability: number; choose: (p: number) => void }) {
  const [hover, setHover] = useState<number>();
  const p = hover ?? probability;
  const log = Math.log(p);
  const px = x(p);
  const py = y(log);

  return (
    <div className="curve">
      <svg viewBox="0 0 400 238" aria-hidden="true">
        {[1, 0, -1, -2, -3, -4].map((t) => (
          <g key={t}>
            <line
              x1="10"
              x2="374"
              y1={y(t)}
              y2={y(t)}
              stroke="currentColor"
              opacity={t ? 0.12 : 0.6}
            />
            <text x="72" y={y(t) + 4} textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        {[-0.2, 0.2, 0.4, 0.6, 0.8, 1].map((t) => (
          <text key={t} x={x(t)} y="49" textAnchor="middle">
            {t}
          </text>
        ))}
        <text x="389" y="62" fontStyle="italic">
          x
        </text>
        <text x="88" y="13" fontStyle="italic">
          y
        </text>
        <path d="M80 8V224" stroke="currentColor" opacity=".6" />
        <g stroke="var(--color-interactive)" fill="none">
          <path d={curve} strokeWidth="2" />
          <path d={`M80 ${py}H${px}V58`} strokeDasharray="3 3" />
          <circle cx={px} cy={py} r="4" fill="var(--color-interactive)" />
        </g>
        <text x="374" y="218" textAnchor="end" fill="var(--color-interactive)">
          ln({p.toFixed(2)}) = {log.toFixed(2).replace("-", "−")}
        </text>
      </svg>
      <input
        aria-label="Probability"
        aria-valuetext={`ln(${p}) = ${log.toFixed(2)}`}
        type="range"
        min="1"
        max="100"
        value={Math.round(p * 100)}
        onPointerMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();

          setHover(
            Math.max(
              1,
              Math.min(100, Math.round((100 * (event.clientX - rect.left)) / rect.width)),
            ) / 100,
          );
        }}
        onPointerLeave={() => setHover(undefined)}
        onChange={(event) => {
          setHover(undefined);
          choose(event.target.valueAsNumber / 100);
        }}
      />
    </div>
  );
}

function SentenceDivider({ index, select }: { index: number; select: (i: number) => void }) {
  function move(track: HTMLElement, x: number) {
    const tokens = Array.from(track.querySelectorAll("span"));

    const next = tokens.findIndex((token) => {
      const rect = token.getBoundingClientRect();

      return x < rect.left + rect.width / 2;
    });

    select(next < 0 ? rows.length - 1 : Math.max(0, next - 1));
  }

  // The divider sits in the middle of a one-character gap after the prefix.
  const offset = sentence.slice(0, index + 1).join(" ").length + 0.5;

  return (
    <div
      className="sentence-divider select-none"
      role="slider"
      aria-label="Number of input tokens"
      aria-valuemin={1}
      aria-valuemax={rows.length}
      aria-valuenow={index + 1}
      aria-valuetext={`${rows[index].prefix}, next token ${sentence[index + 1]}`}
      tabIndex={0}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event.currentTarget, event.clientX);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId))
          move(event.currentTarget, event.clientX);
      }}
      onKeyDown={(event) => {
        const positions: Record<string, number> = {
          ArrowLeft: index - 1,
          ArrowDown: index - 1,
          Home: 0,
          ArrowRight: index + 1,
          ArrowUp: index + 1,
          End: rows.length - 1,
        };

        const position = positions[event.key];
        if (position === undefined) return;

        event.preventDefault();
        select(Math.min(rows.length - 1, Math.max(0, position)));
      }}
    >
      {sentence.map((token, i) => (
        <span key={token} data-next={i === index + 1} data-future={i > index + 1}>
          {token}
        </span>
      ))}
      <i style={{ left: offset + "ch" }} />
    </div>
  );
}

type Inspection = { row: number; cell?: number };

export default function Loss({
  equations,
  chain,
}: {
  chain: ReturnType<typeof chainEquations>;
  equations: ReturnType<typeof lossEquations>;
}) {
  const figure = useRef<HTMLElement>(null);
  const [plot, setPlot] = useState<HTMLElement | null>(null);
  const [mode, setMode] = useState("intro");
  const hideMatrix = mode === "derivative" || mode === "chain";
  const step = ["product", "log", "loss"].indexOf(mode);
  const equation = mode === "backprop" || hideMatrix ? 2 : Math.max(0, step);
  const [preview, setPreview] = useState<Inspection>();
  const [selection, setSelection] = useState<Inspection>();
  const [chosen, setChosen] = useState<number>();
  const active = preview ?? selection ?? (mode === "examples" ? { row: 0 } : undefined);
  const row = rows[active?.row ?? 0];
  const probability = row.probabilities[active?.cell ?? row.target];

  useEffect(() => {
    const stage = figure.current?.closest<HTMLElement>(".training");
    const article = stage?.closest("article");
    if (!stage || !article) return;

    const sections = Array.from(article.querySelectorAll<HTMLElement>("[data-step]"));
    const aside = stage.querySelector<HTMLDetailsElement>(".differentiation");
    const mainSteps = sections.filter((section) => !aside?.contains(section));
    const derivative = aside?.querySelector<HTMLElement>('[data-step="derivative"]');
    const chance = stage.querySelector("button[data-chance]");

    setPlot(stage.querySelector("[data-curve]"));
    const pointer = storyPointer(article, update);

    function update(event?: Event) {
      if (event?.type === "focusin" && figure.current?.contains(event.target as Node)) return;

      const line = innerHeight * (matchMedia("(max-width:759px)").matches ? 0.61 : 0.44);

      const focused =
        event?.type === "focusin" && event.target instanceof Element
          ? event.target.closest<HTMLElement>("[data-step]")
          : null;

      const requested = event?.type === "toggle" ? derivative : (focused ?? pointer.section);

      const visible = aside?.open ? sections : mainSteps;

      const current =
        (requested && visible.includes(requested) ? requested : null) ??
        visible.find((section) => {
          // The intro has no pinned figure, so keep it in focus closer to the top.
          const threshold =
            section.dataset.step === "intro" ? Math.min(240, innerHeight * 0.28) : line;

          return section.getBoundingClientRect().bottom > threshold;
        }) ??
        visible[visible.length - 1];

      sections.forEach((section) => section.toggleAttribute("data-active", section === current));
      if (stage) stage.dataset.mode = current.dataset.step;

      setMode(current.dataset.step ?? "intro");
    }

    const inspect = () => setPreview({ row: 0 });
    const clear = () => setPreview(undefined);

    const select = () => {
      setChosen(undefined);
      setSelection({ row: 0 });
    };

    aside?.addEventListener("toggle", update);
    chance?.addEventListener("pointerenter", inspect);
    chance?.addEventListener("pointerleave", clear);
    chance?.addEventListener("focus", inspect);
    chance?.addEventListener("blur", clear);
    chance?.addEventListener("click", select);
    article.addEventListener("focusin", update);
    window.addEventListener("resize", update);
    update();

    return () => {
      pointer.disconnect();
      article.removeEventListener("focusin", update);
      window.removeEventListener("resize", update);
      aside?.removeEventListener("toggle", update);
      chance?.removeEventListener("pointerenter", inspect);
      chance?.removeEventListener("pointerleave", clear);
      chance?.removeEventListener("focus", inspect);
      chance?.removeEventListener("blur", clear);
      chance?.removeEventListener("click", select);
    };
  }, []);

  function inspect(i: number, cell?: number) {
    const item = { row: i, cell };

    return {
      onPointerEnter: () => setPreview(item),
      onPointerLeave: () => setPreview(undefined),
      onFocus: () => setPreview(item),
      onBlur: () => setPreview(undefined),
      onClick: () => {
        setChosen(undefined);
        setSelection(item);
      },
    };
  }

  return (
    <StageFigure ref={figure} className="loss-figure">
      <div className="loss-tables" inert={hideMatrix}>
        <table className="distribution" inert={mode === "examples"}>
          <caption>Next-token probabilities</caption>
          <thead>
            <tr>
              <th />
              {vocabulary.map((token, j) => (
                <th key={token} data-lit={active && j === row.target}>
                  <span>{token}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ prefix, token, probabilities, target }, i) => (
              <tr key={token} data-lit={active?.row === i}>
                <th {...inspect(i)}>{token}</th>
                {probabilities.map((value, j) => (
                  <td key={j} data-target={j === target}>
                    <button
                      {...inspect(i, j)}
                      tabIndex={j === target ? 0 : -1}
                      aria-label={`After ${prefix}, ${vocabulary[j]}: ${value}`}
                    >
                      {value.toFixed(2)}
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="training-data" inert={mode !== "examples"}>
          <SentenceDivider
            index={active?.row ?? 0}
            select={(i) => {
              setChosen(undefined);
              setPreview(undefined);
              setSelection({ row: i });
            }}
          />
          <table className="examples" aria-label="Training examples">
            <thead>
              <tr>
                <th>Input so far</th>
                <th>Next token</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ prefix, target }, i) => (
                <tr key={prefix} data-lit={active?.row === i} {...inspect(i)}>
                  <th scope="row">{prefix}</th>
                  <td>
                    <button aria-label={`${prefix} → ${vocabulary[target]}`}>
                      {vocabulary[target]}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <DerivativePlot active={mode === "derivative"} />
      <ChainGraph active={mode === "chain"} equations={chain} />
      <figcaption inert={hideMatrix}>
        <span className="training-caption viz-caption" inert={mode !== "examples"}>
          Each row is an example in the training data set
        </span>
        {equations.map(({ label, start, equals, prefix, terms, operator, suffix, end }, index) => (
          <div
            className="terms"
            key={label}
            aria-label={label}
            inert={mode === "examples" || equation !== index}
          >
            <span dangerouslySetInnerHTML={{ __html: start }} />
            <span className="equals" dangerouslySetInnerHTML={{ __html: equals }} />
            <div className="factors">
              {terms.map((term, i) => (
                <span key={rows[i].token}>
                  {prefix && i === 0 && <span dangerouslySetInnerHTML={{ __html: prefix }} />}
                  {i > 0 && <span dangerouslySetInnerHTML={{ __html: operator }} />}
                  <button
                    {...inspect(i)}
                    data-lit={active?.row === i}
                    dangerouslySetInnerHTML={{ __html: term }}
                  />
                  {suffix && i === terms.length - 1 && (
                    <span dangerouslySetInnerHTML={{ __html: suffix }} />
                  )}
                </span>
              ))}
            </div>
            <span className="equals" dangerouslySetInnerHTML={{ __html: equals }} />
            <span dangerouslySetInnerHTML={{ __html: end }} />
          </div>
        ))}
      </figcaption>
      {plot &&
        createPortal(
          <LogCurve
            choose={setChosen}
            probability={preview ? probability : (chosen ?? probability)}
          />,
          plot,
        )}
    </StageFigure>
  );
}
