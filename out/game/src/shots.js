// Screenshot scenes behind ?shot=day|dusk|night|title. Each scene stages
// the real game — same world, same rules — at a believable moment:
// a morning of gathering, a dusk camp with a fire and walls already up,
// and a night with wolves closing in. Fixed seeds keep them repeatable.
// Stats are set after the settle steps so the staged numbers are the
// numbers on the HUD, and night wolves are placed last, at the very
// edge of the firelight where a player would first see them.

import { WORLD } from './config.js';

export const SHOT_NAMES = ['day', 'dusk', 'night', 'title'];

function settle(world, steps) {
  for (let i = 0; i < steps; i += 1) world.step(1 / 30, { x: 0, y: 0 }, false);
}

/** The harvestable tree nearest a point, or null. */
function treeNear(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const n of world.nodes) {
    if (n.kind !== 'tree' || n.gone) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

export function stageShot(world, name) {
  const s = world.stage;
  const px = WORLD.width / 2;
  const py = WORLD.height / 2;

  if (name === 'day') {
    s.setCycle(0.22);
    s.setWeather('clear');
    s.give('wood', 4);
    s.give('stone', 2);
    s.give('berry', 3);
    // Stand the survivor beside a pine, axe mid-swing: gathering, shown.
    const tree = treeNear(world, px, py);
    if (tree) {
      s.movePlayer(tree.x + 42, tree.y + 16);
      s.face(-1, 0.15);
    } else {
      s.movePlayer(px - 130, py + 60);
      s.face(-0.8, -0.4);
    }
    s.addBoar(px + 230, py - 120);
    s.say('Morning. The boars are out — meat for tonight, if you are quick.');
    settle(world, 20);
    s.setStat('hunger', 74);
    s.setStat('warmth', 96);
    world.player.swingAnim = 0.13;
    return;
  }

  if (name === 'dusk') {
    s.setCycle(0.6);
    s.setWeather('clear');
    s.setDay(1);
    s.give('wood', 6);
    s.give('stone', 4);
    s.give('berry', 2);
    s.give('rawMeat', 2);
    s.give('cookedMeat', 1);
    s.movePlayer(px + 26, py + 46);
    s.face(-0.7, -0.7);
    s.placeBuilding('campfire', px - 34, py - 6);
    s.placeBuilding('wall', px - 96, py - 38);
    s.placeBuilding('wall', px - 96, py + 26);
    s.placeBuilding('snare', px + 92, py - 52);
    s.setScore(86);
    s.say('Dusk. Fire lit, walls up — cook the day’s meat before dark.');
    settle(world, 24);
    s.setStat('hunger', 63);
    s.setStat('warmth', 78);
    return;
  }

  if (name === 'night') {
    s.setCycle(0.78);
    s.setWeather('clear');
    s.setDay(2);
    s.give('wood', 3);
    s.give('stone', 1);
    s.give('berry', 1);
    s.give('cookedMeat', 2);
    world.player.hasSpear = true;
    s.movePlayer(px + 10, py + 30);
    s.face(0.85, -0.5);
    s.placeBuilding('campfire', px - 52, py + 4);
    s.placeBuilding('wall', px - 118, py - 30);
    s.placeBuilding('wall', px - 118, py + 34);
    s.placeBuilding('snare', px + 150, py + 66);
    s.setScore(342);
    s.say('Night 2. Wolves at the edge of the firelight — hold the spear ready.');
    settle(world, 18);
    s.setStat('health', 71);
    s.setStat('hunger', 48);
    s.setStat('warmth', 57);
    // Wolves last, unstepped, at the rim of the light and facing in.
    const p = world.player;
    const w1 = s.addWolf(p.x + 104, p.y - 44);
    w1.angle = Math.atan2(p.y - w1.y, p.x - w1.x);
    const w2 = s.addWolf(p.x + 138, p.y + 56);
    w2.angle = Math.atan2(p.y - w2.y, p.x - w2.x);
    return;
  }

  // title: a calm morning camp, shown behind the title card.
  s.setCycle(0.3);
  s.setWeather('clear');
  s.give('wood', 2);
  s.give('berry', 2);
  s.movePlayer(px + 40, py + 40);
  s.face(-1, -0.2);
  s.placeBuilding('campfire', px - 30, py);
  settle(world, 16);
}
