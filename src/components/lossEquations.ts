import { links, operations, pathToOutput, variables, type Variable } from "./chainExample";
import { renderToString } from "katex";

// Render at build time. Keep each factor separate so it can focus its matrix cell.
function math(tex: string) {
  return renderToString(tex, { output: "mathml" });
}

export function lossEquations(probabilities: number[]) {
  const product = probabilities.reduce((total, p) => total * p, 1);
  const [coefficient, exponent] = product.toExponential(2).split("e");
  const logLikelihood = probabilities.reduce((total, p) => total + Math.log(p), 0);
  const probabilitiesText = probabilities.map((p) => p.toFixed(2));
  const logs = probabilitiesText.map((p) => math(String.raw`\ln(${p})`));

  return [
    {
      label: "Maximum likelihood",
      equals: math("="),
      start: math(String.raw`\mathrm{MLE}`),
      terms: probabilitiesText.map(math),
      operator: math(String.raw`\times`),
      end: math(String.raw`${coefficient}\times 10^{${exponent}}`),
    },
    {
      label: "Log likelihood",
      equals: math("="),
      start: math(String.raw`\text{Log likelihood}`),
      terms: logs,
      operator: math("+"),
      end: math(logLikelihood.toFixed(2)),
    },
    {
      label: "Negative log likelihood",
      equals: math("="),
      start: math(String.raw`\text{Negative log likelihood},\ L`),
      prefix: math("-("),
      terms: logs,
      suffix: math(")"),
      operator: math("+"),
      end: math((-logLikelihood).toFixed(2)),
    },
  ];
}

export function partial(output: Variable, input: Variable) {
  return String.raw`\frac{\partial ${output}}{\partial ${input}}`;
}

export function chainEquations() {
  const gradients = variables.map((key) => {
    const path = pathToOutput(key);
    const lhs = partial("L", key);
    const factors = path.map((input) => links[input].factor);
    const result = factors.filter((factor) => factor !== "1").join("") || "1";

    const derivatives = path
      .map((input) => partial(links[input].to, input))
      .join(String.raw`\cdot `);

    const work = path.length > 1 ? [derivatives, factors.join(String.raw`\cdot `)] : [];

    return {
      key,
      calculation: math(String.raw`\displaystyle ${[lhs, ...work, result].join(" = ")}`),
    };
  });

  return {
    gradients,
    operations: operations.map((op) => ({ ...op, calculation: math(op.equation) })),
  };
}
