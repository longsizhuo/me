// Fine trails continue the sweep of the flight feathers into the night sky.
// Render once per size. The scroll handler moves the whole field as one layer.
export function drawSky(canvas) {
  const ctx = canvas.getContext("2d");
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!ctx || !width || !height) return;
  const dpr = Math.min(2, devicePixelRatio, 2400 / width);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.scale(dpr, dpr);

  let seed = 763;
  const random = () => {
    seed = Math.imul(1664525, seed) + 1013904223;
    return (seed >>> 0) / 4294967296;
  };
  const center = width / 2;
  const half = Math.min(height * 1.45, center);
  for (let i = 0; i < Math.min(600, width * height / 1470); i++) {
    const x = random() * width, y = random() * height;
    const radius = .25 + random() ** 5 * 1.1;
    ctx.fillStyle = i % 4 ? "#9ebaff" : "#d8c1ff";
    ctx.globalAlpha = (.2 + random() * .8) * Math.sin(Math.PI * y / height);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fill();
    if (radius > 1.26) {
      ctx.fillRect(x - radius * 3, y - .35, radius * 6, .7);
      ctx.fillRect(x - .35, y - radius * 3, .7, radius * 6);
    }
  }

  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(center, height * .5);
    ctx.scale(side, 1);
    const gradient = ctx.createLinearGradient(0, 0, half, 0);
    const hue = side === -1 ? "#a889ff" : "#769aff";
    gradient.addColorStop(.1, hue + "00");
    gradient.addColorStop(.46, hue + "bb");
    gradient.addColorStop(.78, hue);
    gradient.addColorStop(1, hue + "00");
    ctx.strokeStyle = gradient;
    for (let i = 0; i < 29; i++) {
      const t = i / 28;
      ctx.lineWidth = i % 9 === 0 ? 1 : .55;
      ctx.globalAlpha = i % 9 === 0 ? .36 : .2;
      ctx.beginPath();
      ctx.moveTo(0, (.24 - .16 * t) * height);
      ctx.bezierCurveTo(
        half * .37, (.35 + .16 * t) * height,
        half * .74, (-.35 - side * .04 + .56 * t) * height,
        half * 1.08, (-.06 - .14 * t) * height
      );
      ctx.stroke();
    }
    ctx.restore();
  }
}
