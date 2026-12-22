import { createElement, useEffect, useLayoutEffect, useRef, useState } from "react";
import EmbeddingPlot from "./EmbeddingPlot";
import { ProbabilityMatrix, table } from "./Bigram";
import "../styles/transformer.css";

const vocabulary = Object.keys(table);
const ids = [0, 1, 2, 3, 5];

export function Comparison() {
  const figure = useRef<HTMLElement>(null);
  const [step, setStep] = useState("bigram");

  useEffect(() => {
    const stage = figure.current?.closest<HTMLElement>(".comparison");
    const track = stage?.closest<HTMLElement>(".comparison-scroll");
    const article = stage?.closest<HTMLElement>(".transformer");
    if (!stage || !track || !article) return;

    const sections = Array.from(stage.querySelectorAll<HTMLElement>("section[data-example]"));
    const stacked = matchMedia("(max-width: 759px)");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");

    const comparison = sections[1];
    let pin = 0;
    let hold = 0;

    const update = () => {
      const progress = pin - track.getBoundingClientRect().top;
      let active = comparison;
      if (progress < -comparison.offsetHeight / 2) active = sections[0];

      if (progress > hold + comparison.offsetHeight / 2) active = sections[2];

      const mode = active.dataset.example;
      const country = progress < hold / 2 ? "France" : "Germany";

      if (stage.dataset.mode !== mode) {
        sections.forEach((section) => section.toggleAttribute("data-active", section === active));
        stage.dataset.mode = mode;
      }

      setStep(active === sections[0] ? "bigram" : country);
    };

    // Pin the article while the comparison paragraph is in the reading area.
    // The extra scroll distance is consumed here, without adding gaps between paragraphs.
    const measure = () => {
      const top = stacked.matches ? (figure.current?.offsetHeight ?? 0) : 0;
      const center = top + (innerHeight - top) / 2;

      const middle =
        comparison.getBoundingClientRect().top -
        article.getBoundingClientRect().top +
        comparison.offsetHeight / 2;

      const figureHeight = figure.current?.offsetHeight ?? 0;

      const limit = stacked.matches
        ? -Infinity
        : figureHeight - stage.offsetTop - stage.offsetHeight;

      pin = Math.min(0, Math.max(limit, center - middle));
      hold = reduced.matches ? 0 : Math.min(400, innerHeight * 0.45);
      track.style.setProperty("--hold", hold + "px");
      article.style.setProperty("--pin", pin + "px");
      update();
    };

    const observer = new ResizeObserver(measure);

    observer.observe(stage);
    observer.observe(comparison);
    window.addEventListener("scroll", update);
    window.addEventListener("resize", measure);
    reduced.addEventListener("change", measure);
    measure();

    return () => {
      observer.disconnect();

      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", measure);
      reduced.removeEventListener("change", measure);
    };
  }, []);

  const germany = step === "Germany";
  const country = germany ? "Germany" : "France";

  // Illustrative distributions for each prefix of the prompt.
  const rows: typeof table = {
    The: { capital: 0.9, Paris: 0.1 },
    capital: { of: 1 },
    of: { France: 0.6, Germany: 0.4 },
    [country]: table[country],
    is: { Paris: germany ? 0.1 : 0.9, Berlin: germany ? 0.9 : 0.1 },
  };

  return (
    <figure className="model" ref={figure} data-example={step}>
      <div className="prompt">
        The capital of <strong key={country}>{country}</strong> is
      </div>
      <ProbabilityMatrix
        rows={table}
        vocabulary={vocabulary}
        current="is"
        caption="Bigram language model"
        axis="Current token"
      />
      <div className="context-table" aria-hidden={step === "bigram"}>
        <ProbabilityMatrix
          rows={rows}
          vocabulary={vocabulary}
          current="is"
          next={germany ? "Berlin" : "Paris"}
          caption="Transformer-based LLM"
          axis="Input sequence"
        />
      </div>
    </figure>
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
  const [mode, setMode] = useState("words");
  const [selected, setSelected] = useState(3);

  useEffect(() => {
    const visual = figure.current;
    const stage = visual?.closest<HTMLElement>(".token-stage");
    const track = stage?.closest<HTMLElement>(".token-scroll");
    const story = stage?.closest<HTMLElement>(".token-story");
    const sections = Array.from(stage?.querySelectorAll<HTMLElement>("[data-token]") ?? []);
    const [, note, embedding, space, lookup] = sections;
    if (!visual || !stage || !track || !story || !note) return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const stacked = matchMedia("(max-width: 759px)");
    let pin = 0;
    let hold = 0;

    const article = track.closest(".transformer");

    const update = () => {
      const distance = pin - track.getBoundingClientRect().top;
      const top = stacked.matches ? visual.offsetHeight : 0;
      const remaining = document.documentElement.scrollHeight - innerHeight - scrollY;

      const line = top + (innerHeight - top) * 0.45;
      const lookupTop = lookup.getBoundingClientRect().top;
      const entering = track.getBoundingClientRect().top < innerHeight * 0.54;

      article?.toggleAttribute("data-representing", entering);

      let active = sections[0];
      if (distance >= hold * 0.22) active = note;

      if (distance >= hold && embedding.getBoundingClientRect().top <= line) active = embedding;

      if (distance >= hold && space.getBoundingClientRect().top <= line) active = space;

      if (
        lookupTop <= line ||
        (remaining < 85 && distance >= hold) ||
        (lookupTop < innerHeight &&
          lookup.matches(":focus-within, :has(button:hover,select:hover)"))
      )
        active = lookup;

      const next = active.dataset.token ?? "words";
      if (stage.dataset.mode === next) return;

      stage.dataset.mode = next;
      sections.forEach((section) => section.toggleAttribute("data-active", section === active));
      setMode(next);
    };

    const measure = () => {
      const top = stacked.matches ? visual.offsetHeight : 0;
      const noteTop = note.getBoundingClientRect().top - story.getBoundingClientRect().top;
      const focus = top + (innerHeight - top) * 0.48;

      pin = Math.min(0, focus - noteTop - note.offsetHeight / 2);
      hold = reduced.matches ? 0 : Math.min(320, innerHeight * 0.38);
      track.style.setProperty("--hold", hold + "px");
      story.style.setProperty("--pin", pin + "px");
      update();
    };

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
    window.addEventListener("scroll", update);
    lookup.addEventListener("focusin", update);
    lookup.addEventListener("pointerover", update);
    measure();

    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", measure);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", update);
      lookup.removeEventListener("change", syncToken);
      lookup.removeEventListener("focusin", update);
      lookup.removeEventListener("pointerover", update);
    };
  }, []);

  return (
    <figure className="representation" ref={figure}>
      {(mode === "words" || mode === "pieces") && <Vocabulary subwords={mode === "pieces"} />}
      {mode === "space" && <EmbeddingPlot weights={plotWeights} vocabulary={vocabulary} />}
      {mode === "embedding" && <Vectors />}
      {mode === "lookup" && <LookupDiagram selected={selected} />}
    </figure>
  );
}

