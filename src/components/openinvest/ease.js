export const clamp = value => Math.min(1, Math.max(0, value));

export function ease(from, to, value) {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}
