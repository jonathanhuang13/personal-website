import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { storyPointer } from "./storyPointer";
import "../styles/bigram.css";

type Row = Record<string, number>;
type Probabilities = Record<string, Row>;

const words: Probabilities = {
  The: { capital: 1 },
  capital: { of: 1 },
  of: { France: 0.4, Germany: 0.4, Paris: 0.1, Berlin: 0.05, Rome: 0.05 },
  France: { is: 1 },
  Germany: { is: 1 },
  is: { Paris: 0.5, Berlin: 0.3, Rome: 0.2 },
  Paris: { The: 1 },
  Berlin: { The: 1 },
  Rome: { The: 1 },
  London: { The: 1 },
};

export const table: Probabilities = {
  ...words,
  Paris: { ".": 1 },
  Berlin: { ".": 1 },
  Rome: { ".": 1 },
  London: { ".": 1 },
  ".": { END: 1 },
  END: { END: 1 },
};

const unseenPair = "Paris is";

const pairs: Probabilities = {
  "The capital": words.capital,
  "capital of": words.of,
  "of France": words.France,
  "of Germany": words.Germany,
  "France is": { Paris: 1 },
  "Germany is": { Berlin: 1 },
  [unseenPair]: {},
  "is Paris": table.Paris,
  "is Berlin": table.Berlin,
  "Paris .": table["."],
  "Berlin .": table["."],
};

function decimal(value: number) {
  return Number.isInteger(value) ? value.toFixed(1) : String(value);
}

function sample(row: Row) {
  let draw = Math.random();

  for (const [token, probability] of Object.entries(row)) {
    draw -= probability;
    if (draw < 0) return token;
  }
  throw new Error("Incomplete probability row");
}

// Line numbers in the article's Python block, in execution order.
const trace = [
  { pass: 0, line: 0 },
  { pass: 0, line: 1 },
  ...[0, 1, 2].flatMap((pass) => [3, 4, 5, 6, pass === 2 ? 7 : 8].map((line) => ({ pass, line }))),
];

const prompt = ["The", "capital", "of", "France", "is"];
const choices = ["Paris", ".", "END"];

function smooth(value: number) {
  const t = Math.max(0, Math.min(1, value));

  return t * t * (3 - 2 * t);
}

