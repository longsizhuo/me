// The rig always uses 2060 × 763 coordinates, including on a smaller source.
function samplePatch(ctx, source, x, y, w, h, ...target) {
  const sx = source.naturalWidth / 2060, sy = source.naturalHeight / 763;
  ctx.drawImage(source, x * sx, y * sy, w * sx, h * sy, ...target);
}

// Isolate the cool sky reflections in the upper 12 pixels of both eyes.
// The unlit pupil and amber iris have almost no blue. Sample the local
// photograph once, after decode, rather than moving its highlights with the pupil.
function cornealLight(source) {
  const strip = document.createElement("canvas");
  strip.width = 200;
  strip.height = 12;
  const ctx = strip.getContext("2d");
  if (!ctx) return null;
  samplePatch(ctx, source, 941, 335, strip.width, strip.height, 0, 0, strip.width, strip.height);
  let pixels;
  try {
    pixels = ctx.getImageData(0, 0, strip.width, strip.height);
  } catch {
    // Some browsers restrict pixel reads. Keep gaze and shading functional.
    return null;
  }
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const alpha = Math.max(0, (data[i + 2] - 12) * 1.32);
    for (let c = i; c < i + 3; c++) data[c] *= 1.42;
    data[i + 3] = alpha;
  }
  ctx.putImageData(pixels, 0, 0);
  return strip;
}

// Local coordinates: the beak is on the right for each mirrored eye.
// Only replace the old pupil, leaving the real iris texture and dark rim intact.
function drawGaze(ctx, reflection, sign, x, y) {
  const gazeX = -sign * x;
  const amount = Math.min(1, Math.hypot(x, y) / 2);
  ctx.save();
  ctx.globalAlpha = amount;

  const iris = ctx.createRadialGradient(0, 0, 10.5, 0, 0, 16.5);
  iris.addColorStop(0, sign < 0 ? "#ae7308" : "#935e05");
  iris.addColorStop(0.28, sign < 0 ? "#ad7006" : "#99640a");
  iris.addColorStop(1, "#b8790600");
  ctx.fillStyle = iris;
  ctx.fillRect(-17, -17, 34, 34);

  // Soft pupil edge and a narrow penumbra that move with the gaze.
  const pupil = ctx.createRadialGradient(gazeX, y, 9.6, gazeX + 0.6, y - 0.4, 15);
  pupil.addColorStop(0, "#020205");
  pupil.addColorStop(0.19, "#070406");
  pupil.addColorStop(0.46, "#32130571");
  pupil.addColorStop(1, "#30160200");
  ctx.fillStyle = pupil;
  ctx.fillRect(-24, -18, 48, 42);

  // The brow casts a slanted shadow. It stays on the socket when the
  // pupil moves underneath it, as does the reflection on the cornea.
  const brow = ctx.createLinearGradient(4, -9, -4, 7);
  brow.addColorStop(0, "#100916f5");
  brow.addColorStop(0.34, "#1d0808aa");
  brow.addColorStop(0.70, "#37150241");
  brow.addColorStop(1, "#4b230000");
  ctx.fillStyle = brow;
  ctx.fillRect(-24, -18, 48, 42);

  if (reflection) {
    ctx.scale(-sign, 1);
    ctx.drawImage(reflection, -(100 + 55 * sign), -12);
    ctx.scale(-sign, 1);
  }
  // Feather the upper edge into the photograph under the brow feathers.
  const edge = ctx.createLinearGradient(5, -11, 1, -5);
  edge.addColorStop(0, "transparent");
  edge.addColorStop(1, "black");
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = edge;
  ctx.fillRect(-24, -18, 48, 42);
  const rim = ctx.createRadialGradient(-1, 0, 15, -1, 0, 21);
  rim.addColorStop(0, "black");
  rim.addColorStop(1, "transparent");
  ctx.fillStyle = rim;
  ctx.fillRect(-24, -18, 48, 42);
  ctx.restore();
}