const weights = [
  [-0.14, 0.25, 0.1],
  [-0.21, 0.61, 0.72],
  [0.05, -0.13, 0.3],
  [0.81, 0.32, -0.42],
  [0.77, 0.38, -0.39],
  [0.12, 0.04, -0.2],
];

// The printed matrix is an excerpt. Complete the plot with illustrative vectors
// for the remaining vocabulary, keeping each capital near its country.
const additionalVectors: Record<string, number[]> = {
  Paris: [0.84, 0.26, -0.42],
  Berlin: [0.74, 0.44, -0.42],
  Rome: [0.64, 0.62, -0.24],
  London: [0.52, 0.51, -0.19],
  ".": [0.11, -0.24, 0.64],
  END: [0.23, -0.32, 0.71],
};

const plotWeights = vocabulary.map((token, id) => weights[id] ?? additionalVectors[token]);

function Shape() {
  return (
    <span className="shape">
      <button className="length">5</button> × <button className="width">3</button>
    </span>
  );
}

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
        <code>{input.map((id) => vocabulary[id]).join(" ")}</code>, we have a <Shape /> matrix. Each
        row is the embedding of the corresponding token in our sentence.
      </p>
      <aside className="lookup-caption">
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
      </aside>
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
        <Vectors selected={active} input={input} />
      </div>
    </div>
  );
}

function Vectors({ input, selected }: { input?: number[]; selected?: number }) {
  const rows = input ?? weights.map((_, id) => id);

  return (
    <div className="vectors">
      {!input && (
        <div className="notation">
          Embedding matrix, <Weight />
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
            <div key={id} className="vector-row" data-selected={selected === id}>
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
