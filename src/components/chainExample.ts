export const variables = ["a", "b", "e", "c", "d", "f", "L"] as const;
export type Variable = (typeof variables)[number];
type Input = Exclude<Variable, "L">;

export const operations = [
  { output: "e", symbol: "×", equation: "e = a \\cdot b" },
  { output: "d", symbol: "+", equation: "d = c + e" },
  { output: "L", symbol: "2×", equation: "L = 2 \\cdot f \\cdot d" },
] as const;

// Each input has one path to L. The factor is the local partial derivative.
export const links = {
  a: { to: "e", factor: "b" },
  b: { to: "e", factor: "a" },
  c: { to: "d", factor: "1" },
  e: { to: "d", factor: "1" },
  d: { to: "L", factor: "2f" },
  f: { to: "L", factor: "2d" },
} as const;

export function pathToOutput(key: Variable): Input[] {
  return key === "L" ? [] : [...pathToOutput(links[key].to), key];
}
