// The game's rules and state, with no drawing and no browser in it: the turkey,
// the chasing farmer, the obstacles and knives, the pickups, the scrolling farm
// and the particles. step() advances one fixed step and returns what happened as
// bit flags, so the caller can react (sounds, announcements) without the world
// knowing about screens or sound. Pools are allocated once, at boot.
import {
  FARMER,
  FIELD,
  GOAL_DISTANCE,
  LEVEL,
  LIVES,
  POINTS,
  POOL,
  PX_PER_METER,
  SPAWN,
  SPEED,
  TURKEY,
} from './config.js';

export const KIND_FENCE = 0;
export const KIND_BALE = 1;
export const KIND_PUDDLE = 2;
export const KIND_OVEN = 3;
export const KIND_CORN = 4;
export const KIND_FEATHER = 5;
export const KIND_PIE = 6;
export const KIND_TREE = 7;
export const KIND_BUSH = 8;
export const KIND_FLOWER = 9;
export const KIND_SCARECROW = 10;
export const KIND_CLOUD = 11;

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_FEATHER = 4;
export const EVENT_PIE = 8;
export const EVENT_CAUGHT = 16;
export const EVENT_ESCAPED = 32;
export const EVENT_OVER = 64;
export const EVENT_LEVELUP = 128;
export const EVENT_THROW = 256;
export const EVENT_LAND = 512;
export const EVENT_STUMBLE = 1024;

const OBSTACLE_DEFS = [
  { kind: KIND_FENCE, w: 46, h: 64, weight: 30 },
  { kind: KIND_BALE, w: 72, h: 88, weight: 22 },
  { kind: KIND_PUDDLE, w: 120, h: 12, weight: 18 },
  { kind: KIND_OVEN, w: 88, h: 96, weight: 14 },
];

function overlaps(a, b, inset) {
  return (
    a.x + inset < b.x + b.w - inset &&
    a.x + a.w - inset > b.x + inset &&
    a.y + inset < b.y + b.h - inset &&
    a.y + a.h - inset > b.y + inset
  );
}

