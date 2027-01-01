import { createElement, useEffect, useLayoutEffect, useRef, useState } from "react";
import Dimensions from "./Dimensions";
import EmbeddingPlot from "./EmbeddingPlot";
import { ProbabilityMatrix, table } from "./Bigram";
import StageFigure from "./StageFigure";
import { storyPointer } from "./storyPointer";
import "../styles/transformer.css";

export const vocabulary = Object.keys(table);
const ids = [0, 1, 2, 3, 5];

const promptTokens = ["The", "capital", "of", "France", "is"];

function prefixThrough(token: string) {
  return promptTokens.slice(0, promptTokens.indexOf(token) + 1).join(" ");
}

export function PrefixPicker() {
  return (
    <select name="prefix" aria-label="Input sequence" defaultValue="capital">
      {promptTokens.map((token) => (
        <option key={token} value={token}>
          {prefixThrough(token)}
        </option>
      ))}
    </select>
  );
}

export function Comparison() {
  const figure = useRef<HTMLElement>(null);
  const [step, setStep] = useState("bigram");
  const [prefix, setPrefix] = useState("capital");
  const [selection, setSelection] = useState("France");

  useEffect(() => {
    const visual = figure.current;
    const stage = visual?.closest<HTMLElement>(".comparison");
    const panel = visual?.closest<HTMLElement>(".figure-panel");
    if (!panel || !stage) return;

    const sections = Array.from(stage.querySelectorAll<HTMLElement>("section[data-example]"));
    const stacked = matchMedia("(max-width: 759px)");

    const activate = (active: HTMLElement) => {
      const mode = active.dataset.example;
      if (!mode || stage.dataset.mode === mode) return;

      sections.forEach((section) => section.toggleAttribute("data-active", section === active));
      stage.dataset.mode = mode;
      setStep(mode);
    };

    const update = () => {
      const line = (innerHeight + (stacked.matches ? panel.offsetHeight : 0)) / 2;

      stage.toggleAttribute(
        "data-entered",
        pointer.entered(sections[0].getBoundingClientRect().top <= line),
      );
      activate(
        pointer.section ??
          sections.find((section) => section.getBoundingClientRect().bottom > line) ??
          sections[3],
      );
    };

    const interact = (event: Event) => {
      const select = event.target;
      if (!(select instanceof HTMLSelectElement) || select.name !== "prefix") return;

      const section = select.closest<HTMLElement>("section[data-example]");
      if (!section) return;

      activate(section);
      setPrefix(select.value);
      const label = section.querySelector("output");
      if (label) label.textContent = select.value;
    };

    const pointer = storyPointer(stage, update);
    const observer = new ResizeObserver(update);

    observer.observe(panel);

    window.addEventListener("resize", update);
    stage.addEventListener("focusin", interact);
    stage.addEventListener("input", interact);
    update();

    return () => {
      observer.disconnect();
      pointer.disconnect();
      window.removeEventListener("resize", update);
      stage.removeEventListener("focusin", interact);
      stage.removeEventListener("input", interact);
    };
  }, []);

  return <ComparisonFigure {...{ figure, step, prefix, selection, setSelection }} />;
}
export function ComparisonFigure({
  figure,
  step,
  prefix,
  selection,
  setSelection,
}: {
  figure?: React.Ref<HTMLElement>;
  step: string;
  prefix: string;
  selection: string;
  setSelection: (value: string) => void;
}) {
  const country = step === "context" || step === "weights" ? selection : "France";
  const germany = country === "Germany";
  const city = germany ? "Berlin" : "Paris";
  const current = step === "compare" ? prefix : "is";

  // Illustrative distributions for each prefix of the prompt.
  const rows: typeof table = {
    The: { capital: 0.9, Paris: 0.1 },
    capital: { of: 1 },
    of: { France: 0.6, Germany: 0.4 },
    [country]: table[country],
    is: { Paris: germany ? 0.1 : 0.9, Berlin: germany ? 0.9 : 0.1 },
  };

  return (
    <StageFigure className="model" ref={figure} data-example={step}>
      <div className="prompt">
        {promptTokens.map((token, i) => {
          const word = token === "France" ? country : token;

          return (
            <span key={i}>
              {i > 0 && " "}
              {word === (step === "compare" ? prefix : country) ? (
                <strong key={word}>{word}</strong>
              ) : (
                word
              )}
            </span>
          );
        })}
      </div>
      <ProbabilityMatrix
        rows={table}
        vocabulary={vocabulary}
        current={current}
        caption="Bigram language model"
        axis="Current token"
      />
      <div className="context-table" aria-hidden={step === "bigram"}>
        <ProbabilityMatrix
          rows={rows}
          vocabulary={vocabulary}
          current={current}
          next={step === "compare" ? undefined : city}
          caption="Transformer-based LLM"
          axis="Input sequence"
        />
      </div>
      <figcaption>
        <div aria-live="polite">
          {step === "compare" && (
            <>
              The highlighted row represents the probability of the next token given{" "}
              <code>{prefixThrough(prefix)}</code>.
            </>
          )}
          {step === "context" && (
            <>
              Changing <code>{country}</code> updates the LLM’s probability distribution for{" "}
              <code>is</code>.
            </>
          )}
        </div>
        {step === "context" && (
          <div className="country-switch" role="radiogroup" aria-label="Country">
            {["France", "Germany"].map((name) => (
              <label key={name}>
                <input
                  type="radio"
                  name="country"
                  value={name}
                  checked={country === name}
                  onChange={() => setSelection(name)}
                />
                {name}
              </label>
            ))}
          </div>
        )}
      </figcaption>
    </StageFigure>
  );
}

