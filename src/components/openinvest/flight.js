import { watch } from "./gaze.js";
import { blueprint } from "./blueprint.js";
import { flare } from "./glints.js";
import { pose, wingbeat } from "./wing.js";
import { drawSky } from "./sky.js";
import { clamp, ease } from "./ease.js";

const W = 2060, H = 763;

// Composite in the original optical coordinates before applying the wing rig.
// At every stage the two irises stay at (983, 350) and (1099, 350).
function paint(ctx, paper, wild, layers, photo, ink, time) {
  // Canvas restoration clears the transform even when the CSS size stays
  // unchanged. Fit every layer to the current backing store on every paint.
  const { width, height } = ctx.canvas;
  ctx.resetTransform();
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  if (photo < 1 && ink < 1) {
    ctx.globalAlpha = (1 - photo) * (1 - ink);
    ctx.drawImage(paper, 0, 0, width, height);
  }
  if (photo > 0 && ink < 1) {
    ctx.globalAlpha = photo * (1 - ink);
    ctx.drawImage(wild, 0, 0, width, height);
  }
  if (ink > 0 && layers) {
    const outline = ease(.53, 1, ink);
    ctx.globalAlpha = ink * (1 - outline);
    ctx.drawImage(layers.engraving, 0, 0, width, height);
    ctx.globalAlpha = ink * outline;
    ctx.drawImage(layers.outline, 0, 0, width, height);
    ctx.globalAlpha = ink;
    ctx.scale(width / W, height / H);
    flare(ctx, layers.plumes, time);
  }
  ctx.restore();
}

