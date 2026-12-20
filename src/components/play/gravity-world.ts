import Matter from "matter-js";
import { collect } from "./pieces";

const { Body, Bodies, Constraint, Composite, Engine, Sleeping } = Matter;
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const dt = 1000 / 60;
export function startGravity(stage: HTMLElement, calm: boolean) {
  const width = stage.clientWidth,
    height = stage.clientHeight;
  const engine = Engine.create({ enableSleeping: true });
  engine.gravity.y = 1.18;
  const wall = { isStatic: true, friction: 0.58, restitution: 0.42 };
  Composite.add(engine.world, [
    Bodies.rectangle(width / 2, height + 35, width + 160, 72, wall),
    Bodies.rectangle(width / 2, -35, width + 160, 72, wall),
    Bodies.rectangle(-35, height / 2, 72, height + 160, wall),
    Bodies.rectangle(width + 35, height / 2, 72, height + 160, wall),
  ]);
  const pieces = collect(stage, width, height).map((item, i) => {
    const { view, width: w, height: h } = item;
    // Stagger initial positions to keep labels on the same line from overlapping.
    const x = clamp(item.x + ((i % 3) - 1) * 6, w / 2 + 5, width - w / 2 - 5);
    const y = clamp(item.y + (i % 2) * 7, h / 2 + 5, height - h / 2 - 5);
    const body = Bodies.rectangle(x, y, w, h, {
      friction: 0.5,
      frictionAir: 0.012,
      restitution: 0.52,
      sleepThreshold: 32,
      chamfer: { radius: Math.min(8, h * 0.18, w * 0.18) },
      density: 0.00065,
    });
    Body.setVelocity(body, { x: (Math.random() - 0.5) * 4, y: -Math.random() * 4 });
    Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.085);
    Composite.add(engine.world, body);
    view.style.transform = "translate3d(" + (x - w / 2) + "px," + (y - h / 2) + "px,0)";
    return { ...item, body };
  });
  const bounds = stage.getBoundingClientRect();
  let raf = 0,
    last = 0,
    acc = 0,
    closed = false;
  let grip:
    | {
        joint: Matter.Constraint;
        body: Matter.Body;
        pointer: number;
        x: number;
        y: number;
        vx: number;
        vy: number;
        t: number;
        distance: number;
      }
    | undefined;
  function draw() {
    for (const { view, body, width: w, height: h } of pieces) {
      const { x, y } = body.position;
      view.style.transform =
        "translate3d(" +
        (x - w / 2).toFixed(2) +
        "px," +
        (y - h / 2).toFixed(2) +
        "px,0) rotate(" +
        body.angle.toFixed(4) +
        "rad)";
    }
  }
  function wake() {
    if (!raf && !document.hidden && !closed) {
      raf = requestAnimationFrame(tick);
    }
  }
  function tick(now: number) {
    raf = 0;
    if (closed || document.hidden) {
      return;
    }
    acc += last ? clamp(now - last, 0, dt * 3) : dt;
    last = now;
    if (acc >= dt) {
      while (acc >= dt) {
        Engine.update(engine, dt);
        acc -= dt;
      }
      for (const { body, width: w, height: h } of pieces) {
        const { x, y } = body.position;
        // Recover after a very fast drag or a pile-up at a corner.
        if (x < 0 || x > width || y < 0 || y > height) {
          Body.setPosition(body, {
            x: clamp(x, w / 2 + 2, width - w / 2 - 2),
            y: clamp(y, h / 2 + 2, height - h / 2 - 2),
          });
          Body.setVelocity(body, { x: 0, y: 0 });
        }
      }
      draw();
    }
    if (grip || pieces.some((item) => !item.body.isSleeping)) {
      wake();
    } else {
      last = acc = 0;
    }
  }
  function pulse(x = width / 2, y = height * 0.83) {
    if (closed) {
      return;
    }
    for (const { body } of pieces) {
      const dx = body.position.x - x,
        dy = body.position.y - y;
      const strength = clamp(1 - Math.hypot(dx, dy) / Math.max(width, height), 0.25, 1);
      Sleeping.set(body, false);
      Body.setVelocity(body, {
        x: clamp(dx * 0.04, -9, 9) + (Math.random() - 0.5) * 8,
        y: -Math.min(27, Math.sqrt(height) * (0.54 + 0.52 * strength)) * (0.65 + 0.35 * Math.random()),
      });
      Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.32);
    }
    if (!calm) {
      const circle = document.createElement("div");
      circle.className = "fall-wave";
      circle.style.left = x + "px";
      circle.style.top = y + "px";
      stage.append(circle);
      circle.animate(
        [
          { opacity: 0.95, transform: "scale(.1)" },
          { opacity: 0, transform: "scale(9)" },
        ],
        { duration: 530, easing: "ease-out" },
      ).onfinish = () => circle.remove();
    }
    wake();
  }
  function down(e: PointerEvent) {
    if (grip || !e.isPrimary || e.button !== 0) {
      return;
    }
    const rect = bounds;
    const x = e.clientX - rect.left,
      y = e.clientY - rect.top;
    const hit = pieces.find((it) => it.view.contains(e.target as Node));
    if (!hit) {
      pulse(x, y);
      return;
    }
    const { body } = hit;
    stage.setPointerCapture(e.pointerId);
    const joint = Constraint.create({
      pointA: { x, y },
      bodyB: body,
      pointB: { x: x - body.position.x, y: y - body.position.y },
      stiffness: 0.29,
      damping: 0.16,
      length: 0,
    });
    Sleeping.set(body, false);
    grip = { joint, body, x, y, vx: 0, vy: 0, distance: 0, t: e.timeStamp, pointer: e.pointerId };
    Composite.add(engine.world, joint);
    stage.dataset.held = "true";
    wake();
  }
  function move(e: PointerEvent) {
    if (!grip || grip.pointer !== e.pointerId) {
      return;
    }
    const rect = bounds;
    const x = clamp(e.clientX - rect.left, 2, width - 2),
      y = clamp(e.clientY - rect.top, 2, height - 2);
    const step = clamp(e.timeStamp - grip.t, 8, 65);
    grip.vx = clamp(((x - grip.x) * dt) / step, -22, 22);
    grip.vy = clamp(((y - grip.y) * dt) / step, -22, 22);
    grip.distance += Math.hypot(x - grip.x, y - grip.y);
    grip.x = x;
    grip.y = y;
    grip.t = e.timeStamp;
    grip.joint.pointA.x = x;
    grip.joint.pointA.y = y;
    Sleeping.set(grip.body, false);
  }
  function up(e?: PointerEvent) {
    if (!grip || (e && e.pointerId !== grip.pointer)) {
      return;
    }
    const { joint, body, vx, vy, t, distance } = grip;
    grip = undefined;
    Composite.remove(engine.world, joint);
    delete stage.dataset.held;
    if (e?.type === "pointerup" && e.timeStamp - t < 130 && distance > 28) {
      Body.setVelocity(body, { x: vx, y: vy });
    }
    wake();
  }
  function visibility() {
    if (document.hidden) {
      up();
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    } else {
      wake();
    }
  }
  stage.addEventListener("pointerdown", down);
  stage.addEventListener("pointermove", move);
  stage.addEventListener("pointerup", up);
  stage.addEventListener("pointercancel", up);
  stage.addEventListener("lostpointercapture", up);
  document.addEventListener("visibilitychange", visibility);
  if (calm) {
    for (let i = 0; i < 120; i++) {
      Engine.update(engine, dt);
    }
    draw();
  } else {
    wake();
  }
  return {
    pulse,
    restore() {
      closed = true;
      cancelAnimationFrame(raf);
      if (!calm) {
        for (const { view, x, y, width: w, height: h } of pieces) {
          view.style.transition = "transform 470ms cubic-bezier(.23,.73,.32,1)";
          view.style.transform = "translate3d(" + (x - w / 2) + "px," + (y - h / 2) + "px,0)";
        }
      }
    },
    dispose() {
      closed = true;
      up();
      cancelAnimationFrame(raf);
      stage.removeEventListener("pointerdown", down);
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerup", up);
      stage.removeEventListener("pointercancel", up);
      stage.removeEventListener("lostpointercapture", up);
      document.removeEventListener("visibilitychange", visibility);
      Composite.clear(engine.world, false);
      Engine.clear(engine);
      stage.replaceChildren();
    },
  };
}
