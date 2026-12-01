// Emberhollow entry point: owns the canvas, the camera, the game loop
// and the screens (title, playing, paused, dead). The rules live in
// world.js, the drawing in render.js; this file only glues them to the
// player's keyboard and mouse and turns world events into sound.

import { DAY_LENGTH, VIEW, WORLD } from './config.js';
import { clamp } from './random.js';
import { createWorld, EV } from './world.js';
import { createInput } from './input.js';
import { createSound } from './audio.js';
import { drawScene, drawHUD, drawPrompt } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const input = createInput(canvas);
const sound = createSound();

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '7') || 7;

let world = createWorld(seed);
let screen = 'title'; // title | play | paused | over
let time = 0;
let best = 0;
let deathReason = '';

if (shotName) {
  stageShot(world, shotName);
  screen = shotName === 'title' ? 'title' : 'play';
}

function newGame() {
  world = createWorld((Math.random() * 1e9) | 0);
  screen = 'play';
  deathReason = '';
}

function camera() {
  return {
    x: clamp(world.player.x - VIEW.width / 2, 0, Math.max(0, WORLD.width - VIEW.width)),
    y: clamp(world.player.y - VIEW.height / 2, 0, Math.max(0, WORLD.height - VIEW.height)),
  };
}

function playEvents(events) {
  if (events & EV.chop) sound.chop();
  if (events & EV.crack) sound.crack();
  if (events & EV.pickup) sound.berry();
  if (events & EV.eat) sound.eat();
  if (events & EV.cook) sound.cook();
  if (events & EV.build) sound.build();
  if (events & EV.craft) sound.craft();
  if (events & EV.denied) sound.denied();
  if (events & EV.hurt) sound.hurt();
  if (events & EV.wolfHit) sound.wolfHit();
  if (events & EV.wolfDie) sound.wolfDie();
  if (events & EV.boarDie) sound.wolfDie();
  if (events & EV.growl) sound.growl();
  if (events & EV.nightfall) sound.nightfall();
  if (events & EV.dawn) sound.dawn();
  if (events & EV.death) sound.death();
}

function handlePress(code) {
  if (screen === 'title') {
    if (code === 'Enter' || code === 'Space') { sound.unlock(); newGame(); }
    return;
  }
  if (screen === 'over') {
    if (code === 'KeyR' || code === 'Enter') newGame();
    return;
  }
  if (code === 'KeyP' || code === 'Escape') {
    screen = screen === 'paused' ? 'play' : 'paused';
    return;
  }
  if (screen !== 'play') return;
  let events = 0;
  if (code === 'Space') events |= world.swing();
  else if (code === 'KeyE') events |= world.gatherByHand();
  else if (code === 'KeyF') events |= world.eatBest();
  else if (code === 'KeyC') events |= world.cookAtFire();
  else if (code === 'KeyT') events |= world.stokeFire();
  else if (code === 'Digit1') events |= world.build('campfire');
  else if (code === 'Digit2') events |= world.build('wall');
  else if (code === 'Digit3') events |= world.build('snare');
  else if (code === 'Digit4') events |= world.build('spear');
  playEvents(events);
}

const STEP = 1 / 60;
let accumulator = 0;
let lastStamp = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - lastStamp) / 1000);
  lastStamp = now;
  time += dt;

  for (const code of input.takePresses()) handlePress(code);

  const cam = camera();
  input.mouse.worldX = input.mouse.x + cam.x;
  input.mouse.worldY = input.mouse.y + cam.y;

  if (screen === 'play' && !shotName) {
    // Face the mouse: swings and buildings go where you point.
    const p = world.player;
    const dx = input.mouse.worldX - p.x;
    const dy = input.mouse.worldY - p.y;
    const len = Math.hypot(dx, dy);
    if (len > 12) { p.faceX = dx / len; p.faceY = dy / len; }
    if (input.wasClicked()) {
      sound.unlock();
      playEvents(world.swing());
      input.clearClick();
    }
    const move = input.moveAxis();
    if ((move.x !== 0 || move.y !== 0) && len <= 12) {
      // Keyboard-only players face where they walk.
      const ml = Math.hypot(move.x, move.y);
      p.faceX = move.x / ml;
      p.faceY = move.y / ml;
    }
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const events = world.step(STEP, move, input.sprinting());
      playEvents(events);
      if (world.player.dead && screen === 'play') {
        screen = 'over';
        best = Math.max(best, world.score);
        deathReason = world.player.warmth <= 0 && world.player.hunger > 0
          ? 'The cold took you in the dark.'
          : world.player.hunger <= 0
            ? 'Hunger hollowed you out.'
            : 'The wolves of the Hollow fed well.';
        status.textContent = `Game over. You survived ${world.clock.day} days and scored ${world.score}.`;
        break;
      }
    }
  }

  drawScene(ctx, world, cam, time);
  if (screen !== 'title') {
    drawHUD(ctx, world, time);
    drawPrompt(ctx, world, cam);
  }
  if (screen === 'title') drawTitle();
  if (screen === 'paused') drawPaused();
  if (screen === 'over') drawOver();
}