const pieces = [
  "The",
  "␣cap",
  "ital",
  "␣of",
  "␣Fran",
  "ce",
  "␣Ger",
  "many",
  "␣is",
  "␣Paris",
  "␣Berlin",
  "␣Rome",
  "␣London",
  ".",
  "END",
];

const pieceIds = [0, 1, 2, 3, 4, 5, 8];

function TokenArray({ tokens, indices }: { tokens: string[]; indices: number[] }) {
  const list = useRef<HTMLOListElement>(null);
  const positions = useRef<number[]>([]);

  // Keep each index anchored to its token as the array reflows.
  useLayoutEffect(() => {
    const items = Array.from(list.current?.children ?? []);
    const previous = positions.current;

    positions.current = items.map((item) => item.getBoundingClientRect().left);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    items.forEach((item, i) => {
      if (previous[i] === undefined) return;

      const dx = previous[i] - positions.current[i];

      item.animate([{ transform: `translateX(${dx}px)` }, { transform: "translateX(0)" }], {
        duration: 280,
        easing: "cubic-bezier(.22,.68,.25,1)",
      });
    });
  }, [tokens]);

  return (
    <ol className="token-array" ref={list}>
      {indices.map((id, index) => (
        <li key={index}>
          <span key={tokens[id]}>{tokens[id]}</span>
          <small key={id}>{id}</small>
        </li>
      ))}
    </ol>
  );
}

function Vocabulary({ subwords }: { subwords: boolean }) {
  const tokens = subwords ? pieces : vocabulary;

  return (
    <div className="vocab-view" data-pieces={subwords}>
      <div className="axis-title">Vocabulary</div>
      <div className="array-scroll">
        <TokenArray tokens={tokens} indices={tokens.map((_, id) => id)} />
      </div>
      <TokenArray tokens={tokens} indices={subwords ? pieceIds : ids} />
    </div>
  );
}

