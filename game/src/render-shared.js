// render-shared.js — shared drawing primitives for DEAD ORBIT:
// the bone-paper palette, rounded rectangles, labels, vertical
// gradients, soft drop shadows, the shield badge, and the textured
// mission-chart background (nebula wash, dot grid, orbit arcs,
// small stars) that every screen is painted on. Presentation only;
// no game state lives here.

export const PALETTE = {
  bone: '#F2EAD8', paper: '#FBF6E9', navy: '#14213D', orange: '#FF6B35',
  teal: '#0E7C86', red: '#D64541', mustard: '#E9B44C', gray: '#8A8D93',
  deepRed: '#8E1F1F', violet: '#7C5CBF', brown: '#6B5B4A',
};

export const FONT = 'Arial, Helvetica, sans-serif';

export function roundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function drawLabel(ctx, str, x, y, size, color = PALETTE.navy,
  align = 'center', weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function fitFontSize(ctx, str, maxWidth, startSize) {
  let size = startSize;
  ctx.font = `bold ${size}px ${FONT}`;
  while (ctx.measureText(str).width > maxWidth && size > 12) {
    size -= 1;
    ctx.font = `bold ${size}px ${FONT}`;
  }
  return size;
}

// Vertical two-stop gradient centred on (cx, cy); used to give hulls,
// cards and pills a lit top edge and a shaded belly instead of the
// flat wireframe fills of v1.
export function verticalGradient(ctx, cy, halfHeight, topColor, bottomColor) {
  const gradient = ctx.createLinearGradient(0, cy - halfHeight, 0, cy + halfHeight);
  gradient.addColorStop(0, topColor);
  gradient.addColorStop(1, bottomColor);
  return gradient;
}

export function withDropShadow(ctx, blur, offsetY, draw) {
  ctx.save();
  ctx.shadowColor = 'rgba(20,33,61,0.30)';
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = offsetY;
  draw();
  ctx.restore();
}

// Soft elliptical ground shadow under a sprite.
export function drawGroundShadow(ctx, x, y, radiusX, radiusY) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,33,61,0.16)';
  ctx.beginPath();
  ctx.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// White highlight blob that sells a glossy, lit surface.
export function drawGlossHighlight(ctx, x, y, radiusX, radiusY, alpha = 0.35) {
  ctx.save();
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, radiusX, radiusY, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawShieldBadge(ctx, x, y, value) {
  ctx.save();
  ctx.translate(x, y);
  const shieldPath = () => {
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(16, -11);
    ctx.lineTo(16, 4);
    ctx.quadraticCurveTo(16, 16, 0, 21);
    ctx.quadraticCurveTo(-16, 16, -16, 4);
    ctx.lineTo(-16, -11);
    ctx.closePath();
  };
  withDropShadow(ctx, 6, 3, () => {
    shieldPath();
    ctx.fillStyle = verticalGradient(ctx, 0, 20, '#19A7B5', '#0A5A63');
    ctx.fill();
  });
  shieldPath();
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  drawGlossHighlight(ctx, -6, -8, 6, 4, 0.45);
  if (value !== '' && value !== undefined) {
    drawLabel(ctx, String(value), 0, 1, 19, '#FFFFFF');
  }
  ctx.restore();
}

// --- Mission-chart background -------------------------------------------
// Bone paper stays light (the anti-lantern identity), but v2 layers a
// soft nebula wash, orbit arcs, a dot grid and tiny stars over it so
// the arena reads as a printed star chart with depth, not a blank
// wireframe. Everything here is faint enough to never fight the HUD.

function drawNebulaWash(ctx) {
  const washes = [
    [430, 120, 330, 'rgba(14,124,134,0.13)'],
    [820, 300, 360, 'rgba(255,107,53,0.10)'],
    [640, 40, 300, 'rgba(233,180,76,0.13)'],
    [250, 420, 280, 'rgba(124,92,191,0.08)'],
  ];
  for (const [x, y, r, color] of washes) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'rgba(242,234,216,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

function drawOrbitArcs(ctx) {
  ctx.save();
  ctx.strokeStyle = 'rgba(20,33,61,0.13)';
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 9]);
  // concentric arcs sweeping in from the core side (right)
  for (const r of [210, 320, 440, 570]) {
    ctx.beginPath();
    ctx.arc(1010, 166, r, Math.PI * 0.62, Math.PI * 1.42);
    ctx.stroke();
  }
  // and a smaller family around the player's launch side (left)
  for (const r of [150, 240]) {
    ctx.beginPath();
    ctx.arc(150, 166, r, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function drawChartStars(ctx) {
  // deterministic pseudo-random star field, kept sparse and small
  let seed = 20261212;
  const next = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 90; i++) {
    const x = 160 + next() * 830;
    const y = 8 + next() * 282;
    const r = 1 + next() * 1.8;
    ctx.fillStyle = `rgba(20,33,61,${0.16 + next() * 0.22})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // a few four-point sparkles
  const sparkles = [[356, 44], [588, 92], [742, 36], [486, 214], [918, 196]];
  ctx.strokeStyle = 'rgba(20,33,61,0.35)';
  ctx.lineWidth = 2;
  for (const [x, y] of sparkles) {
    ctx.beginPath();
    ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y);
    ctx.moveTo(x, y - 7); ctx.lineTo(x, y + 7);
    ctx.stroke();
  }
}

export function drawPaperBackground(ctx) {
  const base = ctx.createLinearGradient(0, 0, 0, 480);
  base.addColorStop(0, '#F7EFDB');
  base.addColorStop(0.55, PALETTE.bone);
  base.addColorStop(1, '#EADFC4');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 1280, 480);
  drawNebulaWash(ctx);
  // dot grid
  ctx.fillStyle = 'rgba(20,33,61,0.09)';
  for (let x = 18; x < 1280; x += 36) {
    for (let y = 18; y < 480; y += 36) {
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawOrbitArcs(ctx);
  drawChartStars(ctx);
  // rail panels: slightly deeper tint + inner shadow edge
  for (const [x, w] of [[0, 150], [1000, 280]]) {
    ctx.fillStyle = 'rgba(20,33,61,0.045)';
    ctx.fillRect(x, 0, w, 480);
  }
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(150, 0); ctx.lineTo(150, 480);
  ctx.moveTo(1000, 0); ctx.lineTo(1000, 480);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(153, 0); ctx.lineTo(153, 480);
  ctx.moveTo(1003, 0); ctx.lineTo(1003, 480);
  ctx.stroke();
}