function useSteps() {
  const figure = useRef<HTMLElement>(null);
  const [sentence, setSentence] = useState<HTMLElement | null>(null);
  const [view, setView] = useState({ step: "sample", frame: 0, result: "" });

  useEffect(() => {
    const model = figure.current;
    if (!model) return;

    const root = model.closest<HTMLElement>(".bigram");
    if (!root) return;

    const stage = root.querySelector<HTMLElement>(".stage");
    const sections = Array.from(root.querySelectorAll<HTMLElement>("[data-step]"));
    const code = root.querySelector<HTMLPreElement>('[data-step="generate"] pre');
    const button = root.querySelector("button");
    const output = root.querySelector("output");
    if (!stage || !code || !button || !output || !sections.length) return;

    const lines = code.querySelectorAll(".line");

    setSentence(root.querySelector<HTMLElement>(".generated-text"));
    code.tabIndex = 0;
    code.setAttribute(
      "aria-label",
      "Generation loop. Scroll or use up and down arrows to step through the code.",
    );
    let runs = 0;

    const run = () => {
      const result = sample(table.is);

      output.value = `#${++runs} → ${result}`;
      setView((view) => ({ ...view, result }));
    };

    const stacked = matchMedia("(max-width: 759px)");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const punctuation = sections.findIndex((section) => section.dataset.step === "punctuation");
    let active = "";
    let lastFrame = -1;

    // Keep local scrubbing independent of the page until the reader leaves this passage.
    let localFrame: number | null = null;
    let distance = 0;

    function advance(delta: number) {
      if (active !== "generate" || !delta) return false;

      const direction = Math.sign(delta);
      if (lastFrame + direction < 0 || lastFrame + direction >= trace.length) return false;

      if (Math.sign(distance) !== direction) distance = 0;

      distance += delta;
      if (Math.abs(distance) >= 48) {
        distance = 0;
        localFrame = lastFrame + direction;
        update();
      }

      return true;
    }

    function wheel(event: WheelEvent) {
      if (!event.cancelable || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY))
        return;

      const scale = [1, 16, innerHeight][event.deltaMode] ?? 1;
      if (advance(event.deltaY * scale)) event.preventDefault();
    }

    function keydown(event: KeyboardEvent) {
      if (event.altKey || event.metaKey || event.ctrlKey) return;

      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

      const direction = event.key === "ArrowDown" ? 1 : -1;
      if (advance(direction * 48)) event.preventDefault();
    }

    let touchY = 0;

    function touchStart(event: TouchEvent) {
      touchY = event.touches[0].clientY;
    }

    function touchMove(event: TouchEvent) {
      if (!event.cancelable || event.touches.length !== 1) return;

      const y = event.touches[0].clientY;
      if (advance(touchY - y)) event.preventDefault();

      touchY = y;
    }

    const update = () => {
      // The passage crossing the reading line drives the figure in either direction.
      const rects = sections.map((section) => section.getBoundingClientRect());
      // Use the stable grid row so collapsing the table cannot change the active step.
      const top = stacked.matches ? rects[0].top - stage.getBoundingClientRect().top : 0;
      const readingLine = top + (innerHeight - top) * 0.45;
      // Let the first and last paragraphs take focus even on tall displays.
      const remaining = document.documentElement.scrollHeight - innerHeight - scrollY;
      const first = rects[0];
      const last = rects[rects.length - 1];

      const scrollCenter = Math.max(
        last.top + last.height / 2 - remaining * 1.6,
        Math.min(readingLine, first.top + first.height / 2 + scrollY * 1.6),
      );

      const selected = pointer.section;
      const hovered = selected && rects[sections.indexOf(selected)];
      const center = hovered ? hovered.top + hovered.height / 2 : scrollCenter;
      const index = rects.findIndex((rect) => rect.bottom > center);
      const current = index < 0 ? sections.length - 1 : index;
      const step = sections[current].dataset.step;
      if (!step) return;

      const rect = rects[current];
      const progress = (trace.length * (scrollCenter - rect.top)) / rect.height;
      if (step !== "generate") {
        localFrame = null;
        distance = 0;
      }

      const scrollFrame = Math.max(0, Math.min(trace.length - 1, Math.floor(progress)));
      const frame = step === "generate" ? (localFrame ?? scrollFrame) : 0;

      // Measure from Note 2's leading edge so the reveal also rewinds on scroll up.
      const note = rects[punctuation];
      const reveal = (center - note.top) / (note.height * 0.43);
      const dot = reduced.matches ? Number(reveal >= 0) : smooth(reveal / 0.62);
      const end = reduced.matches ? dot : smooth((reveal - 0.38) / 0.62);

      const edgeDistance =
        current === 0 ? rect.bottom - center : Math.min(center - rect.top, rect.bottom - center);

      const focus = reduced.matches ? 1 : smooth(edgeDistance / 36);
      let swap = Infinity;

      if (step === "pairs") swap = center - rect.top;

      if (step === "compare") swap = rect.bottom - center;

      const fade = reduced.matches ? 1 : smooth(swap / 30);
      const style = model.style;

      style.setProperty("--dot", String(dot));
      style.setProperty("--end", String(end));
      style.setProperty("--focus", String(focus));
      style.setProperty("--swap", String(fade));
      stage.style.setProperty(
        "--token",
        String(
          reduced.matches || hovered || localFrame !== null || progress < 0
            ? 1
            : smooth((progress - frame) * 2.5),
        ),
      );

      if (step === active && frame === lastFrame) return;

      sections.forEach((section, i) => section.toggleAttribute("data-active", i === current));
      active = step;
      lastFrame = frame;
      stage.dataset.mode = step;
      lines.forEach((line, i) => line.classList.toggle("executing", i + 1 === trace[frame].line));
      setView((old) => ({ ...old, step, frame }));
    };

    const pointer = storyPointer(stage, update);
    const observer = new ResizeObserver(update);

    observer.observe(stage);
    update();
    code.addEventListener("wheel", wheel, { passive: false });
    code.addEventListener("keydown", keydown);
    code.addEventListener("touchstart", touchStart, { passive: true });
    code.addEventListener("touchmove", touchMove, { passive: false });
    button.addEventListener("click", run);
    reduced.addEventListener("change", update);
    window.addEventListener("resize", update);

    return () => {
      observer.disconnect();
      code.removeEventListener("wheel", wheel);
      code.removeEventListener("keydown", keydown);
      code.removeEventListener("touchstart", touchStart);
      code.removeEventListener("touchmove", touchMove);
      button.removeEventListener("click", run);
      reduced.removeEventListener("change", update);
      window.removeEventListener("resize", update);
      pointer.disconnect();
    };
  }, []);

  return { figure, sentence, ...view };
}

export function Predictions() {
  return (
    <figure className="predictions">
      <figcaption>Example</figcaption>
      {["France", "Germany"].map((country) => (
        <div key={country}>
          <span>
            The capital of {country} <mark>is</mark>
          </span>
          <span>→ Paris ({table.is.Paris})</span>
        </div>
      ))}
    </figure>
  );
}

const vocabularySize = Object.keys(table).length;

