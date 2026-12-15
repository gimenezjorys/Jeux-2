/**
 * Trigonométrie déterministe : polynômes évalués avec + et × seulement (exacts au bit près
 * entre moteurs, IEEE 754). Domaine : −90 ≤ deg ≤ 90. Écart à Math.sin < 1e-13.
 */
const DEG = Math.PI / 180;

export function sinDeg(deg: number): number {
  const x = deg * DEG;
  const x2 = x * x;
  // Série de Taylor jusqu'à x^21 (forme de Horner)
  let p = 1 / 51090942171709440000; // 1/21!
  p = p * x2 - 1 / 121645100408832000; // 1/19!
  p = p * x2 + 1 / 355687428096000; // 1/17!
  p = p * x2 - 1 / 1307674368000; // 1/15!
  p = p * x2 + 1 / 6227020800; // 1/13!
  p = p * x2 - 1 / 39916800; // 1/11!
  p = p * x2 + 1 / 362880; // 1/9!
  p = p * x2 - 1 / 5040; // 1/7!
  p = p * x2 + 1 / 120; // 1/5!
  p = p * x2 - 1 / 6; // 1/3!
  p = p * x2 + 1;
  return p * x;
}

export function cosDeg(deg: number): number {
  const x = deg * DEG;
  const x2 = x * x;
  let p = 1 / 2432902008176640000; // 1/20!
  p = p * x2 - 1 / 6402373705728000; // 1/18!
  p = p * x2 + 1 / 20922789888000; // 1/16!
  p = p * x2 - 1 / 87178291200; // 1/14!
  p = p * x2 + 1 / 479001600; // 1/12!
  p = p * x2 - 1 / 3628800; // 1/10!
  p = p * x2 + 1 / 40320; // 1/8!
  p = p * x2 - 1 / 720; // 1/6!
  p = p * x2 + 1 / 24; // 1/4!
  p = p * x2 - 1 / 2; // 1/2!
  p = p * x2 + 1;
  return p;
}
