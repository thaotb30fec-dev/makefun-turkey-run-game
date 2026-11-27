// The screenshot scenes behind ?shot=start|play|chase|end. Each one plays the real rules forward
// from a fresh world, steered by a simple autopilot — jump the obstacle ahead, duck the high
// knives, jump the low ones, sprint when the road is clear — so the frame is what a short game
// really looks like and the same seed always gives the same frame. The staged runs keep their
// lives topped up: these are scenes, not a score attempt.
import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_TARGET_DISTANCE = 320;
const CHASE_TARGET_DISTANCE = 560;
const END_LIMIT_SECONDS = 600;

/**
 * The autopilot's input for one step. `late` jumps closer to the obstacle, the way a hurried
 * player does — the chase scene uses it so the turkey looks pressed.
 */
export function autopilot(state, late) {
  const turkey = state.turkey;
  const speed = state.speed;
  let jump = false;
  let duck = false;
  let sprint = false;

  // Nearest obstacle ahead that has not been passed yet.
  let obstacle = null;
  for (const o of state.obstacles) {
    if (!o.active) continue;
    if (o.x + o.w < turkey.x) continue;
    if (!obstacle || o.x < obstacle.x) obstacle = o;
  }
  // Nearest knife that has not passed the turkey yet. Knives fly in from the left, so
  // the closest one is the furthest right — and it must be tracked from far out, not
  // only once it is on top of the turkey.
  let knife = null;
  for (const k of state.knives) {
    if (!k.active) continue;
    if (k.x > turkey.x + turkey.w + 10) continue;
    if (!knife || k.x > knife.x) knife = k;
  }
  // A high knife on top of the turkey right now: duck first, whatever else is coming.
  // Jumping into it would cost the same life as the obstacle, and the duck is certain.
  if (knife && knife.height === 'high' && turkey.onGround) {
    if (knife.x < turkey.x + turkey.w - 6 && knife.x + knife.w > turkey.x + 6) duck = true;
  }
  if (obstacle && turkey.onGround && !duck) {
    const gapPx = obstacle.x - (turkey.x + turkey.w);
    // Jump late enough to land past the obstacle and early enough to be above it while
    // passing: the window depends on the obstacle's width and the current speed, and
    // jumping when it is already on top of the turkey is too late. The factor leaves a
    // landing margin past the obstacle's far edge, so a step of speed change does not
    // turn a good jump into a landing on top of it.
    const jumpAt = speed * (late ? 0.42 : 0.5) - obstacle.w;
    if (gapPx < jumpAt && gapPx > 30) jump = true;
  }
  if (knife && jump && knife.height === 'high') {
    // A high knife arriving in the next moment would catch the turkey just as it leaves
    // the ground. When the obstacle is still far enough to wait for, hold the jump until
    // the knife has passed; the duck below then handles it.
    const gapPx = obstacle ? obstacle.x - (turkey.x + turkey.w) : 0;
    const imminent = knife.x < turkey.x + 260 && knife.x + knife.w > turkey.x - 60;
    if (imminent && gapPx > 60) jump = false;
  }
  if (knife && !jump) {
    if (knife.height === 'high') {
      // Duck only while the high knife is inside the turkey's own x-range.
      if (knife.x < turkey.x + turkey.w - 6 && knife.x + knife.w > turkey.x + 6) duck = true;
    } else if (turkey.onGround) {
      // Jump when the low knife's leading edge is close to the turkey's front — unless
      // the jump would land the turkey on the obstacle ahead; then take the knife hit
      // and run through the obstacle while invulnerable instead.
      const gapToKnife = turkey.x - (knife.x + knife.w);
      const jumpTravel = speed * 0.77;
      const obstacleGap = obstacle ? obstacle.x - (turkey.x + turkey.w) : Infinity;
      const landsOnObstacle =
        obstacleGap < jumpTravel && obstacleGap + obstacle.w > jumpTravel - 56;
      if (gapToKnife < 170 && gapToKnife > -10 && !landsOnObstacle) jump = true;
    }
  }

  // Sprint when the road ahead is clear and nothing needs dodging.
  if (turkey.onGround && !duck && !jump) {
    const obstacleClear = !obstacle || obstacle.x - (turkey.x + turkey.w) > 340;
    const knifeClear = !knife || knife.x - turkey.x > 340;
    if (obstacleClear && knifeClear) sprint = true;
  }

  return { jump, duck, sprint };
}

/**
 * Set `world` to the named scene (start, play, chase or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'chase' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { jump: false, duck: false, sprint: false }, true);
    }
    // Stage the farmer into view behind the turkey for the cover.
    world.state.farmer.gap = 55;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const maxSteps = (name === 'end' ? END_LIMIT_SECONDS : 120) / STEP;
  const late = name === 'chase';
  for (let index = 0; index < maxSteps; index += 1) {
    const state = world.state;
    if (name === 'play' && state.distance >= PLAY_TARGET_DISTANCE) break;
    if (name === 'chase' && state.distance >= CHASE_TARGET_DISTANCE) break;
    if (name === 'end' && state.gateSpawned && state.gateX <= state.turkey.x + 90) break;
    // Staged scenes do not end early: keep enough lives to reach the frame.
    state.lives = Math.max(state.lives, name === 'end' ? 3 : 2);
    const events = world.step(STEP, autopilot(state, late), false);
    if (events & EVENT_OVER) break;
  }
  if (name === 'chase') world.state.farmer.gap = 22;
  // The frame must show the turkey: never leave it in an invulnerability blink.
  world.state.turkey.invulnerable = 0;
  const over = world.state.over !== null;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
