// Shared rocket icon: an upright rocket with fins and a porthole, for HUD buttons,
// bars, the compass and the map. Points up; `color` fills the body.
export const ROCKET_SVG = `<svg class="icon-rocket" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5c3.4 2.6 5 6.4 5 10.6v5.4H7v-5.4c0-4.2 1.6-8 5-10.6z" fill="currentColor"/><path d="M7 13.2 3.6 17v3.4L7 18.6zM17 13.2l3.4 3.8v3.4L17 18.6z" fill="currentColor" opacity=".75"/><circle cx="12" cy="9.6" r="2.2" fill="#071b2b"/><path d="M9.6 18.6h4.8L13.2 23h-2.4z" fill="#f0a16f"/></svg>`;

export function drawRocketIcon(ctx, x, y, size, color = '#e8f4ec') {
  const k = size / 24;
  ctx.save(); ctx.translate(x - 12 * k, y - 12 * k); ctx.scale(k, k);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(12, 1.5); ctx.bezierCurveTo(15.4, 4.1, 17, 7.9, 17, 12.1); ctx.lineTo(17, 17.5); ctx.lineTo(7, 17.5); ctx.lineTo(7, 12.1); ctx.bezierCurveTo(7, 7.9, 8.6, 4.1, 12, 1.5); ctx.fill();
  ctx.globalAlpha = .75;
  ctx.beginPath(); ctx.moveTo(7, 13.2); ctx.lineTo(3.6, 17); ctx.lineTo(3.6, 20.4); ctx.lineTo(7, 18.6); ctx.fill();
  ctx.beginPath(); ctx.moveTo(17, 13.2); ctx.lineTo(20.4, 17); ctx.lineTo(20.4, 20.4); ctx.lineTo(17, 18.6); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#071b2b'; ctx.beginPath(); ctx.arc(12, 9.6, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f0a16f'; ctx.beginPath(); ctx.moveTo(9.6, 18.6); ctx.lineTo(14.4, 18.6); ctx.lineTo(13.2, 23); ctx.lineTo(10.8, 23); ctx.fill();
  ctx.restore();
}
