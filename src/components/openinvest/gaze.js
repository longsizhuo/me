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
      ctx.moveTo(-21, -10);
      ctx.quadraticCurveTo(-16, -16, -7, -14);
      ctx.quadraticCurveTo(10, -6, 19, 6);
      ctx.bezierCurveTo(14, 26, -24, 27, -21, -10);
      ctx.clip();
      ctx.scale(-sign, 1);
      if (Math.abs(x) + Math.abs(y) > 0.12) {
        const gold = ctx.createRadialGradient(0, 0, 7, 0, 0, 22);
        gold.addColorStop(0, "#be7509");
        gold.addColorStop(0.6, "#ba7407");
        gold.addColorStop(1, "#d4830000");
        ctx.fillStyle = gold;
        ctx.fillRect(-24, -17, 48, 40);
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(x, y, 11.6, 11.9, 0, 0, 2 * Math.PI);
        ctx.clip();
        ctx.drawImage(source, cx - 12, 335, 24, 24, x - 12, y - 12, 24, 24);
        ctx.restore();
        ctx.fillStyle = "#ffffff9e";
        ctx.beginPath();
        ctx.arc(-7 - sign * 3, -5, 1.85, 0, Math.PI * 2);
        ctx.fill();
      }
      if (blink > 0) {
        const seam = -18 + blink * 44;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-27, -22);
        ctx.lineTo(27, -22);
        ctx.lineTo(27, seam - 5);
        ctx.quadraticCurveTo(0, seam + 4, -27, seam - 5);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(source, cx - 27, 300, 54, 27, -27, -20, 54, 50);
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