// Only the two irises need to move. Work in the photographic plate's
// coordinates with a small transparent surface, independent of the wing rig.
export function watch(owl, source, wake) {
  const button = owl.parentElement.querySelector(".oi-trigger");
  const eyes = document.createElement("canvas");
  eyes.width = 400;
  eyes.height = 112;
  eyes.className = "oi-eyes";
  eyes.style.cssText = "width:9.708738%;height:7.33945%;left:45.67961%;top:42.20183%;";
  owl.append(eyes);
  const ctx = eyes.getContext("2d");
  let reflection;
  let x = 0,
    y = 0,
    tx = 0,
    ty = 0;
  let enabled = false,
    frame = 0,
    timer = 0,
    blink = 0;
  let last = 0,
    prevX = 0,
    prevY = 0;
  let start = 0,
    duration = 0,
    launch = false;
  let nextFlinch = 0;

  function paint() {
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, -1882, -644);
    ctx.clearRect(941, 322, 200, 56);
    for (const sign of [-1, 1]) {
      const cx = 1041 + sign * 55;
      ctx.save();
      ctx.translate(cx, 347);
      ctx.scale(-sign, 1);
      ctx.beginPath();
      // Match the whole opening, including the lower amber crescent.
      ctx.moveTo(-25, -9);
      ctx.quadraticCurveTo(-19, -17, -7, -15);
      ctx.bezierCurveTo(1, -13, 16, -7, 21, 3);
      ctx.bezierCurveTo(22, 23, -14, 32, -24, 8);
      ctx.quadraticCurveTo(-28, 0, -25, -9);
      ctx.clip();
      if (Math.abs(x) + Math.abs(y) > 0.12) {
        if (reflection === undefined) reflection = cornealLight(source);
        drawGaze(ctx, reflection, sign, x, y);
      }
      ctx.scale(-sign, 1);
      if (blink > 0) {
        const seam = -18 + blink * 35;
        // The moving lid casts a second shadow. As it closes, keep the
        // remaining sliver of iris dark all the way to the lower rim.
        const shade = ctx.createLinearGradient(0, seam + 1, 0, seam + 11);
        shade.addColorStop(0, "#160919f5");
        shade.addColorStop(1, `rgba(22,9,25,${blink ** 5})`);
        ctx.fillStyle = shade;
        ctx.fillRect(-27, -18, 54, 43);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-27, -22);
        ctx.lineTo(27, -22);
        ctx.lineTo(27, seam - 5);
        ctx.quadraticCurveTo(0, seam + 4, -27, seam - 5);
        ctx.closePath();
        ctx.clip();
        samplePatch(ctx, source, cx - 16 - sign * 4, 289, 32, 26, -27, -20, 54, 40);
        const fold = ctx.createLinearGradient(0, seam - 12, 0, seam);
        fold.addColorStop(0, "#21152800");
        fold.addColorStop(1, "#21152899");
        ctx.fillStyle = fold;
        ctx.fillRect(-27, -22, 54, 44);
        ctx.restore();
        ctx.strokeStyle = "#352639";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-27, seam - 5);
        ctx.quadraticCurveTo(0, seam + 4, 27, seam - 5);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  let blinkStart = 0;
  function request() {
    if (enabled && !frame && !document.hidden) frame = requestAnimationFrame(look);
  }
  function waitForBlink() {
    clearTimeout(timer);
    timer = setTimeout(
      () => {
        blinkStart = performance.now();
        request();
      },
      3500 + Math.random() * 3400,
    );
  }
  function look(now) {
    frame = 0;
    if (!enabled || document.hidden) return;
    x += (tx - x) * 0.35;
    y += (ty - y) * 0.35;
    if (blinkStart) {
      const t = Math.max(0, (now - blinkStart) / 215);
      blink = Math.sin(Math.PI * Math.min(1, t)) ** 0.75;
      if (t >= 1) {
        blinkStart = blink = 0;
        waitForBlink();
      }
    }
    paint();
    if (blinkStart || Math.abs(x - tx) + Math.abs(y - ty) > 0.05) request();
  }
  function move(e) {
    if (!enabled || document.hidden) return;
    const box = button.getBoundingClientRect();
    const dx = e.clientX - (box.left + box.width * 0.505);
    const dy = e.clientY - (box.top + box.height * 0.455);
    const r = Math.hypot(dx, dy);
    tx = (7 * dx) / Math.max(44, r);
    ty = (5.8 * dy) / Math.max(44, r);
    const dt = e.timeStamp - last;
    const speed = Math.hypot(e.clientX - prevX, e.clientY - prevY) / Math.max(1, dt);
    if (
      e.pointerType === "mouse" &&
      last &&
      dt > 0 &&
      dt < 90 &&
      speed > 1.65 &&
      r < box.width * 0.22 &&
      e.timeStamp > nextFlinch
    ) {
      nextFlinch = e.timeStamp + 2100;
      react(false);
    }
    prevX = e.clientX;
    prevY = e.clientY;
    last = e.timeStamp;
    request();
  }
  function centre() {
    tx = ty = 0;
    last = 0;
    request();
  }
  function react(fly) {
    if (start && (launch || !fly)) return;
    launch = fly;
    start = performance.now();
    duration = fly ? 1760 : 680;
    wake();
  }
  const click = () => react(true);
  button.addEventListener("click", click);
  function setActive(on) {
    if (enabled === on) return;
    enabled = on;
    eyes.style.display = on ? "block" : "none";
    if (on) {
      window.addEventListener("pointermove", move, { passive: true });
      window.addEventListener("pointerdown", move, { passive: true });
      document.documentElement.addEventListener("pointerleave", centre);
      waitForBlink();
      request();
    } else {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      document.documentElement.removeEventListener("pointerleave", centre);
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      x = y = tx = ty = last = frame = blink = blinkStart = 0;
    }
  }
  return {
    sample(now, atRest, gaze) {
      if (!atRest || document.hidden || now >= start + duration) start = 0;
      setActive(atRest && gaze && !start && !document.hidden);
      if (!start) {
        eyes.style.display = enabled ? "block" : "none";
        return;
      }
      wake();
      const t = Math.max(0, (now - start) / duration);
      if (!launch) return { beat: t, dx: 0, dy: 0, angle: 0, size: 1, alpha: 1 };
      const leaving = t < 0.44;
      const run = leaving ? t / 0.44 : (1 - t) / 0.56;
      const s = run * run;
      return {
        beat: (leaving ? run : 1 - run) * 0.88,
        dx: (leaving ? 1 : -1) * s * innerWidth * 0.94,
        dy: -s * button.clientHeight * 0.55,
        angle: (leaving ? -14 : 11) * Math.sin(Math.PI * run),
        size: 1 - (leaving ? 0.12 : 0.63) * s,
        alpha: Math.min(1, (1 - s) * 3.2),
      };
    },
    dispose() {
      button.removeEventListener("click", click);
      setActive(false);
      eyes.remove();
    },
  };
}
