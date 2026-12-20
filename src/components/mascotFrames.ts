// l2d-widget 0.1.2 has no FPS option. Take over only this Cubism 2
// instance's loop after "loaded". Leave unknown runtimes on their own loop.
type Cubism2 = { isDrawStart?: boolean; _drawFrameId?: number; draw?: () => void };

export function paceMascot(l2d: unknown, box: HTMLElement) {
  const state = (l2d as { _state?: { l2d2Model?: Cubism2 } })._state;
  const model = state?.l2d2Model;
  if (!model?.isDrawStart || typeof model._drawFrameId !== "number" || typeof model.draw !== "function") {
    return () => {};
  }

  const draw = model.draw.bind(model);
  cancelAnimationFrame(model._drawFrameId);
  let frame = 0;
  let next = 0;
  let activeUntil = 0;
  let lastInput = performance.now();

  function interact(event: PointerEvent) {
    lastInput = performance.now();
    // Keep the whole tap reaction fluid, even if the pointer stops moving.
    const tap = event.type === "pointerdown" && box.contains(event.target as Node);
    activeUntil = Math.max(activeUntil, lastInput + (tap ? 3500 : 900));
    next = Math.min(next, lastInput + 1000 / 60);
  }

  function tick(now: number) {
    if (now + 0.5 >= next) {
      const fps = now < activeUntil ? 60 : now - lastInput < 15000 ? 24 : 10;
      const period = 1000 / fps;
      // Accumulate fractional intervals (24 Hz on a 60 Hz display) without
      // replaying missed frames after a pause or a long main-thread task.
      next = (now - next < period ? next : now) + period;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    const hidden = document.hidden || box.style.opacity === "0" || getComputedStyle(box).visibility === "hidden";
    if (hidden && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else if (!hidden && !frame) {
      next = 0;
      frame = requestAnimationFrame(tick);
    }
  }

  // CSS hides the widget behind the owl, GitHub stats and the playground.
  // Rest/wake changes inline opacity. Avoid reading styles on every frame.
  const observer = new MutationObserver(sync);
  observer.observe(document.documentElement, {
    subtree: true,
    attributeFilter: ["data-play", "data-in-view", "data-github-visible"],
  });
  observer.observe(box, { attributeFilter: ["style"] });
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pointermove", interact, { passive: true });
  window.addEventListener("pointerdown", interact, { passive: true });
  sync();

  return () => {
    observer.disconnect();
    document.removeEventListener("visibilitychange", sync);
    window.removeEventListener("pointermove", interact);
    window.removeEventListener("pointerdown", interact);
    cancelAnimationFrame(frame);
  };
}