export function mountFlight(canvas, paper, wild) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const owl = canvas.parentElement;
  const sky = owl.parentElement;
  const section = sky.parentElement;
  const field = document.createElement("canvas");
  sky.prepend(field);
  const economical = navigator.connection?.saveData || navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4;
  const maxWidth = Math.min(paper.naturalWidth, economical ? 1536 : W);
  let ready = false, live = true, frame = 0;
  let material = "", resized = true;

  function schedule() {
    if (live && !document.hidden && !frame) {
      frame = requestAnimationFrame(render);
    }
  }
  const rig = wingbeat(canvas, schedule);
  const gaze = watch(owl, wild, schedule);
  let worker, layers;
  if (typeof OffscreenCanvas !== "undefined" && typeof Worker !== "undefined") {
    try {
      worker = new Worker(new URL("./drawing.worker.js", import.meta.url), { type: "module" });
      worker.postMessage({ width: maxWidth, economical });
      worker.onmessage = ({ data }) => {
        layers = data;
        material = "";
        schedule();
      };
    } catch {
      // Keep a faint photographic silhouette if the engraving is unavailable.
    }
  }

  function render(now) {
    frame = 0;
    const bounds = sky.getBoundingClientRect();
    const span = owl.offsetWidth;
    if (!span || (bounds.top > innerHeight && !owl.hasAttribute("data-follow"))) {
      gaze.sample(now, false, false);
      return;
    }
    const width = Math.min(maxWidth, Math.round(span * Math.max(1.4, devicePixelRatio)));
    const height = Math.round(width * H / W);
    if (resized || canvas.width !== width || canvas.height !== height) {
      resized = false;
      drawSky(field);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      material = "";
    }

    // Use untransformed geometry, including the space under the fixed nav.
    // The wings must be fully extended at the anchor even in landscape.
    const distance = Math.min(innerHeight, 950);
    const offset = parseFloat(getComputedStyle(section).scrollMarginTop) - section.getBoundingClientRect().top;
    const eye = bounds.top + bounds.height * 350 / H;
    const run = Math.max(1, Math.min(.67 * distance, innerHeight - eye - offset));
    const arrive = (innerHeight - eye) / run;
    const past = offset / distance;
    const inspect = document.documentElement.hasAttribute("data-lens");
    const flight = gaze.sample(now, arrive >= .83 && past < .035 && !document.documentElement.hasAttribute("data-play"), ready && !inspect && past < .01);
    const beat = flight?.beat ?? clamp((arrive - .10) / .90);
    const state = pose(beat);
    const show = ease(-.09, .24, arrive);
    const photo = ready ? (flight ? 1 : ease(.12, .52, beat)) : 0;

    // The engraving trails the section and thins out behind the project text.
    const ink = ease(.004, .205, past) * (layers ? 1 : .78);
    const settle = ease(.22, .76, past);
    const lift = -span * (.068 * state.drive + .035 * (1 - show));
    const scale = 1 - .36 * (1 - show) - .09 * state.drive + .33 * ease(.07, .72, past);
    const glide = Math.max(0, past - .046) * distance * .95 * ease(.046, .21, past);

    // Hand the same canvas to the viewport once the beat has finished. At
    // the switch the two coordinate systems give the same screen position.
    const follow = past >= .21;
    owl.toggleAttribute("data-follow", follow);
    const phase = Math.max(0, past - .21);
    const wide = ease(580, 1040, innerWidth);
    const x = (flight?.dx ?? 0) + settle * ((.09 + .08 * wide) * innerWidth + .022 * span * Math.sin(phase));
    const top = lift + glide + (follow ? bounds.top : 0);
    // Leave the eyes in the empty space next to the headings. The text
    // starts lower, so taper the line work towards the tail.
    const restingTop = Math.min(225, Math.max(126 + wide * 41, innerHeight * .18 + 54 * wide))
      + 14 * Math.sin(phase * 1.45) - bounds.height / 2;
    const y = (flight?.dy ?? 0) + top + (restingTop - top) * settle;
    const bank = (flight?.angle ?? 0) + 1.4 * state.drive - 1.7 * state.up + settle * 3 * Math.sin(phase * 1.3);
    const restingScale = Math.min(innerWidth * (1.05 - .16 * wide), innerHeight * 1.5, 1360) / span;
    const zoom = (scale + settle * (restingScale - scale)) * (flight?.size ?? 1);
    owl.style.transform = `translate3d(${x}px,${y}px,0) rotate(${bank}deg) scale(${zoom})`;
    const strength = 1 - (.60 - .05 * wide) * ease(.22, .43, past);
    owl.style.opacity = String(show * (1 - .44 * ink) * strength * (flight?.alpha ?? 1));
    field.style.transform = `translateY(${-50 + (1 - show) * 9 + settle * 23}%)`;

    // Soften lines under the title, then let them reappear in the margins.
    const edge = bounds.height * (.5 + .5 / scale) - glide / scale;
    const fadeAt = Math.max(edge, bounds.height * .48 * settle);
    owl.style.maskImage = glide > 0
      ? `linear-gradient(black ${fadeAt}px, rgba(0,0,0,.3) ${fadeAt + 100}px)`
      : "";

    // After the transition move the cached engraving with transforms only.
    const clock = Math.min(past, .55);
    const stamp = [inspect, photo, ink, ink ? clock : 0].join("/");
    const repaint = material !== stamp;
    if (repaint) {
      paint(ctx, paper, wild, layers, photo, ink, 4 + clock * 4);
      if (inspect && !follow) blueprint(ctx);
      material = stamp;
    }
    rig.render(beat, state, repaint);
    paper.style.visibility = "hidden";
  }

  function invalidate() {
    resized = true;
    schedule();
  }
  const resize = new ResizeObserver(invalidate);
  canvas.addEventListener("contextrestored", invalidate);
  field.addEventListener("contextrestored", invalidate);
  window.addEventListener("pageshow", invalidate);
  window.addEventListener("play:lens", schedule);
  window.addEventListener("play:mode", schedule);
  resize.observe(sky);
  wild.decode().then(() => { ready = true; schedule(); }).catch(() => {});
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  document.addEventListener("visibilitychange", invalidate);
  return () => {
    live = false;
    cancelAnimationFrame(frame);
    owl.removeAttribute("data-follow");
    resize.disconnect();
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    canvas.removeEventListener("contextrestored", invalidate);
    field.removeEventListener("contextrestored", invalidate);
    window.removeEventListener("pageshow", invalidate);
    document.removeEventListener("visibilitychange", invalidate);
    worker?.terminate();
    layers?.engraving.close();
    layers?.outline.close();
    window.removeEventListener("play:lens", schedule);
    window.removeEventListener("play:mode", schedule);
    gaze.dispose();
    rig.destroy();
    field.remove();
    canvas.width = 0;
    paper.style.visibility = "";
    owl.style.maskImage = "";
    owl.style.transform = "";
    owl.style.opacity = "";
  };
}
