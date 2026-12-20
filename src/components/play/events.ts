export type Mode = "menu" | "lens" | "gravity" | null;

export function setLens(enabled: boolean) {
  document.documentElement.toggleAttribute("data-lens", enabled);
  window.dispatchEvent(new Event("play:lens"));
}

export function lensOn() {
  return document.documentElement.hasAttribute("data-lens");
}