export function createWorld(random) {
  const turkey = {
    x: TURKEY.x,
    y: FIELD.groundY - TURKEY.height,
    w: TURKEY.width,
    h: TURKEY.height,
    vy: 0,
    onGround: true,
    ducking: false,
    invulnerable: 0,
    runPhase: 0,
  };
  const farmer = { gap: FARMER.gapStart, throwTimer: 2.2, windup: -1 };
  const obstacles = [];
  const knives = [];
  const pickups = [];
  const decor = [];
  const particles = [];
  for (let i = 0; i < POOL.obstacles; i += 1) {
    obstacles.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, w: 0, h: 0, stumbled: false });
  }
  for (let i = 0; i < POOL.knives; i += 1) {
    knives.push({ active: false, x: 0, y: 0, w: 56, h: 14, vx: 0, height: 'high', angle: 0 });
  }
  for (let i = 0; i < POOL.pickups; i += 1) {
    pickups.push({ active: false, kind: KIND_CORN, x: 0, y: 0, w: 26, h: 26, bob: 0 });
  }
  for (let i = 0; i < POOL.decor; i += 1) {
    decor.push({ active: false, kind: KIND_TREE, x: 0, y: 0, parallax: 0.6, seed: 0 });
  }
  for (let i = 0; i < POOL.particles; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 4, color: '#fff', kind: 'dust' });
  }

  const state = {
    turkey,
    farmer,
    obstacles,
    knives,
    pickups,
    decor,
    particles,
    scrollX: 0,
    distance: 0,
    score: 0,
    pickupScore: 0,
    lives: LIVES,
    level: 1,
    elapsed: 0,
    speed: SPEED.base,
    over: null,
    obstacleTimer: 1.0,
    knifeTimer: 3.2,
    pickupTimer: 1.4,
    decorTimer: 0.2,
    leafTimer: 0.8,
    dustTimer: 0,
    gateSpawned: false,
    gateX: 0,
    slowTimer: 0,
  };

  function free(pool) {
    for (let i = 0; i < pool.length; i += 1) if (!pool[i].active) return pool[i];
    return null;
  }

  function spawnParticle(x, y, vx, vy, life, size, color, kind) {
    const p = free(particles);
    if (!p) return;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = life;
    p.maxLife = life;
    p.size = size;
    p.color = color;
    p.kind = kind;
  }

  function dust(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      spawnParticle(
        x + (random() - 0.5) * 24,
        y + (random() - 0.5) * 6,
        -40 - random() * 60,
        -20 - random() * 50,
        0.4 + random() * 0.3,
        3 + random() * 4,
        '#c9a06a',
        'dust',
      );
    }
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 60 + random() * 160;
      spawnParticle(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 60,
        0.5 + random() * 0.4,
        3 + random() * 5,
        color,
        'feather',
      );
    }
  }

  function sparkle(x, y, color) {
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      spawnParticle(x, y, Math.cos(angle) * 70, Math.sin(angle) * 70, 0.35, 3, color, 'spark');
    }
  }

  function pickObstacleKind() {
    let total = 0;
    for (const def of OBSTACLE_DEFS) total += def.weight;
    let roll = random() * total;
    for (const def of OBSTACLE_DEFS) {
      roll -= def.weight;
      if (roll <= 0) return def;
    }
    return OBSTACLE_DEFS[0];
  }

  function spawnObstacle() {
    // Keep a minimum gap between obstacles so the run stays fair: never spawn while
    // another obstacle is still near the right edge (the gap is wider than one jump).
    for (const o of obstacles) {
      if (o.active && o.x > FIELD.width - 420) return;
    }
    const def = pickObstacleKind();
    const item = free(obstacles);
    if (!item) return;
    item.active = true;
    item.kind = def.kind;
    item.w = def.w;
    item.h = def.h;
    item.x = FIELD.width + 40;
    item.y = FIELD.groundY - def.h;
    item.stumbled = false;
  }

  function spawnCornArc() {
    const baseX = FIELD.width + 40;
    for (let i = 0; i < 3; i += 1) {
      const c = free(pickups);
      if (!c) return;
      c.active = true;
      c.kind = KIND_CORN;
      c.w = 26;
      c.h = 26;
      c.x = baseX + i * 64;
      c.y = FIELD.groundY - 26 - [0, 74, 148][i];
      c.bob = random() * Math.PI * 2;
    }
  }

  function spawnPickup() {
    const roll = random();
    if (roll < 0.07 && state.lives < LIVES) {
      const p = free(pickups);
      if (!p) return;
      p.active = true;
      p.kind = KIND_PIE;
      p.w = 34;
      p.h = 26;
      p.x = FIELD.width + 40;
      p.y = FIELD.groundY - 26;
      p.bob = 0;
      return;
    }
    if (roll < 0.14) {
      const p = free(pickups);
      if (!p) return;
      p.active = true;
      p.kind = KIND_FEATHER;
      p.w = 26;
      p.h = 30;
      p.x = FIELD.width + 40;
      p.y = FIELD.groundY - 190;
      p.bob = random() * Math.PI * 2;
      return;
    }
    if (roll < 0.45) {
      spawnCornArc();
      return;
    }
    const p = free(pickups);
    if (!p) return;
    p.active = true;
    p.kind = KIND_CORN;
    p.w = 26;
    p.h = 26;
    p.x = FIELD.width + 40;
    p.y = FIELD.groundY - 26;
    p.bob = random() * Math.PI * 2;
  }

  function spawnDecor() {
    const d = free(decor);
    if (!d) return;
    const roll = random();
    d.active = true;
    d.seed = random() * 100;
    if (roll < 0.12) {
      d.kind = KIND_CLOUD;
      d.parallax = 0.15;
      d.x = FIELD.width + 60;
      d.y = 50 + random() * 140;
    } else if (roll < 0.34) {
      d.kind = KIND_TREE;
      d.parallax = 0.55;
      d.x = FIELD.width + 60;
      d.y = FIELD.groundY;
    } else if (roll < 0.58) {
      d.kind = KIND_BUSH;
      d.parallax = 0.75;
      d.x = FIELD.width + 60;
      d.y = FIELD.groundY;
    } else if (roll < 0.68) {
      d.kind = KIND_SCARECROW;
      d.parallax = 0.85;
      d.x = FIELD.width + 60;
      d.y = FIELD.groundY;
    } else {
      d.kind = KIND_FLOWER;
      d.parallax = 1;
      d.x = FIELD.width + 60;
      d.y = FIELD.groundY;
    }
  }

  function throwKnife() {
    const k = free(knives);
    if (!k) return false;
    k.active = true;
    k.height = random() < 0.5 ? 'high' : 'low';
    k.x = -70;
    k.y = k.height === 'high' ? FIELD.groundY - 54 : FIELD.groundY - 16;
    k.vx = state.speed + 430;
    k.angle = random() * Math.PI * 2;
    return true;
  }

  function hurt(events, gapLoss) {
    state.lives -= 1;
    farmer.gap = Math.max(0, farmer.gap - gapLoss);
    turkey.invulnerable = 1.5;
    burst(turkey.x + turkey.w / 2, turkey.y + turkey.h / 2, '#e8a33c', 14);
    if (state.lives <= 0) {
      state.over = 'caught';
      return events | EVENT_HIT | EVENT_OVER;
    }
    return events | EVENT_HIT;
  }

  function reset() {
    turkey.x = TURKEY.x;
    turkey.y = FIELD.groundY - TURKEY.height;
    turkey.w = TURKEY.width;
    turkey.h = TURKEY.height;
    turkey.vy = 0;
    turkey.onGround = true;
    turkey.ducking = false;
    turkey.invulnerable = 0;
    turkey.runPhase = 0;
    farmer.gap = FARMER.gapStart;
    farmer.throwTimer = 2.2;
    farmer.windup = -1;
    for (const pool of [obstacles, knives, pickups, decor, particles]) {
      for (const item of pool) item.active = false;
    }
    state.scrollX = 0;
    state.distance = 0;
    state.score = 0;
    state.pickupScore = 0;
    state.lives = LIVES;
    state.level = 1;
    state.elapsed = 0;
    state.speed = SPEED.base;
    state.over = null;
    state.obstacleTimer = 1.0;
    state.knifeTimer = 3.2;
    state.pickupTimer = 1.4;
    state.decorTimer = 0.2;
    state.leafTimer = 0.8;
    state.dustTimer = 0;
    state.gateSpawned = false;
    state.gateX = 0;
    state.slowTimer = 0;
    // A few clouds and trees already on screen so the first frame is alive.
    for (let i = 0; i < 3; i += 1) {
      const d = free(decor);
      if (!d) break;
      d.active = true;
      d.kind = KIND_CLOUD;
      d.parallax = 0.15;
      d.x = 120 + i * 420 + random() * 120;
      d.y = 60 + random() * 120;
      d.seed = random() * 100;
    }
  }

  function levelSpeed(level) {
    return Math.min(SPEED.max, SPEED.base + SPEED.perLevel * (level - 1));
  }

  function obstacleInterval(level) {
    return Math.max(SPAWN.obstacleMin, SPAWN.obstacleInterval * SPAWN.obstacleScale ** (level - 1));
  }

  function knifeInterval(level) {
    return Math.max(SPAWN.knifeMin, SPAWN.knifeInterval * SPAWN.knifeScale ** (level - 1));
  }

  /**
   * One fixed step. `input` is { jump, duck, sprint } for this step.
   * With `harmless` set (the title screen's backdrop) the farm scrolls and the
   * turkey runs, but nothing can hurt it and nothing scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;

    const level = Math.min(LEVEL.max, 1 + Math.floor(state.distance / LEVEL.meters));
    if (level !== state.level) {
      state.level = level;
      events |= EVENT_LEVELUP;
    }
    const sprinting = input.sprint && turkey.onGround && !harmless;
    let speed = levelSpeed(state.level) * (sprinting ? TURKEY.sprintBonus : 1);
    if (state.slowTimer > 0) {
      state.slowTimer -= dt;
      // A mild stumble: enough to feel, never so slow that an obstacle stops being jumpable.
      speed *= 0.8;
    }
    state.speed = speed;
    state.scrollX += speed * dt;
    state.distance = state.scrollX / PX_PER_METER;
    state.score = Math.floor(state.distance) + state.pickupScore;

    // The farmer tires while you run clean, and closes in when you stumble.
    if (!harmless) {
      farmer.gap = Math.min(FARMER.gapMax, farmer.gap + FARMER.gapRegen * dt);
    }

    // --- Turkey physics ---
    turkey.ducking = input.duck && turkey.onGround;
    turkey.h = turkey.ducking ? TURKEY.duckHeight : TURKEY.height;
    if (turkey.ducking) turkey.y = FIELD.groundY - turkey.h;
    if (input.jump && turkey.onGround && !turkey.ducking) {
      turkey.vy = -TURKEY.jumpVelocity;
      turkey.onGround = false;
      dust(turkey.x + 10, FIELD.groundY, 6);
    }
    turkey.vy += TURKEY.gravity * dt;
    turkey.y += turkey.vy * dt;
    if (turkey.y >= FIELD.groundY - turkey.h) {
      if (!turkey.onGround && turkey.vy > 300) events |= EVENT_LAND;
      turkey.y = FIELD.groundY - turkey.h;
      turkey.vy = 0;
      turkey.onGround = true;
    }
    if (turkey.onGround) {
      turkey.runPhase += speed * dt * 0.045;
      state.dustTimer -= dt;
      if (state.dustTimer <= 0) {
        dust(turkey.x + 6, FIELD.groundY, 1);
        state.dustTimer = 0.14;
      }
    }
    if (turkey.invulnerable > 0) turkey.invulnerable = Math.max(0, turkey.invulnerable - dt);

    // --- Spawning ---
    state.obstacleTimer -= dt;
    if (state.obstacleTimer <= 0) {
      spawnObstacle();
      state.obstacleTimer = obstacleInterval(state.level) * (0.85 + random() * 0.3);
    }
    state.pickupTimer -= dt;
    if (state.pickupTimer <= 0) {
      spawnPickup();
      state.pickupTimer = SPAWN.pickupInterval * (0.8 + random() * 0.4);
    }
    state.decorTimer -= dt;
    if (state.decorTimer <= 0) {
      spawnDecor();
      state.decorTimer = 0.5 + random() * 1.1;
    }
    state.leafTimer -= dt;
    if (state.leafTimer <= 0) {
      spawnParticle(
        FIELD.width + 20,
        40 + random() * 200,
        -60 - random() * 60,
        30 + random() * 40,
        3 + random() * 2,
        4 + random() * 4,
        ['#d2691e', '#e8a33c', '#a0522d'][Math.floor(random() * 3)],
        'leaf',
      );
      state.leafTimer = 0.6 + random() * 0.9;
    }

    // --- The farmer throws knives ---
    if (!harmless) {
      if (farmer.windup >= 0) {
        farmer.windup -= dt;
        if (farmer.windup <= 0) {
          if (throwKnife()) events |= EVENT_THROW;
          farmer.windup = -1;
        }
      } else {
        farmer.throwTimer -= dt;
        if (farmer.throwTimer <= 0) {
          farmer.windup = 0.45;
          farmer.throwTimer = knifeInterval(state.level) * (0.85 + random() * 0.3);
        }
      }
    }

    // --- The forest gate: the way out, near the end of the run ---
    if (!state.gateSpawned && state.distance >= GOAL_DISTANCE - 80) {
      state.gateSpawned = true;
      state.gateX = FIELD.width + 40;
    }
    if (state.gateSpawned) {
      state.gateX -= speed * dt;
      if (state.gateX <= turkey.x + 50 && !state.over && !harmless) {
        state.over = 'escaped';
        events |= EVENT_ESCAPED | EVENT_OVER;
        return events;
      }
    }

    // --- Move everything left ---
    for (const o of obstacles) {
      if (!o.active) continue;
      o.x -= speed * dt;
      if (o.x + o.w < -80) o.active = false;
      // Smoke from an oven's chimney while it is on screen.
      if (o.active && o.kind === KIND_OVEN && o.x > -40 && o.x < FIELD.width + 40 && random() < 0.25) {
        spawnParticle(o.x + o.w * 0.72, o.y - 6, -20 - random() * 20, -46 - random() * 24, 1.4, 5 + random() * 4, 'rgba(220, 220, 220, 0.55)', 'smoke');
      }
    }
    for (const k of knives) {
      if (!k.active) continue;
      k.x += k.vx * dt - speed * dt * 0.4;
      k.angle += dt * 14;
      if (k.x > FIELD.width + 80) k.active = false;
    }
    for (const p of pickups) {
      if (!p.active) continue;
      p.x -= speed * dt;
      p.bob += dt * 4;
      if (p.x + p.w < -40) p.active = false;
    }
    for (const d of decor) {
      if (!d.active) continue;
      d.x -= speed * d.parallax * dt;
      if (d.kind === KIND_CLOUD) d.x -= 6 * dt;
      if (d.x < -160) d.active = false;
    }
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'feather' || p.kind === 'leaf') p.vy += 60 * dt;
      if (p.kind === 'smoke') p.vy -= 12 * dt;
    }

    if (harmless) return events;

    // --- Collisions ---
    const tBox = { x: turkey.x + 8, y: turkey.y + 4, w: turkey.w - 16, h: turkey.h - 6 };
    for (const o of obstacles) {
      if (!o.active) continue;
      const oBox = { x: o.x + 4, y: o.y + 4, w: o.w - 8, h: o.h - 4 };
      if (!overlaps(tBox, oBox, 0)) continue;
      if (o.kind === KIND_PUDDLE) {
        if (o.stumbled) continue;
        o.stumbled = true;
        state.slowTimer = 0.8;
        farmer.gap = Math.max(0, farmer.gap - FARMER.gapHitPuddle);
        events |= EVENT_STUMBLE;
        continue;
      }
      if (turkey.invulnerable > 0) continue;
      events = hurt(events, FARMER.gapHitObstacle);
      if (events & EVENT_OVER) return events;
    }
    for (const k of knives) {
      if (!k.active) continue;
      const kBox = { x: k.x + 6, y: k.y + 2, w: k.w - 12, h: k.h - 4 };
      if (!overlaps(tBox, kBox, 0)) continue;
      k.active = false;
      if (turkey.invulnerable > 0) continue;
      events = hurt(events, FARMER.gapHitKnife);
      if (events & EVENT_OVER) return events;
    }
    for (const p of pickups) {
      if (!p.active) continue;
      const bobY = p.y + Math.sin(p.bob) * 4;
      const pBox = { x: p.x, y: bobY, w: p.w, h: p.h };
      if (!overlaps(tBox, pBox, 0)) continue;
      p.active = false;
      if (p.kind === KIND_CORN) {
        state.pickupScore += POINTS.corn;
        sparkle(p.x + p.w / 2, bobY + p.h / 2, '#f2c94c');
        events |= EVENT_PICKUP;
      } else if (p.kind === KIND_FEATHER) {
        state.pickupScore += POINTS.feather;
        sparkle(p.x + p.w / 2, bobY + p.h / 2, '#ffd94d');
        events |= EVENT_FEATHER;
      } else {
        state.lives = Math.min(LIVES, state.lives + 1);
        sparkle(p.x + p.w / 2, bobY + p.h / 2, '#e8b878');
        events |= EVENT_PIE;
      }
      state.score = Math.floor(state.distance) + state.pickupScore;
    }

    // --- The farmer catches up ---
    if (farmer.gap <= 0) {
      state.lives -= 1;
      farmer.gap = FARMER.gapCaughtReset;
      turkey.invulnerable = 2;
      burst(turkey.x + turkey.w / 2, turkey.y + turkey.h / 2, '#e8a33c', 14);
      events |= EVENT_CAUGHT;
      if (state.lives <= 0) {
        state.over = 'caught';
        events |= EVENT_OVER;
        return events;
      }
    }

    return events;
  }

  reset();
  return { state, reset, step };
}