function dimScreen(alpha) {
  ctx.fillStyle = `rgba(10, 13, 9, ${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawTitle() {
  dimScreen(0.52);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f0c98a';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERHOLLOW', 640, 208);
  ctx.fillStyle = '#efe6d0';
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillText('Survive the Hollow nights — no one is coming to find you.', 640, 244);
  ctx.font = '14.5px Verdana, sans-serif';
  ctx.fillStyle = '#d9d2bd';
  const story = [
    'Your cart broke on the old forest road at first light. The pines go on for miles,',
    'the brambleberries are tart, the boars are fat — and after dark, the wolves come',
    'down from the ridge. Gather by day. Build by dusk. Keep a fire between you',
    'and the trees, and eat like you mean it. Every dawn you still breathe is a win.',
  ];
  story.forEach((line, i) => ctx.fillText(line, 640, 292 + i * 22));
  ctx.fillStyle = '#f0c98a';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.fillText('HOW TO LIVE', 640, 408);
  ctx.fillStyle = '#efe6d0';
  ctx.font = '13px Verdana, sans-serif';
  const how = [
    'WASD / arrows move · Shift sprints · mouse aims · click or Space swings the axe',
    'Chop pines and crack boulders for wood and stone · E picks brambleberries',
    'Build:  [1] Campfire 5 wood + 3 stone   [2] Wall 4 wood   [3] Snare 3 wood + 1 stone   [4] Stone spear',
    'F eats (cooked meat best — raw can sicken you) · C cooks at a lit fire · T throws wood on it',
    'Hunger always drains. Warmth drains after dark and faster in rain — fires give both back.',
    'Wolves fear firelight and chew through walls. A snare does your hunting while you sleep… if you slept.',
  ];
  how.forEach((line, i) => ctx.fillText(line, 640, 434 + i * 21));
  ctx.fillStyle = '#f7c65c';
  ctx.font = 'bold 19px Georgia, serif';
  const pulse = 0.75 + Math.sin(time * 2.4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillText('— Click, or press Enter, to step into the Hollow —', 640, 606);
  ctx.globalAlpha = 1;
  if (best > 0) {
    ctx.fillStyle = '#d9d2bd';
    ctx.font = '13px Verdana, sans-serif';
    ctx.fillText(`Best score so far: ${best}`, 640, 640);
  }
}

function drawPaused() {
  dimScreen(0.45);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#efe6d0';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('Paused', 640, 330);
  ctx.font = '14px Verdana, sans-serif';
  ctx.fillText('The Hollow waits. Press P or Esc to go back out there.', 640, 366);
}

function drawOver() {
  dimScreen(0.6);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e05a41';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('THE HOLLOW KEEPS YOU', 640, 240);
  ctx.fillStyle = '#efe6d0';
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText(deathReason, 640, 278);
  const s = world.stats;
  ctx.font = '15px Verdana, sans-serif';
  ctx.fillStyle = '#d9d2bd';
  const lines = [
    `You survived into Day ${world.clock.day}   ·   Score ${world.score}   ·   Best ${Math.max(best, world.score)}`,
    `Gathered ${s.gathered} resources   ·   Built or crafted ${s.built}   ·   Cooked ${s.cooked} meals   ·   Ate ${s.eaten} times`,
    `Creatures felled: ${s.kills} — the ridge wolves will tell stories about you.`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 330 + i * 26));
  ctx.fillStyle = '#f7c65c';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText('Press R to try another life', 640, 448);
}

canvas.addEventListener('mousedown', () => {
  sound.unlock();
  if (screen === 'title') newGame();
});

requestAnimationFrame(frame);

// Screenshot harnesses wait for this flag: the staged scene has rendered.
if (shotName) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    window.__shotReady = true;
    status.textContent = `Emberhollow screenshot scene: ${shotName}`;
  }));
}
