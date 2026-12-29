// One illustrative attention head. The France example reproduces the
// article's last score row after rotation and scaling, to two decimals.
export const WQ = [
  [3, 0, 2, -2],
  [1, 1, 2, -1],
  [-5, -3, -3, 2],
];
export const WK = [
  [-0.14, 1.36, 2.04, -1.16],
  [2.82, 3.01, 0.85, -0.79],
  [-2.57, 1.41, 0.23, 0.11],
];
export const WV = [
  [0.8, -0.5, 0.3, 0.6],
  [0.4, 0.6, -0.7, 0.2],
  [-0.3, 0.1, 0.5, 0.9],
];
export const WO = [
  [0.7, 0.5, -0.2],
  [-0.2, 0.4, 0.3],
  [0.6, -0.5, 0.1],
  [0.1, 0.3, -0.8],
];

export function dot(a: number[], b: number[]) {
  return a.reduce((sum, n, i) => sum + n * b[i], 0);
}

export function mix(rows: number[][], factors: number[]) {
  return rows[0].map((_, j) =>
    dot(
      rows.map((row) => row[j]),
      factors,
    ),
  );
}

export function add(a: number[], b: number[]) {
  return a.map((v, i) => v + b[i]);
}

export const rotationRates = [30, 3];

export function rotatePair([a, b]: number[], degrees: number) {
  const angle = (degrees * Math.PI) / 180;

  return [a * Math.cos(angle) - b * Math.sin(angle), a * Math.sin(angle) + b * Math.cos(angle)];
}

export function rotate(row: number[], position: number) {
  return rotationRates.flatMap((rate, index) =>
    rotatePair(row.slice(2 * index, 2 * index + 2), position * rate),
  );
}

export function softmax(row: number[]) {
  const max = Math.max(...row);
  const exp = row.map((n) => Math.exp(n - max));
  const sum = exp.reduce((total, n) => total + n, 0);

  return exp.map((n) => n / sum);
}

export function attentionHead(input: number[][]) {
  const query = input.map((row) => mix(WQ, row));
  const key = input.map((row) => mix(WK, row));
  const value = input.map((row) => mix(WV, row));
  const rotatedQ = query.map(rotate);
  const rotatedK = key.map(rotate);
  const rawScores = rotatedQ.map((q) => rotatedK.map((k) => dot(q, k)));
  const scale = Math.sqrt(rotatedQ[0].length);
  const scores = rawScores.map((row) => row.map((score) => score / scale));
  const mask = scores.map((row, i) => row.map((n, j) => (j > i ? -Infinity : n)));
  const weights = mask.map(softmax);
  const mixValues = weights.map((row) => mix(value, row));
  const update = mixValues.map((row) => mix(WO, row));
  const residual = input.map((row, i) => add(row, update[i]));

  return {
    input,
    query,
    key,
    value,
    rotatedQ,
    rotatedK,
    rawScores,
    scores,
    mask,
    weights,
    mixValues,
    update,
    residual,
  };
}

// A small, bias-free MLP with illustrative weights shared by every token.
export const upWeights = [
  [-0.6, 0.8, 0.4, -0.5, 0.7, 0.1],
  [0.3, 0.2, -0.7, 0.6, 0.4, -0.9],
  [0.5, -0.4, 0.2, 0.7, 0.6, -0.3],
];
export const downWeights = [
  [0.3, -0.4, 0.5],
  [0.6, -0.2, 0.3],
  [-0.4, 0.7, 0.1],
  [0.5, 0.2, -0.6],
  [-0.3, 0.5, 0.8],
  [0.1, -0.5, 0.2],
];

export function mlp(input: number[][]) {
  const expanded = input.map((row) => mix(upWeights, row));
  const active = expanded.map((row) => row.map((n) => Math.max(0, n)));
  const update = active.map((row) => mix(downWeights, row));
  const residual = input.map((row, i) => add(row, update[i]));

  return { input, expanded, active, update, residual };
}
