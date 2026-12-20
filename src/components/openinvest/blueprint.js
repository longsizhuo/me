// Draw on the texture before projection: the grid, spar and joints then go
// through exactly the same skinning and perspective as the actual feathers.
export function blueprint(ctx) {
  ctx.save();
  ctx.scale(ctx.canvas.width / 2060, ctx.canvas.height / 763);
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "rgba(4,19,49,.73)";
  ctx.fillRect(0, 0, 2060, 763);
  ctx.beginPath();
  const dx = 2060 / 32,
    dy = 763 / 18;
  for (let y = 0; y <= 18; y++) {
    ctx.moveTo(0, y * dy);
    ctx.lineTo(2060, y * dy);
    for (let x = 0; x < 32; x++) {
      ctx.moveTo(x * dx, y * dy);
      ctx.lineTo((x + 1) * dx, (y + 1) * dy);
    }
  }
  for (let x = 0; x <= 32; x++) {
    ctx.moveTo(x * dx, 0);
    ctx.lineTo(x * dx, 763);
  }
  ctx.strokeStyle = "#83e5f790";
  ctx.lineWidth = 1.45;
  ctx.stroke();
  ctx.globalCompositeOperation = "source-over";
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(1030, 381.5);
    ctx.scale(s, 1);
    const points = [
      [0, 220],
      [0, 0],
      [157, -68],
      [392, -111],
      [666, -189],
      [967, -333],
    ];
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.strokeStyle = "#81ffeb";
    ctx.lineWidth = 5;
    ctx.stroke();
    for (const [x, y] of points) {
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, 2 * Math.PI);
      ctx.fillStyle = "#081a2e";
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, 2 * Math.PI);
      ctx.fillStyle = "#ffbb64";
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}