export function EntryCount() {
  const [input, setInput] = useState("3");
  const depth = Number(input || "1");
  const valid = Number.isInteger(depth) && depth >= 1 && depth <= 100;
  const entries = valid ? BigInt(vocabularySize) ** BigInt(depth + 1) : null;
  const count = entries?.toLocaleString("en-US");

  const scientific =
    entries && entries > 1_000_000_000n
      ? entries
          .toLocaleString("en-US", {
            notation: "scientific",
            maximumSignificantDigits: 4,
          })
          .split("E")
      : null;

  const formatted = scientific ? (
    <>
      {scientific[0]} <span className="math-operator">×</span> 10<sup>{scientific[1]}</sup>
    </>
  ) : (
    (count ?? "…")
  );

  return (
    <div className="entry-count">
      <p>
        If we just look back{" "}
        <span className="lookback">
          <input
            aria-label="Number of tokens to look back"
            type="number"
            inputMode="numeric"
            min="1"
            max="100"
            style={{ width: `calc(${Math.max(1, input.length)}ch + .55em)` }}
            placeholder="1"
            onBlur={() => {
              if (!input) setInput("1");
            }}
            onFocus={(event) => event.currentTarget.select()}
            value={input}
            aria-invalid={!valid}
            onChange={(event) => setInput(event.target.value)}
          />{" "}
          {depth === 1 ? "token" : "tokens"}
        </span>
        , we would have{" "}
        <strong aria-live="polite">
          {scientific && "≈ "}
          {formatted}
        </strong>{" "}
        entries in our table.
      </p>
      {valid ? (
        <div
          className="equation"
          role="math"
          aria-label={`${vocabularySize} to the power of ${depth} rows times ${vocabularySize} probabilities per row equals ${count} entries`}
        >
          <span>
            {vocabularySize}
            <sup>{depth}</sup>
            <small>rows</small>
          </span>
          <span className="math-operator">×</span>
          <span>
            {vocabularySize}
            <small>probabilities per row</small>
          </span>
          <span className="math-operator">{scientific ? "≈" : "="}</span>
          <span>
            {formatted}
            <small>entries</small>
          </span>
        </div>
      ) : (
        <div role="alert">Enter a whole number from 1 to 100.</div>
      )}
    </div>
  );
}

function prediction(step: string, frame: number, result: string) {
  if (step === "sample") return { current: "is", next: result };

  if (step === "compare") return { current: "is" };

  if (step === "missing") return { current: unseenPair };

  if (step !== "generate") return {};

  const { pass, line } = trace[frame];

  const tokens = prompt.concat(choices.slice(0, pass));
  const current = tokens.at(-1);
  const next = line >= 5 ? choices[pass] : undefined;

  if (line === 8 && next) tokens.push(next);

  return { tokens, current, next, line };
}

export default function Bigram() {
  const { figure, sentence, step, frame, result } = useSteps();

  const { tokens, current, next, line } = prediction(step, frame, result);

  const paired = step === "pairs" || step === "missing";
  const sampling = step === "sample";
  const expanding = step === "punctuation";

  const model = sampling ? words : table;
  const rows = paired ? pairs : model;
  const vocabulary = Object.keys(model);

  const axis = sampling ? "Current word" : "Current token";

  return (
    <figure ref={figure} className="model">
      {tokens &&
        sentence &&
        createPortal(
          <>
            {tokens.join(" ").replaceAll(" .", ".")}
            {next && line !== 8 && (
              <>
                {next !== "." && " "}
                <mark className={line === 5 ? "incoming" : ""}>{next}</mark>
              </>
            )}
          </>,
          sentence,
        )}
      <div className="model-title">{paired ? "Trigram" : "Bigram"} language model</div>
      <ProbabilityMatrix
        rows={rows}
        vocabulary={vocabulary}
        current={current}
        next={next}
        paired={paired}
        expanding={expanding}
        highlightPairs={step === "pairs"}
        caption={sampling ? "Next word" : "Next token"}
        axis={paired ? "Previous two tokens" : axis}
      />
      <figcaption>
        Each row shows the probabilities of the next {sampling ? "word" : "token"}
      </figcaption>
    </figure>
  );
}

export function ProbabilityMatrix({
  rows,
  vocabulary,
  current,
  next,
  caption,
  axis,
  paired,
  expanding,
  highlightPairs,
}: {
  rows: Probabilities;
  vocabulary: string[];
  current?: string;
  next?: string;
  caption: string;
  axis: string;
  paired?: boolean;
  expanding?: boolean;
  highlightPairs?: boolean;
}) {
  const tableClass = expanding ? "expanding" : "";

  return (
    <div className="matrix">
      <table className={paired ? "pairs" : tableClass} aria-label="Next token probabilities">
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th aria-hidden="true" />
            {vocabulary.map((word) => (
              <th scope="col" key={word}>
                <span>{word}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Object.keys(rows).map((word, index) => (
            <tr
              key={word}
              className={
                word === current ||
                (highlightPairs && (word === "France is" || word === "Germany is"))
                  ? "selected"
                  : ""
              }
            >
              <th scope="row">
                {index === 0 && (
                  <span className="row-axis" aria-hidden="true">
                    {axis}
                  </span>
                )}
                {word}
              </th>
              {vocabulary.map((to) => {
                const picked = word === current && to === next;
                const probability = rows[word][to] ?? 0;
                const cellClass = probability ? "possible" : "";

                return (
                  <td key={to} className={picked ? "picked" : cellClass}>
                    {expanding && words[word]?.The && to === "The" ? (
                      <span className="previous">
                        <span>1.0</span>
                        <span>0.0</span>
                      </span>
                    ) : (
                      decimal(probability)
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
