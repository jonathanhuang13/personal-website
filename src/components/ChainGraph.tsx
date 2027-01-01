import { useEffect, useState } from "react";
import { links, pathToOutput, variables, type Variable } from "./chainExample";
import type { chainEquations } from "./lossEquations";
import "../styles/chain.css";

const positions: Record<Variable, [number, number]> = {
  a: [54, 144],
  b: [54, 244],
  e: [218, 194],
  c: [218, 94],
  d: [382, 144],
  f: [382, 44],
  L: [546, 94],
};

export default function ChainGraph({
  active,
  equations,
}: {
  active: boolean;
  equations: ReturnType<typeof chainEquations>;
}) {
  const [selected, select] = useState<Variable>("a");
  const [preview, inspect] = useState<Variable>();
  const current = preview ?? selected;
  const path = pathToOutput(current);
  const equation = equations.gradients.find((item) => item.key === current);

  function onPath(output: Variable) {
    return path.some((input) => links[input].to === output);
  }

  function controls(target: Variable) {
    return {
      "data-current": target === current,
      "aria-pressed": target === selected,
      onPointerEnter: () => inspect(target),
      onPointerLeave: () => inspect(undefined),
      onFocus: () => inspect(target),
      onBlur: () => inspect(undefined),
      onClick: () => select(target),
    };
  }

  useEffect(() => {
    const buttons = document.querySelectorAll<HTMLButtonElement>("#chain-rule [data-gradient]");
    const controller = new AbortController();
    const options = { signal: controller.signal };

    buttons.forEach((button) => {
      const key = button.dataset.gradient as Variable;

      button.addEventListener("pointerenter", () => inspect(key), options);
      button.addEventListener("focus", () => inspect(key), options);
      button.addEventListener("pointerleave", () => inspect(undefined), options);
      button.addEventListener("blur", () => inspect(undefined), options);
      button.addEventListener("click", () => select(key), options);
    });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    document
      .querySelectorAll<HTMLButtonElement>("#chain-rule [data-gradient]")
      .forEach((button) => {
        button.toggleAttribute("data-lit", active && button.dataset.gradient === current);
        button.setAttribute("aria-pressed", String(button.dataset.gradient === selected));
      });
  }, [active, current, selected]);

  return (
    <div className="chain-graph" inert={!active}>
      <div className="chain-map">
        <svg viewBox="0 0 600 288" aria-hidden="true">
          {variables.map((key) => {
            if (key === "L") return null;

            const [x, y] = positions[key];
            const [tx, ty] = positions[links[key].to];

            return (
              <path
                key={key}
                data-path={path.includes(key)}
                d={`M${x + 47} ${y} C${x + 69} ${y} ${tx - 109} ${ty + Math.sign(y - ty) * 20} ${tx - 94} ${ty + Math.sign(y - ty) * 10}`}
              />
            );
          })}
          {equations.operations.map(({ output }) => {
            const [x, y] = positions[output];

            return (
              <path
                key={output}
                transform={`translate(${x - 82} ${y})`}
                data-path={onPath(output)}
                d="M16 0H33 M27 -5L33 0L27 5"
              />
            );
          })}
        </svg>
        {equations.operations.map(({ output, symbol }) => {
          const [x, y] = positions[output];

          return (
            <div
              className="chain-operator"
              key={output}
              style={{ left: (x - 82) / 6 + "%", top: (y / 288) * 100 + "%" }}
              data-path={onPath(output)}
            >
              <span aria-hidden="true">{symbol}</span>
            </div>
          );
        })}
        {variables.map((key) => {
          const [x, y] = positions[key];
          const operation = equations.operations.find(({ output }) => output === key);

          return (
            <button
              key={key}
              style={{ left: x / 6 + "%", top: (y / 288) * 100 + "%" }}
              data-path={key === "L" || path.includes(key)}
              {...controls(key)}
            >
              <var>{key}</var>
              {operation && (
                <span
                  className="result-equation"
                  dangerouslySetInnerHTML={{ __html: operation.calculation }}
                />
              )}
            </button>
          );
        })}
      </div>
      <div className="chain-work" aria-live="polite">
        <span key={current} dangerouslySetInnerHTML={{ __html: equation?.calculation ?? "" }} />
      </div>
      <div className="viz-caption">
        A visual diagram of how one function depends on others and how its derivatives are
        calculated.
      </div>
    </div>
  );
}
