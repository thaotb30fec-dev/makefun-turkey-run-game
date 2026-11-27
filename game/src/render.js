// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Every picture is drawn in code — flat shapes, a few
// gradients and canvas text — so the game needs no image or audio file at all.
import { FARMER, FIELD, FONT, GOAL_DISTANCE, LIVES, PALETTE, TURKEY } from './config.js';
import {
  KIND_BALE,
  KIND_BUSH,
  KIND_CLOUD,
  KIND_CORN,
  KIND_FEATHER,
  KIND_FENCE,
  KIND_FLOWER,
  KIND_OVEN,
  KIND_PIE,
  KIND_PUDDLE,
  KIND_SCARECROW,
  KIND_TREE,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const levelLabel = cachedLabel('LEVEL ');
  const distanceLabel = cachedLabel('');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const timeLabel = cachedLabel('TIME ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  // ---- scenery ----

  function drawSky(state) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.55, PALETTE.skyMid);
    gradient.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Sun with a soft glow, low over the farm.
    const sunX = 1050;
    const sunY = 120;
    const glow = context.createRadialGradient(sunX, sunY, 10, sunX, sunY, 130);
    glow.addColorStop(0, PALETTE.sunGlow);
    glow.addColorStop(1, 'rgba(255, 214, 130, 0)');
    context.fillStyle = glow;
    context.fillRect(sunX - 130, sunY - 130, 260, 260);
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(sunX, sunY, 42, 0, Math.PI * 2);
    context.fill();
    // Distant hills.
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    const hillOffset = (state.scrollX * 0.2) % 640;
    for (let x = -640; x <= FIELD.width + 640; x += 80) {
      const peak = 60 + 34 * Math.sin((x + hillOffset) * 0.011) + 18 * Math.sin((x + hillOffset) * 0.029);
      context.lineTo(x, FIELD.groundY - 40 - peak);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
    // The barn, drifting by every 2400 px of background scroll.
    const barnCycle = 2400;
    let barnX = 900 - ((state.scrollX * 0.35) % barnCycle);
    if (barnX < -260) barnX += barnCycle;
    drawBarn(barnX, FIELD.groundY - 8);
    // A windmill further along the same cycle.
    let millX = 300 - ((state.scrollX * 0.35 + 1300) % barnCycle);
    if (millX < -160) millX += barnCycle;
    drawWindmill(millX, FIELD.groundY - 8, state.elapsed);
  }

  function drawBarn(x, baseY) {
    context.fillStyle = PALETTE.barn;
    context.fillRect(x, baseY - 130, 180, 130);
    context.fillStyle = PALETTE.barnRoof;
    context.beginPath();
    context.moveTo(x - 12, baseY - 130);
    context.lineTo(x + 90, baseY - 196);
    context.lineTo(x + 192, baseY - 130);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.barnTrim;
    context.fillRect(x + 66, baseY - 96, 48, 96);
    context.fillStyle = PALETTE.barnRoof;
    context.beginPath();
    context.moveTo(x + 66, baseY - 96);
    context.lineTo(x + 114, baseY - 96);
    context.lineTo(x + 90, baseY - 60);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.barnTrim;
    context.fillRect(x + 18, baseY - 118, 34, 30);
    context.fillRect(x + 128, baseY - 118, 34, 30);
  }

  function drawWindmill(x, baseY, t) {
    context.fillStyle = PALETTE.fenceDark;
    context.fillRect(x - 6, baseY - 150, 12, 150);
    context.fillStyle = PALETTE.barnTrim;
    context.beginPath();
    context.moveTo(x - 22, baseY - 150);
    context.lineTo(x + 22, baseY - 150);
    context.lineTo(x, baseY - 190);
    context.closePath();
    context.fill();
    context.save();
    context.translate(x, baseY - 150);
    context.rotate(t * 0.7);
    context.fillStyle = PALETTE.fence;
    for (let i = 0; i < 4; i += 1) {
      context.rotate(Math.PI / 2);
      context.fillRect(-3, -58, 6, 58);
      context.fillRect(-16, -58, 32, 8);
    }
    context.restore();
  }

  function drawGround(state) {
    // Grass strip, then dirt, with dashes scrolling at full speed.
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, FIELD.groundY, FIELD.width, 26);
    context.fillStyle = PALETTE.grassDark;
    context.fillRect(0, FIELD.groundY + 26, FIELD.width, FIELD.height - FIELD.groundY - 26);
    context.fillStyle = PALETTE.dirt;
    context.fillRect(0, FIELD.groundY + 34, FIELD.width, 8);
    const offset = state.scrollX % 90;
    context.fillStyle = PALETTE.dirtDark;
    for (let x = -offset; x < FIELD.width; x += 90) {
      context.fillRect(x, FIELD.groundY + 6, 34, 4);
      context.fillRect(x + 46, FIELD.groundY + 40, 26, 4);
    }
    // Fence line along the back of the field.
    context.fillStyle = PALETTE.fence;
    const fenceOffset = state.scrollX % 120;
    for (let x = -fenceOffset; x < FIELD.width + 120; x += 120) {
      context.fillRect(x, FIELD.groundY - 44, 8, 44);
      context.fillRect(x - 56, FIELD.groundY - 38, 120, 6);
      context.fillRect(x - 56, FIELD.groundY - 22, 120, 6);
    }
  }

  function drawDecorItem(d, state) {
    if (d.kind === KIND_CLOUD) {
      context.fillStyle = 'rgba(255, 250, 235, 0.92)';
      context.beginPath();
      context.ellipse(d.x, d.y, 52, 20, 0, 0, Math.PI * 2);
      context.ellipse(d.x - 34, d.y + 6, 34, 15, 0, 0, Math.PI * 2);
      context.ellipse(d.x + 36, d.y + 6, 36, 16, 0, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (d.kind === KIND_TREE) {
      context.fillStyle = '#6e4520';
      context.fillRect(d.x - 6, d.y - 90, 12, 90);
      context.fillStyle = PALETTE.tree;
      context.beginPath();
      context.arc(d.x, d.y - 130, 46, 0, Math.PI * 2);
      context.arc(d.x - 34, d.y - 100, 30, 0, Math.PI * 2);
      context.arc(d.x + 34, d.y - 100, 30, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.treeDark;
      context.beginPath();
      context.arc(d.x - 14, d.y - 118, 26, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (d.kind === KIND_BUSH) {
      context.fillStyle = PALETTE.bush;
      context.beginPath();
      context.arc(d.x, d.y - 16, 26, 0, Math.PI * 2);
      context.arc(d.x - 20, d.y - 8, 18, 0, Math.PI * 2);
      context.arc(d.x + 20, d.y - 8, 18, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (d.kind === KIND_FLOWER) {
      const colors = ['#ff8fb0', '#ffd94d', '#ffffff'];
      context.strokeStyle = PALETTE.treeDark;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(d.x, d.y);
      context.lineTo(d.x, d.y - 26);
      context.stroke();
      context.fillStyle = colors[Math.floor(d.seed) % 3];
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        context.beginPath();
        context.arc(d.x + Math.cos(a) * 7, d.y - 30 + Math.sin(a) * 7, 5, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = PALETTE.corn;
      context.beginPath();
      context.arc(d.x, d.y - 30, 4, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (d.kind === KIND_SCARECROW) {
      context.strokeStyle = '#6e4520';
      context.lineWidth = 6;
      context.beginPath();
      context.moveTo(d.x, d.y);
      context.lineTo(d.x, d.y - 110);
      context.moveTo(d.x - 34, d.y - 84);
      context.lineTo(d.x + 34, d.y - 84);
      context.stroke();
      context.fillStyle = '#7a9cc6';
      context.fillRect(d.x - 30, d.y - 88, 60, 44);
      context.fillStyle = PALETTE.farmerHat;
      context.beginPath();
      context.arc(d.x, d.y - 108, 16, Math.PI, 0);
      context.fill();
      context.fillRect(d.x - 26, d.y - 110, 52, 5);
      context.fillStyle = '#e8a33c';
      context.fillRect(d.x - 14, d.y - 98, 28, 10);
      return;
    }
  }

  // ---- the turkey, the farmer, the hazards ----

  function drawTurkey(turkey, elapsed) {
    const cx = turkey.x + turkey.w / 2;
    const base = turkey.y + turkey.h;
    const ducking = turkey.h < TURKEY.height;
    const running = turkey.onGround && !ducking;
    const legSwing = running ? Math.sin(turkey.runPhase * 2) * 10 : 0;
    const squash = ducking ? 0.72 : 1;
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (turkey.invulnerable > 0 && Math.floor(turkey.invulnerable * 10) % 2 === 0) return;
    context.save();
    context.translate(cx, base);
    context.scale(1, squash);
    // Tail fan: five autumn feathers swaying as it runs. Each feather is an
    // ellipse pointing up, rotated from near-horizontal (rear) to near-vertical.
    for (let i = 0; i < 5; i += 1) {
      const angle = -1.15 + i * 0.25 + Math.sin(elapsed * 3 + i) * 0.06;
      context.save();
      context.rotate(angle);
      context.fillStyle = PALETTE.turkeyTail[i];
      context.beginPath();
      context.ellipse(0, -34, 11, 26, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    // Legs.
    context.strokeStyle = PALETTE.turkeyLeg;
    context.lineWidth = 5;
    context.lineCap = 'round';
    if (running) {
      context.beginPath();
      context.moveTo(-6, -14);
      context.lineTo(-6 + legSwing, 0);
      context.moveTo(6, -14);
      context.lineTo(6 - legSwing, 0);
      context.stroke();
    } else if (!turkey.onGround) {
      context.beginPath();
      context.moveTo(-6, -14);
      context.lineTo(-12, -2);
      context.moveTo(6, -14);
      context.lineTo(12, -4);
      context.stroke();
    } else {
      context.beginPath();
      context.moveTo(-6, -14);
      context.lineTo(-6, 0);
      context.moveTo(6, -14);
      context.lineTo(6, 0);
      context.stroke();
    }
    // Body and belly.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(0, -26, 32, 24, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyBelly;
    context.beginPath();
    context.ellipse(8, -20, 18, 13, 0, 0, Math.PI * 2);
    context.fill();
    // Wing, flapping when airborne.
    const flap = turkey.onGround ? Math.sin(turkey.runPhase * 2) * 0.12 : -0.55;
    context.save();
    context.translate(-4, -30);
    context.rotate(flap);
    context.fillStyle = '#6e3f22';
    context.beginPath();
    context.ellipse(-6, 0, 18, 10, -0.4, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Head, beak, wattle, eye.
    context.fillStyle = PALETTE.turkeyHead;
    context.beginPath();
    context.arc(24, -52, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyBeak;
    context.beginPath();
    context.moveTo(34, -54);
    context.lineTo(48, -49);
    context.lineTo(34, -45);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.turkeyWattle;
    context.beginPath();
    context.ellipse(30, -40, 5, 8, 0.3, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#222';
    context.beginPath();
    context.arc(27, -55, 2.6, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawFarmer(farmer, state) {
    const gap = farmer.gap;
    const x = TURKEY.x - gap * FARMER.pxPerMeter;
    if (x < -160) return;
    const base = FIELD.groundY;
    const phase = state.elapsed * 9;
    const legSwing = Math.sin(phase) * 12;
    const armSwing = Math.sin(phase) * 8;
    const winding = farmer.windup >= 0;
    // Shadow.
    context.fillStyle = 'rgba(0, 0, 0, 0.25)';
    context.beginPath();
    context.ellipse(x + 30, base + 4, 44, 7, 0, 0, Math.PI * 2);
    context.fill();
    // Legs (blue overalls) and boots.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 9;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x + 22, base - 46);
    context.lineTo(x + 22 + legSwing, base);
    context.moveTo(x + 38, base - 46);
    context.lineTo(x + 38 - legSwing, base);
    context.stroke();
    context.fillStyle = PALETTE.farmerBoot;
    context.fillRect(x + 14 + legSwing, base - 8, 16, 8);
    context.fillRect(x + 30 - legSwing, base - 8, 16, 8);
    // Torso: red shirt, overalls bib.
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(x + 14, base - 92, 32, 48);
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(x + 18, base - 92, 24, 30);
    // Head, beard, straw hat.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(x + 30, base - 106, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerBeard;
    context.beginPath();
    context.arc(x + 32, base - 96, 11, 0, Math.PI);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.arc(x + 30, base - 116, 15, Math.PI, 0);
    context.fill();
    context.fillRect(x + 8, base - 118, 44, 5);
    context.fillStyle = '#222';
    context.beginPath();
    context.arc(x + 36, base - 108, 2.4, 0, Math.PI * 2);
    context.fill();
    // Arm with the pitchfork; raised high while winding up a knife throw.
    context.save();
    context.translate(x + 44, base - 84);
    context.rotate(winding ? -1.9 : -0.5 + armSwing * 0.02);
    context.strokeStyle = '#6e4520';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(52, -6);
    context.stroke();
    context.strokeStyle = PALETTE.knife;
    context.lineWidth = 3;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.moveTo(52, -6 + i * 6);
      context.lineTo(66, -10 + i * 6);
      context.stroke();
    }
    context.restore();
    // Angry brows.
    context.strokeStyle = '#3a2a1a';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x + 30, base - 114);
    context.lineTo(x + 40, base - 111);
    context.stroke();
  }

  function drawOven(o, elapsed) {
    const flicker = 0.7 + 0.3 * Math.sin(elapsed * 11 + o.x * 0.05);
    // Fire glow behind the door.
    const glow = context.createRadialGradient(o.x + o.w / 2, o.y + o.h - 26, 4, o.x + o.w / 2, o.y + o.h - 26, 64);
    glow.addColorStop(0, `rgba(255, 157, 46, ${0.5 * flicker})`);
    glow.addColorStop(1, 'rgba(255, 157, 46, 0)');
    context.fillStyle = glow;
    context.fillRect(o.x - 40, o.y - 40, o.w + 80, o.h + 80);
    // Iron body and legs.
    context.fillStyle = PALETTE.oven;
    roundRect(o.x, o.y, o.w, o.h, 8);
    context.fill();
    context.fillStyle = '#1d1d22';
    context.fillRect(o.x + 6, o.y + o.h - 10, 12, 12);
    context.fillRect(o.x + o.w - 18, o.y + o.h - 10, 12, 12);
    // Chimney.
    context.fillStyle = PALETTE.oven;
    context.fillRect(o.x + o.w * 0.62, o.y - 26, 18, 28);
    // Door with flames.
    context.fillStyle = PALETTE.ovenDoor;
    roundRect(o.x + 16, o.y + o.h - 58, o.w - 32, 44, 6);
    context.fill();
    for (let i = 0; i < 3; i += 1) {
      const fx = o.x + 26 + i * 18;
      const fh = (20 + 10 * Math.sin(elapsed * 9 + i * 2.1)) * flicker;
      context.fillStyle = PALETTE.fire[i % PALETTE.fire.length];
      context.beginPath();
      context.moveTo(fx, o.y + o.h - 16);
      context.lineTo(fx + 8, o.y + o.h - 16 - fh);
      context.lineTo(fx + 16, o.y + o.h - 16);
      context.closePath();
      context.fill();
    }
    // A little "HOT" warning.
    text('HOT!', o.x + o.w / 2, o.y - 34, 15, PALETTE.danger, 'center');
  }

  function drawKnife(k) {
    context.save();
    context.translate(k.x + k.w / 2, k.y + k.h / 2);
    context.rotate(k.angle);
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(-k.w / 2, -4, 16, 8);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(-k.w / 2 + 16, -7);
    context.lineTo(k.w / 2, 0);
    context.lineTo(-k.w / 2 + 16, 7);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeEdge;
    context.beginPath();
    context.moveTo(-k.w / 2 + 16, -7);
    context.lineTo(k.w / 2, 0);
    context.lineTo(-k.w / 2 + 16, 0);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawPickup(p, state) {
    const bobY = p.y + Math.sin(p.bob) * 4;
    if (p.kind === KIND_CORN) {
      context.fillStyle = PALETTE.cornHusk;
      context.beginPath();
      context.moveTo(p.x + 4, bobY + p.h);
      context.lineTo(p.x - 4, bobY + p.h + 8);
      context.lineTo(p.x + 12, bobY + p.h + 2);
      context.closePath();
      context.moveTo(p.x + p.w - 4, bobY + p.h);
      context.lineTo(p.x + p.w + 4, bobY + p.h + 8);
      context.lineTo(p.x + p.w - 12, bobY + p.h + 2);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.corn;
      context.beginPath();
      context.ellipse(p.x + p.w / 2, bobY + p.h / 2, 9, 13, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#d8a92e';
      for (let r = -1; r <= 1; r += 1) {
        context.fillRect(p.x + p.w / 2 - 1, bobY + 6 + r * 7, 2, 3);
      }
      return;
    }
    if (p.kind === KIND_FEATHER) {
      context.save();
      context.shadowColor = PALETTE.feather;
      context.shadowBlur = 16;
      context.fillStyle = PALETTE.feather;
      context.beginPath();
      context.ellipse(p.x + p.w / 2, bobY + p.h / 2, 8, 14, 0.5, 0, Math.PI * 2);
      context.fill();
      context.restore();
      context.strokeStyle = '#b8860b';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(p.x + p.w / 2, bobY + 2);
      context.lineTo(p.x + p.w / 2 + 6, bobY + p.h - 2);
      context.stroke();
      return;
    }
    // Pumpkin pie: a slice that restores a life.
    context.fillStyle = PALETTE.pieCrust;
    context.beginPath();
    context.arc(p.x + p.w / 2, bobY + p.h / 2 + 4, 15, 0, Math.PI);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.pie;
    context.beginPath();
    context.arc(p.x + p.w / 2, bobY + p.h / 2 + 4, 11, 0, Math.PI);
    context.closePath();
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.7)';
    context.lineWidth = 2;
    const steam = Math.sin(state.elapsed * 5 + p.x * 0.1) * 3;
    context.beginPath();
    context.moveTo(p.x + p.w / 2 - 4, bobY - 4);
    context.quadraticCurveTo(p.x + p.w / 2 - 4 + steam, bobY - 12, p.x + p.w / 2 - 4, bobY - 18);
    context.stroke();
  }

  function drawGate(state) {
    if (!state.gateSpawned) return;
    const x = state.gateX;
    if (x < -200 || x > FIELD.width + 200) return;
    // Dense forest beyond the gate.
    context.fillStyle = '#2e5e22';
    context.fillRect(x + 130, 0, FIELD.width - x - 130 + 200, FIELD.groundY);
    context.fillStyle = PALETTE.tree;
    for (let i = 0; i < 6; i += 1) {
      const tx = x + 170 + i * 90;
      context.beginPath();
      context.arc(tx, FIELD.groundY - 120, 60, 0, Math.PI * 2);
      context.fill();
    }
    // Wooden arch with a sign.
    context.fillStyle = '#6e4520';
    context.fillRect(x - 8, FIELD.groundY - 210, 16, 210);
    context.fillRect(x + 122, FIELD.groundY - 210, 16, 210);
    context.fillRect(x - 8, FIELD.groundY - 210, 146, 16);
    context.fillStyle = '#e8d28a';
    roundRect(x + 8, FIELD.groundY - 196, 114, 34, 6);
    context.fill();
    text('FOREST', x + 65, FIELD.groundY - 172, 18, '#4a2f1d', 'center');
    text('SAFETY →', x + 65, FIELD.groundY - 152, 12, '#4a2f1d', 'center');
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      context.globalAlpha = alpha * (p.kind === 'smoke' ? 0.8 : 1);
      context.fillStyle = p.color;
      if (p.kind === 'leaf' || p.kind === 'feather') {
        context.save();
        context.translate(p.x, p.y);
        context.rotate(p.life * 4);
        context.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        context.restore();
      } else if (p.kind === 'smoke') {
        context.beginPath();
        context.arc(p.x, p.y, p.size * (1.6 - alpha * 0.6), 0, Math.PI * 2);
        context.fill();
      } else {
        context.beginPath();
        context.arc(p.x, p.y, p.size * alpha + 1, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.globalAlpha = 1;
  }

  // ---- HUD and screens ----

  function drawHeart(x, y, size, filled) {
    context.fillStyle = filled ? '#ff5a3c' : 'rgba(255, 255, 255, 0.25)';
    context.beginPath();
    context.moveTo(x, y + size * 0.3);
    context.bezierCurveTo(x, y, x - size * 0.5, y - size * 0.3, x - size * 0.5, y + size * 0.1);
    context.bezierCurveTo(x - size * 0.5, y + size * 0.55, x, y + size * 0.8, x, y + size);
    context.bezierCurveTo(x, y + size * 0.8, x + size * 0.5, y + size * 0.55, x + size * 0.5, y + size * 0.1);
    context.bezierCurveTo(x + size * 0.5, y - size * 0.3, x, y, x, y + size * 0.3);
    context.fill();
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    // Score and level.
    text(scoreLabel(state.score), 24, 18, 30, PALETTE.text, 'left', 'top');
    text(levelLabel(state.level), FIELD.width / 2, 18, 26, PALETTE.text, 'center', 'top');
    // Distance progress bar to the forest gate.
    const barX = 24;
    const barY = 58;
    const barW = 300;
    const barH = 14;
    context.fillStyle = 'rgba(0, 0, 0, 0.35)';
    roundRect(barX - 4, barY - 4, barW + 8, barH + 8, 7);
    context.fill();
    context.fillStyle = PALETTE.gold;
    const progress = Math.min(1, state.distance / GOAL_DISTANCE);
    roundRect(barX, barY, Math.max(6, barW * progress), barH, 6);
    context.fill();
    context.fillStyle = PALETTE.text;
    context.beginPath();
    context.arc(barX + barW * progress, barY + barH / 2, 9, 0, Math.PI * 2);
    context.fill();
    text(distanceLabel(`${Math.min(Math.floor(state.distance), GOAL_DISTANCE)}m / ${GOAL_DISTANCE}m`), barX, barY + 22, 18, PALETTE.text, 'left', 'top');
    // Lives as hearts, top right.
    const firstHeart = FIELD.width - 24 - LIVES * 34;
    for (let i = 0; i < LIVES; i += 1) {
      drawHeart(firstHeart + i * 34 + 8, 22, 20, i < state.lives);
    }
    // Farmer warning when he is close behind.
    if (state.farmer.gap < FARMER.warnGap) {
      const pulse = 0.6 + 0.4 * Math.sin(state.elapsed * 8);
      text("THE FARMER IS RIGHT BEHIND YOU!", FIELD.width / 2, 92, 22, `rgba(255, 90, 60, ${pulse})`, 'center', 'top');
    }
    // Controls hint, bottom right.
    text('SPACE jump · ↓ duck · → sprint · P pause · M mute', FIELD.width - 20, FIELD.height - 30, 15, 'rgba(255, 246, 224, 0.6)', 'right', 'top');
  }

  function drawPanel(title, lines, prompt, titleColor) {
    const lineH = 34;
    const height = 120 + lines.length * lineH + 70;
    const width = 680;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    roundRect(x, y, width, height, 16);
    context.stroke();
    text(title, FIELD.width / 2, y + 74, 52, titleColor || PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 128 + i * lineH, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 24, PALETTE.gold, 'center');
  }

  function drawField(state) {
    drawSky(state);
    drawGround(state);
    for (const d of state.decor) {
      if (!d.active) continue;
      if (d.parallax < 0.5) drawDecorItem(d, state);
    }
    for (const d of state.decor) {
      if (!d.active) continue;
      if (d.parallax >= 0.5) drawDecorItem(d, state);
    }
    drawGate(state);
    for (const o of state.obstacles) {
      if (!o.active) continue;
      if (o.kind === KIND_FENCE) {
        context.fillStyle = PALETTE.fence;
        context.fillRect(o.x, o.y + 6, o.w, 8);
        context.fillRect(o.x, o.y + 34, o.w, 8);
        context.fillRect(o.x + 4, o.y, 8, o.h);
        context.fillRect(o.x + o.w - 12, o.y, 8, o.h);
        context.fillStyle = PALETTE.fenceDark;
        context.fillRect(o.x, o.y + 6, o.w, 3);
      } else if (o.kind === KIND_BALE) {
        context.fillStyle = '#d8a83e';
        roundRect(o.x, o.y, o.w, o.h, 12);
        context.fill();
        context.strokeStyle = '#a87f24';
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(o.x + 6, o.y + o.h * 0.35);
        context.lineTo(o.x + o.w - 6, o.y + o.h * 0.35);
        context.moveTo(o.x + 6, o.y + o.h * 0.65);
        context.lineTo(o.x + o.w - 6, o.y + o.h * 0.65);
        context.stroke();
      } else if (o.kind === KIND_PUDDLE) {
        context.fillStyle = '#5aa8d8';
        context.beginPath();
        context.ellipse(o.x + o.w / 2, o.y + o.h / 2, o.w / 2, o.h / 2 + 3, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#a8d8f0';
        context.beginPath();
        context.ellipse(o.x + o.w / 2 - 14, o.y + o.h / 2 - 1, o.w / 4, 3, 0, 0, Math.PI * 2);
        context.fill();
      } else if (o.kind === KIND_OVEN) {
        drawOven(o, state.elapsed);
      }
    }
    for (const p of state.pickups) {
      if (!p.active) continue;
      drawPickup(p, state);
    }
    drawFarmer(state.farmer, state);
    drawTurkey(state.turkey, state.elapsed);
    for (const k of state.knives) {
      if (!k.active) continue;
      drawKnife(k);
    }
    drawParticles(state);
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, over) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      // Title text floats over the living farm scene, leaving the turkey and
      // the farmer visible below it for the cover screenshot.
      context.fillStyle = 'rgba(30, 18, 10, 0.55)';
      roundRect(190, 56, FIELD.width - 380, 320, 18);
      context.fill();
      context.save();
      context.shadowColor = 'rgba(0, 0, 0, 0.55)';
      context.shadowBlur = 12;
      text('TURKEY RUN', FIELD.width / 2, 150, 84, PALETTE.gold, 'center');
      context.restore();
      text('THE GREAT ESCAPE', FIELD.width / 2, 196, 30, PALETTE.text, 'center');
      text('The farmer wants Thanksgiving dinner. Run 1000m to the forest!', FIELD.width / 2, 244, 22, PALETTE.muted, 'center');
      text('SPACE / ↑ jump · ↓ duck under high knives · → hold to sprint', FIELD.width / 2, 278, 20, PALETTE.muted, 'center');
      text(bestLabel(best), FIELD.width / 2, 306, 20, PALETTE.text, 'center');
      text('Press SPACE or click to run', FIELD.width / 2, 360, 26, PALETTE.gold, 'center');
      return;
    }
    drawHud(state);
    // Red edge pulse while the farmer is right behind you.
    if (state.farmer.gap < FARMER.warnGap && screen === SCREEN_PLAY) {
      const pulse = 0.25 + 0.2 * Math.sin(state.elapsed * 8);
      context.fillStyle = `rgba(255, 60, 40, ${pulse})`;
      context.fillRect(0, 0, 14, FIELD.height);
      context.fillRect(FIELD.width - 14, 0, 14, FIELD.height);
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The farmer waits. The oven stays hot.'], 'Press P to keep running', PALETTE.text);
    } else if (screen === SCREEN_OVER) {
      if (over === 'escaped') {
        drawPanel(
          'ESCAPED!',
          [
            'You made it to the forest — no dinner for you!',
            finalLabel(state.score),
            bestLabel(best),
            timeLabel(`${Math.floor(state.elapsed)}s`),
          ],
          'Press SPACE to run again',
          PALETTE.gold,
        );
      } else {
        drawPanel(
          'CAUGHT!',
          [
            'The farmer got you. Thanksgiving dinner is served.',
            finalLabel(state.score),
            bestLabel(best),
          ],
          'Press SPACE to try again',
          PALETTE.danger,
        );
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