export function Representation() {
  const figure = useRef<HTMLElement>(null);
  const previousMatrix = useRef<DOMRect | null>(null);
  const [mode, setMode] = useState("words");
  const [selected, setSelected] = useState(3);

  useLayoutEffect(() => {
    const from = previousMatrix.current;

    previousMatrix.current = null;
    const matrix = figure.current?.querySelector<HTMLElement>(".vectors");
    if (!from || !matrix) return;

    const to = matrix.getBoundingClientRect();
    const dx = from.left - to.left;
    const dy = from.top - to.top;

    matrix.animate(
      [
        {
          transformOrigin: "top left",
          transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width}, ${from.height / to.height})`,
        },
        { transformOrigin: "top left", transform: "none" },
      ],
      { duration: 320, easing: "cubic-bezier(.22,.68,.25,1)" },
    );
  }, [mode]);

  useEffect(() => {
    const visual = figure.current;
    const stage = visual?.closest<HTMLElement>(".token-stage");
    const track = stage?.closest<HTMLElement>(".token-scroll");
    const story = stage?.closest<HTMLElement>(".token-story");
    const sections = Array.from(stage?.querySelectorAll<HTMLElement>("[data-token]") ?? []);
    const [words, note, embedding, space, lookup] = sections;
    let top = 0;
    const dimensionNote = space?.querySelector("aside");
    if (!visual || !stage || !track || !story || !note) return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const stacked = matchMedia("(max-width: 759px)");
    let pin = 0;
    let hold = 0;

    const article = track.closest(".transformer");
    const heading = story.querySelector("h3") ?? track;

    const update = () => {
      const distance = pin - track.getBoundingClientRect().top;
      const remaining = document.documentElement.scrollHeight - innerHeight - scrollY;

      const line = top + (innerHeight - top) * 0.45;
      const lookupTop = lookup.getBoundingClientRect().top;
      const entering = heading.getBoundingClientRect().top <= innerHeight * 0.45;

      article?.toggleAttribute("data-representing", pointer.entered(entering));

      let active = sections[0];
      if (distance >= hold * 0.22) active = note;

      if (distance >= hold && embedding.getBoundingClientRect().top <= line) active = embedding;

      if (distance >= hold && space.getBoundingClientRect().top <= line) active = space;

      if (
        lookupTop <= line ||
        (remaining < 85 && distance >= hold) ||
        (lookupTop < innerHeight && lookup.matches(":focus-within"))
      )
        active = lookup;

      active = pointer.section ?? active;

      const recap = pointer.section
        ? pointer.recap
        : active === space && dimensionNote && dimensionNote.getBoundingClientRect().top <= line;

      const next = recap ? "embedding" : (active.dataset.token ?? "words");
      if (stage.dataset.mode === next && active.hasAttribute("data-active")) return;

      if (!reduced.matches && (next === "lookup" || next === "embedding")) {
        previousMatrix.current = visual.querySelector(".vectors")?.getBoundingClientRect() ?? null;
      }

      stage.dataset.mode = next;
      sections.forEach((section) => section.toggleAttribute("data-active", section === active));
      setMode(next);
    };

    const measure = () => {
      top = stacked.matches
        ? words.getBoundingClientRect().top - stage.getBoundingClientRect().top
        : 0;
      const noteTop = note.getBoundingClientRect().top - story.getBoundingClientRect().top;
      const focus = top + (innerHeight - top) * 0.48;

      pin = Math.min(0, focus - noteTop - note.offsetHeight / 2);
      hold = reduced.matches ? 0 : Math.min(320, innerHeight * 0.38);
      track.style.setProperty("--hold", hold + "px");
      story.style.setProperty("--pin", pin + "px");
      update();
    };

    const pointer = storyPointer(stage, update);
    const observer = new ResizeObserver(measure);

    const syncToken = () => {
      const token = lookup.querySelector("select");
      if (token) setSelected(Number(token.value));
    };

    syncToken();
    lookup.addEventListener("change", syncToken);
    observer.observe(stage);
    observer.observe(note);
    reduced.addEventListener("change", measure);
    window.addEventListener("resize", measure);

    lookup.addEventListener("focusin", update);

    measure();

    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", measure);
      window.removeEventListener("resize", measure);
      pointer.disconnect();
      lookup.removeEventListener("change", syncToken);
      lookup.removeEventListener("focusin", update);
    };
  }, []);

  return <RepresentationFigure {...{ figure, mode, selected }} />;
}
export function RepresentationFigure({
  figure,
  mode,
  selected,
}: {
  figure?: React.Ref<HTMLElement>;
  mode: string;
  selected: number;
}) {
  return (
    <StageFigure className="representation" ref={figure}>
      {(mode === "words" || mode === "pieces") && <Vocabulary subwords={mode === "pieces"} />}
      {mode === "space" && <EmbeddingPlot weights={weights} vocabulary={vocabulary} />}
      {mode === "embedding" && <Vectors />}
      {mode === "lookup" && <LookupDiagram selected={selected} />}
    </StageFigure>
  );
}

const embeddings: Record<string, number[]> = {
  The: [-0.14, 0.25, 0.1],
  capital: [-0.21, 0.61, 0.72],
  of: [0.05, -0.13, 0.3],
  France: [0.81, 0.32, -0.42],
  Germany: [0.77, 0.38, -0.39],
  is: [0.12, 0.04, -0.2],
  Paris: [0.84, 0.26, -0.42],
  Berlin: [0.74, 0.44, -0.42],
  Rome: [0.64, 0.62, -0.24],
  London: [0.52, 0.51, -0.19],
  ".": [0.11, -0.24, 0.64],
  END: [0.23, -0.32, 0.71],
};

export const weights = vocabulary.map((token) => embeddings[token]);

export function Weight() {
  return (
    <var>
      W<sub>E</sub>
    </var>
  );
}

function inputIds(selected: number) {
  return selected === 4 ? [0, 1, 2, 4, 5] : ids;
}

export function LookupText() {
  const [selected, setSelected] = useState(3);
  const input = inputIds(selected);

  return (
    <>
      <p>
        Given our token IDs and embedding matrix, we can now turn our tokens into embeddings. For{" "}
        <code>{input.map((id) => vocabulary[id]).join(" ")}</code>, we have a{" "}
        <Dimensions rows={input.length} columns={weights[0].length} /> matrix. Each row is the
        embedding of the corresponding token in our sentence.
      </p>
      <p>
        To get the embedding for{" "}
        <select
          aria-label="Token to look up"
          value={selected}
          onChange={(event) => setSelected(Number(event.target.value))}
        >
          {weights.map((_, id) => (
            <option value={id} key={id}>
              {vocabulary[id]}
            </option>
          ))}
        </select>
        , we’d look up <Weight />[{selected}], which gives us{" "}
        <code aria-live="polite">
          [{weights[selected].map((value) => value.toFixed(2)).join(", ")}]
        </code>
        . We can do this for every token in our input sequence at once.
      </p>
    </>
  );
}

// Use native MathML so the subscript and indexing brackets share a math baseline.
function LookupFormula() {
  const identifier = (symbol: string) => createElement("mi", null, symbol);
  const operator = (symbol: string) => createElement("mo", null, symbol);

  return createElement(
    "math",
    { display: "block" },
    identifier("x"),
    operator("="),
    createElement("msub", null, identifier("W"), identifier("E")),
    createElement("mspace", { width: "0.12em" }),
    createElement("mrow", null, operator("["), identifier("t"), operator("]")),
  );
}

function LookupDiagram({ selected }: { selected: number }) {
  const input = inputIds(selected);
  const [preview, setPreview] = useState<number | null>(null);
  const active = preview ?? selected;

  return (
    <div className="lookup-diagram">
      <div className="input-ids">
        <div>
          Token IDs, <var>t</var>
        </div>
        <div className="indices">
          [
          {input.map((id, i) => (
            <span key={id}>
              {i > 0 && ", "}
              <span
                data-selected={active === id}
                onPointerEnter={() => setPreview(id)}
                onPointerLeave={() => setPreview(null)}
              >
                {id}
              </span>
            </span>
          ))}
          ]
        </div>
      </div>
      <Vectors selected={active} />
      <div className="lookup-result">
        <div className="notation">
          <LookupFormula />
        </div>
        <Vectors selected={active} input={input} onPreview={setPreview} />
      </div>
    </div>
  );
}

function Vectors({
  input,
  selected,
  onPreview,
}: {
  input?: number[];
  selected?: number;
  onPreview?: (id: number | null) => void;
}) {
  const rows = input ?? weights.map((_, id) => id);

  return (
    <div className="vectors">
      {!input && (
        <div className="matrix-title">
          <div className="notation">
            Embedding matrix, <Weight />
          </div>
        </div>
      )}
      {selected === undefined && (
        <div className="axes">
          <span className="axis-title dimensions">dimension</span>
        </div>
      )}
      <div className="dimension-labels">
        {weights[0].map((_, i) => (
          <span key={i}>
            dim<sub>{i + 1}</sub>
          </span>
        ))}
      </div>
      <div className="vector-body">
        {selected === undefined && <span className="axis-title token-axis">token</span>}
        <div className="matrix-rows">
          {rows.map((id) => (
            <div
              key={id}
              className="vector-row"
              data-selected={selected === id}
              tabIndex={onPreview ? 0 : undefined}
              onPointerEnter={() => onPreview?.(id)}
              onPointerLeave={() => onPreview?.(null)}
              onFocus={() => onPreview?.(id)}
              onBlur={() => onPreview?.(null)}
            >
              <div>
                <span className="row-label">{vocabulary[id]}</span>
                <div className="coordinates">
                  {weights[id].map((value, i) => (
                    <span key={i}>{value.toFixed(2).replace("-", "−")}</span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
