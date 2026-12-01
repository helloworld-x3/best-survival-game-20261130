// Emberhollow world simulation: terrain scatter, harvestable trees, rocks
// and berry bushes, boars and wolves, buildings (campfire, wall, snare),
// the day-night clock, weather, and the survivor's health, hunger and
// warmth. No drawing and no DOM here — step() advances the whole hollow
// by dt seconds and reports what happened as event flags for sound.

import { BOAR, COSTS, COUNTS, DAY_LENGTH, FIRE, PHASES, PLAYER, STATS, WOLF, WORLD } from './config.js';
import { clamp, distance, makeRandom } from './random.js';

export const EV = {
  chop: 1, crack: 2, pickup: 4, hurt: 8, wolfHit: 16, wolfDie: 32,
  boarDie: 64, build: 128, eat: 256, denied: 512, nightfall: 1024,
  dawn: 2048, death: 4096, growl: 8192, cook: 16384, craft: 32768,
};

export const NODE_TREE = 'tree';
export const NODE_ROCK = 'rock';
export const NODE_BUSH = 'bush';

export function phaseAt(cycle) {
  if (cycle < PHASES.dayEnd) return 'day';
  if (cycle < PHASES.duskEnd) return 'dusk';
  if (cycle < PHASES.nightEnd) return 'night';
  return 'dawn';
}

/** 0 in full day, 1 in deepest night: drives the darkness overlay. */
export function darknessAt(cycle) {
  if (cycle < 0.46) return 0;
  if (cycle < PHASES.dayEnd) return (cycle - 0.46) / (PHASES.dayEnd - 0.46) * 0.35;
  if (cycle < PHASES.duskEnd) return 0.35 + (cycle - PHASES.dayEnd) / (PHASES.duskEnd - PHASES.dayEnd) * 0.55;
  if (cycle < 0.88) return 0.9;
  if (cycle < PHASES.nightEnd) return 0.9 - (cycle - 0.88) / (PHASES.nightEnd - 0.88) * 0.5;
  return 0.4 - (cycle - PHASES.nightEnd) / (1 - PHASES.nightEnd) * 0.4;
}

export function createWorld(seed) {
  const random = makeRandom(seed);
  const player = {
    x: WORLD.width / 2, y: WORLD.height / 2, radius: PLAYER.radius,
    faceX: 1, faceY: 0, swingTimer: 0, swingAnim: 0, hurtTimer: 0,
    health: STATS.max, hunger: 82, warmth: 92, dead: false,
    hasSpear: false, walkCycle: 0,
  };
  const inv = { wood: 0, stone: 0, berry: 0, rawMeat: 0, cookedMeat: 0 };
  const stats = { gathered: 0, built: 0, kills: 0, cooked: 0, eaten: 0 };
  const nodes = [];
  const creatures = [];
  const buildings = [];
  const floaters = [];
  const particles = [];
  const decor = [];

  const clock = { day: 1, cycle: 0.18, phase: 'day', weather: 'clear', weatherTimer: 0 };
  let score = 0;
  let wolfTimer = 4;
  let growlTimer = 9;
  let message = '';
  let messageTimer = 0;

  function scatterDecor() {
    for (let i = 0; i < 900; i += 1) {
      decor.push({
        x: random.range(20, WORLD.width - 20), y: random.range(20, WORLD.height - 20),
        kind: random.int(0, 3), size: random.range(3, 8), shade: random.range(-14, 14),
      });
    }
  }

  function placeNodes() {
    const clearOfSpawn = (x, y, r) => distance(x, y, player.x, player.y) > r;
    for (let i = 0; i < COUNTS.trees; i += 1) {
      const x = random.range(60, WORLD.width - 60);
      const y = random.range(70, WORLD.height - 40);
      if (!clearOfSpawn(x, y, 90)) continue;
      nodes.push({ kind: NODE_TREE, x, y, hp: 3, maxHp: 3, radius: 17, sway: random.range(0, 6.28), pine: random.chance(0.55), scale: random.range(0.85, 1.25), gone: false });
    }
    for (let i = 0; i < COUNTS.rocks; i += 1) {
      const x = random.range(50, WORLD.width - 50);
      const y = random.range(50, WORLD.height - 50);
      if (!clearOfSpawn(x, y, 70)) continue;
      nodes.push({ kind: NODE_ROCK, x, y, hp: 4, maxHp: 4, radius: 16, scale: random.range(0.8, 1.3), shade: random.range(-10, 10), gone: false });
    }
    for (let i = 0; i < COUNTS.bushes; i += 1) {
      const x = random.range(50, WORLD.width - 50);
      const y = random.range(50, WORLD.height - 50);
      if (!clearOfSpawn(x, y, 60)) continue;
      nodes.push({ kind: NODE_BUSH, x, y, hp: 1, maxHp: 1, radius: 15, berries: 3, regrow: 0, scale: random.range(0.9, 1.2), gone: false });
    }
  }

  function spawnBoar(x, y) {
    const boar = {
      kind: 'boar', x, y, radius: BOAR.radius, hp: BOAR.health, maxHp: BOAR.health,
      angle: random.range(0, 6.28), wanderTimer: random.range(1, 4), fleeTimer: 0,
      biteTimer: 0, trapped: 0, flash: 0, dead: false,
    };
    creatures.push(boar);
    return boar;
  }

  function spawnWolf(x, y) {
    const wolf = {
      kind: 'wolf', x, y, radius: WOLF.radius, hp: WOLF.health, maxHp: WOLF.health,
      angle: 0, wanderTimer: 0, fleeTimer: 0, biteTimer: random.range(0.2, 0.7),
      trapped: 0, flash: 0, dead: false,
    };
    creatures.push(wolf);
    return wolf;
  }

  function placeBoars() {
    for (let i = 0; i < COUNTS.boars; i += 1) {
      spawnBoar(random.range(150, WORLD.width - 150), random.range(150, WORLD.height - 150));
    }
  }

  function say(text, seconds = 3.2) {
    message = text;
    messageTimer = seconds;
  }

  function addFloater(x, y, text, colour) {
    floaters.push({ x, y, text, colour, life: 1.15 });
    if (floaters.length > 14) floaters.shift();
  }

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random.range(0, 6.28);
      const s = random.range(speed * 0.3, speed);
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 18, life: random.range(0.3, 0.7), maxLife: 0.7, colour, size: random.range(1.5, 3.4) });
    }
  }

  function canAfford(cost) {
    return Object.entries(cost).every(([item, n]) => inv[item] >= n);
  }
  function pay(cost) {
    for (const [item, n] of Object.entries(cost)) inv[item] -= n;
  }

  function solidAt(x, y, forCreature) {
    for (const b of buildings) {
      if (b.kind !== 'wall' || b.hp <= 0) continue;
      if (Math.abs(x - b.x) < 24 && Math.abs(y - b.y) < 20) return b;
    }
    if (!forCreature) return null;
    return null;
  }

  function nearestNode(maxDist, kinds) {
    let best = null;
    let bestD = maxDist;
    for (const n of nodes) {
      if (n.gone) continue;
      if (kinds && !kinds.includes(n.kind)) continue;
      if (n.kind === NODE_BUSH && n.berries <= 0) continue;
      const d = distance(player.x, player.y, n.x, n.y);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  function nearestFire(maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const b of buildings) {
      if (b.kind !== 'campfire' || b.fuel <= 0) continue;
      const d = distance(player.x, player.y, b.x, b.y);
      if (d < bestD) { bestD = d; best = b; }
    }
    return best;
  }

  function damagePlayer(amount) {
    if (player.dead) return 0;
    player.health -= amount;
    player.hurtTimer = 0.35;
    if (player.health <= 0) {
      player.health = 0;
      player.dead = true;
      return EV.hurt | EV.death;
    }
    return EV.hurt;
  }

  // ---- player actions -------------------------------------------------

  function swing() {
    if (player.swingTimer > 0 || player.dead) return 0;
    player.swingTimer = PLAYER.swingCooldown;
    player.swingAnim = 0.22;
    const aimX = player.x + player.faceX * 30;
    const aimY = player.y + player.faceY * 30;
    let events = 0;

    // Creatures first: a swing that connects with fur does not also fell a tree.
    for (const c of creatures) {
      if (c.dead) continue;
      if (distance(aimX, aimY, c.x, c.y) < PLAYER.swingRange * 0.72 + c.radius) {
        const dmg = player.hasSpear ? PLAYER.spearDamage : PLAYER.swingDamage;
        c.hp -= dmg;
        c.flash = 0.14;
        c.fleeTimer = c.kind === 'boar' ? 2.4 : 0;
        const kb = 130;
        const d = Math.max(1, distance(player.x, player.y, c.x, c.y));
        c.x += ((c.x - player.x) / d) * kb * 0.16;
        c.y += ((c.y - player.y) / d) * kb * 0.16;
        burst(c.x, c.y, c.kind === 'wolf' ? '#8d99a6' : '#a98a68', 5, 90);
        if (c.hp <= 0) {
          c.dead = true;
          stats.kills += 1;
          score += 25;
          inv.rawMeat += c.kind === 'wolf' ? 2 : 2;
          addFloater(c.x, c.y - 18, '+2 raw meat', '#e8b4a0');
          events |= c.kind === 'wolf' ? EV.wolfDie : EV.boarDie;
        } else {
          events |= EV.wolfHit;
        }
        return events;
      }
    }

    const node = nearestNode(PLAYER.swingRange + 14, [NODE_TREE, NODE_ROCK]);
    if (node) {
      node.hp -= 1;
      burst(node.x, node.y - 8, node.kind === NODE_TREE ? '#7d9b57' : '#9a958c', 6, 80);
      events |= EV.chop;
      if (node.hp <= 0) {
        node.gone = true;
        if (node.kind === NODE_TREE) {
          inv.wood += 3;
          stats.gathered += 3;
          score += 6;
          addFloater(node.x, node.y - 26, '+3 wood', '#d9b380');
          burst(node.x, node.y, '#6f8a4e', 14, 130);
        } else {
          inv.stone += 3;
          stats.gathered += 3;
          score += 6;
          addFloater(node.x, node.y - 20, '+3 stone', '#cfd4d8');
          burst(node.x, node.y, '#8f8b84', 12, 120);
        }
        events |= EV.crack;
      }
      return events;
    }
    return events;
  }

  function gatherByHand() {
    const bush = nearestNode(PLAYER.reach, [NODE_BUSH]);
    if (!bush) return 0;
    bush.berries -= 1;
    if (bush.berries <= 0) bush.regrow = 55;
    inv.berry += 1;
    stats.gathered += 1;
    score += 2;
    addFloater(bush.x, bush.y - 22, '+1 brambleberry', '#e58aa5');
    burst(bush.x, bush.y - 6, '#b8456b', 4, 60);
    return EV.pickup;
  }

  function eatBest() {
    if (inv.cookedMeat > 0) {
      inv.cookedMeat -= 1;
      player.hunger = clamp(player.hunger + STATS.eatCookedMeat, 0, STATS.max);
      player.health = clamp(player.health + STATS.healCookedMeat, 0, STATS.max);
      stats.eaten += 1;
      addFloater(player.x, player.y - 30, 'Roast meat — warm and filling', '#f0c98a');
      return EV.eat;
    }
    if (inv.berry > 0) {
      inv.berry -= 1;
      player.hunger = clamp(player.hunger + STATS.eatBerry, 0, STATS.max);
      stats.eaten += 1;
      addFloater(player.x, player.y - 30, 'Tart berries', '#e58aa5');
      return EV.eat;
    }
    if (inv.rawMeat > 0) {
      inv.rawMeat -= 1;
      player.hunger = clamp(player.hunger + STATS.eatRawMeat, 0, STATS.max);
      stats.eaten += 1;
      if (random.chance(STATS.rawMeatRisk)) {
        addFloater(player.x, player.y - 30, 'Raw meat… your stomach turns', '#c96f5a');
        return EV.eat | damagePlayer(STATS.rawMeatSickDamage);
      }
      addFloater(player.x, player.y - 30, 'Raw meat — better cooked', '#e8b4a0');
      return EV.eat;
    }
    say('Nothing to eat. Gather berries, or hunt and cook meat.');
    return EV.denied;
  }

  function cookAtFire() {
    const fire = nearestFire(86);
    if (!fire) { say('You need a lit campfire to cook.'); return EV.denied; }
    if (inv.rawMeat <= 0) { say('No raw meat to cook. Hunt a boar or a wolf.'); return EV.denied; }
    inv.rawMeat -= 1;
    inv.cookedMeat += 1;
    stats.cooked += 1;
    score += 4;
    fire.fuel = Math.min(FIRE.fuelSeconds, fire.fuel + 4);
    addFloater(fire.x, fire.y - 30, 'Meat roasting… done', '#f0c98a');
    burst(fire.x, fire.y - 8, '#f2a541', 6, 60);
    return EV.cook;
  }

  function buildSpot() {
    const x = clamp(player.x + player.faceX * 52, 30, WORLD.width - 30);
    const y = clamp(player.y + player.faceY * 52, 30, WORLD.height - 30);
    return { x, y };
  }

  function spotIsFree(x, y) {
    for (const b of buildings) if (distance(x, y, b.x, b.y) < 34) return false;
    for (const n of nodes) if (!n.gone && distance(x, y, n.x, n.y) < 26) return false;
    return true;
  }

  function build(kind) {
    if (kind === 'spear') {
      if (player.hasSpear) { say('You already carry a stone spear.'); return EV.denied; }
      if (!canAfford(COSTS.spear)) { say('A spear needs 3 wood and 2 stone.'); return EV.denied; }
      pay(COSTS.spear);
      player.hasSpear = true;
      stats.built += 1;
      score += 20;
      addFloater(player.x, player.y - 32, 'Stone spear crafted — swings hit far harder', '#dfe6ea');
      return EV.craft;
    }
    const cost = COSTS[kind];
    if (!canAfford(cost)) {
      say(kind === 'campfire' ? 'A campfire needs 5 wood and 3 stone.' : kind === 'wall' ? 'A wall needs 4 wood.' : 'A snare needs 3 wood and 1 stone.');
      return EV.denied;
    }
    const spot = buildSpot();
    if (!spotIsFree(spot.x, spot.y)) { say('No room there — face open ground.'); return EV.denied; }
    pay(cost);
    const base = { kind, x: spot.x, y: spot.y, hp: 60, maxHp: 60 };
    if (kind === 'campfire') buildings.push({ ...base, hp: 999, maxHp: 999, fuel: FIRE.fuelSeconds });
    else if (kind === 'snare') buildings.push({ ...base, hp: 20, maxHp: 20, armed: true });
    else buildings.push(base);
    stats.built += 1;
    score += 20;
    burst(spot.x, spot.y, '#b59a6d', 8, 70);
    if (kind === 'campfire') say('The fire catches. Wolves keep their distance from its light.');
    return EV.build;
  }

  function stokeFire() {
    const fire = nearestFire(86);
    if (!fire) return 0;
    if (inv.wood <= 0) { say('No wood to feed the fire.'); return EV.denied; }
    inv.wood -= 1;
    fire.fuel = Math.min(FIRE.fuelSeconds + 40, fire.fuel + FIRE.refuelWood);
    addFloater(fire.x, fire.y - 30, '+ wood on the fire', '#f2a541');
    return EV.build;
  }

  // ---- per-frame update -------------------------------------------------

  function updateClock(dt) {
    let events = 0;
    const before = clock.phase;
    clock.cycle += dt / DAY_LENGTH;
    if (clock.cycle >= 1) {
      clock.cycle -= 1;
      clock.day += 1;
      score += 150;
      clock.weather = random.chance(0.34) ? 'rain' : random.chance(0.24) ? 'fog' : 'clear';
      say(`Day ${clock.day} in the Hollow. ${clock.weather === 'rain' ? 'Rain coming — the cold will bite harder.' : clock.weather === 'fog' ? 'Fog hangs low between the pines.' : 'A clear sky, for now.'}`);
      // The hollow restocks a little each dawn.
      if (creatures.filter((c) => c.kind === 'boar' && !c.dead).length < COUNTS.boars) {
        spawnBoar(random.range(120, WORLD.width - 120), random.range(120, WORLD.height - 120));
      }
    }
    clock.phase = phaseAt(clock.cycle);
    if (clock.phase !== before) {
      if (clock.phase === 'dusk') say('Dusk. Chop, build, and light a fire before dark.');
      if (clock.phase === 'night') { say('Night falls. The wolves are hungry.'); events |= EV.nightfall; }
      if (clock.phase === 'dawn') { say('You made it through the night.'); events |= EV.dawn; }
      if (clock.phase === 'day' && before === 'dawn') events |= 0;
    }
    return events;
  }

  function updateSurvival(dt, sprinting) {
    let events = 0;
    player.hunger -= (STATS.hungerPerSecond + (sprinting ? STATS.hungerSprintExtra : 0)) * dt;
    player.hunger = clamp(player.hunger, 0, STATS.max);

    const phase = clock.phase;
    const nearFire = nearestFire(FIRE.radius) !== null;
    if (nearFire) {
      player.warmth += STATS.warmthFireRegen * dt;
    } else if (phase === 'night' || phase === 'dusk') {
      let drain = STATS.warmthNightPerSecond * (phase === 'dusk' ? 0.45 : 1);
      if (clock.weather === 'rain') drain *= STATS.warmthRainMultiplier;
      player.warmth -= drain * dt;
    } else if (clock.weather === 'rain') {
      player.warmth -= STATS.warmthNightPerSecond * 0.4 * dt;
    } else {
      player.warmth += STATS.warmthDayRegen * dt;
    }
    player.warmth = clamp(player.warmth, 0, STATS.max);

    if ((player.hunger <= 0 || player.warmth <= 0) && !player.dead) {
      player.health -= STATS.starvePerSecond * dt;
      if (player.health <= 0) {
        player.health = 0;
        player.dead = true;
        events |= EV.death;
      }
    }
    return events;
  }

  function updateCreatures(dt) {
    let events = 0;
    const phase = clock.phase;
    const isNight = phase === 'night';

    // Wolves arrive with the dark, more of them each night.
    if (isNight) {
      wolfTimer -= dt;
      const wolfCount = creatures.filter((c) => c.kind === 'wolf' && !c.dead).length;
      const wanted = Math.min(2 + clock.day, 6);
      if (wolfTimer <= 0 && wolfCount < wanted) {
        wolfTimer = random.range(5, 9);
        const a = random.range(0, 6.28);
        const r = random.range(430, 560);
        spawnWolf(clamp(player.x + Math.cos(a) * r, 40, WORLD.width - 40), clamp(player.y + Math.sin(a) * r, 40, WORLD.height - 40));
        events |= EV.growl;
      }
    }
    growlTimer -= dt;
    if (isNight && growlTimer <= 0) { growlTimer = random.range(9, 16); events |= EV.growl; }

    for (const c of creatures) {
      if (c.dead) continue;
      c.flash = Math.max(0, c.flash - dt);
      if (c.trapped > 0) {
        c.trapped -= dt;
        continue;
      }
      // Snares bite anything that wanders in.
      for (const b of buildings) {
        if (b.kind === 'snare' && b.armed && distance(c.x, c.y, b.x, b.y) < 20) {
          b.armed = false;
          b.hp = 0;
          c.hp -= 34;
          c.trapped = 1.6;
          burst(b.x, b.y, '#c9b083', 8, 80);
          if (c.hp <= 0) {
            c.dead = true;
            stats.kills += 1;
            score += 25;
            inv.rawMeat += 2;
            addFloater(c.x, c.y - 18, 'Snared! +2 raw meat', '#e8b4a0');
            events |= c.kind === 'wolf' ? EV.wolfDie : EV.boarDie;
          } else {
            addFloater(c.x, c.y - 18, 'Caught in a snare!', '#e8b4a0');
            events |= EV.wolfHit;
          }
          break;
        }
      }
      if (c.dead) continue;

      const d = distance(c.x, c.y, player.x, player.y);
      let moveX = 0;
      let moveY = 0;
      let speed = 0;

      if (c.kind === 'boar') {
        c.wanderTimer -= dt;
        if (c.fleeTimer > 0) {
          c.fleeTimer -= dt;
          moveX = (c.x - player.x) / Math.max(1, d);
          moveY = (c.y - player.y) / Math.max(1, d);
          speed = BOAR.fleeSpeed;
        } else {
          if (c.wanderTimer <= 0) { c.wanderTimer = random.range(1.5, 4); c.angle = random.range(0, 6.28); }
          moveX = Math.cos(c.angle);
          moveY = Math.sin(c.angle);
          speed = BOAR.speed * 0.55;
        }
      } else {
        // Wolf: hunt the player, but never cross a lit fire's ring —
        // unless the player is standing inside it, then it chews walls instead.
        const fire = nearestFire(FIRE.wolfKeepOut + 26);
        const playerSheltered = fire !== null && distance(player.x, player.y, fire.x, fire.y) < FIRE.wolfKeepOut;
        if (d < WOLF.senseRange || isNight) {
          moveX = (player.x - c.x) / Math.max(1, d);
          moveY = (player.y - c.y) / Math.max(1, d);
          speed = WOLF.speed + (isNight ? WOLF.nightSpeedBonus : 0);
          if (playerSheltered && distance(c.x, c.y, fire.x, fire.y) < FIRE.wolfKeepOut + 12) {
            moveX = -moveX; moveY = -moveY; speed = WOLF.speed * 0.5;
          }
        } else {
          c.wanderTimer -= dt;
          if (c.wanderTimer <= 0) { c.wanderTimer = random.range(2, 5); c.angle = random.range(0, 6.28); }
          moveX = Math.cos(c.angle);
          moveY = Math.sin(c.angle);
          speed = WOLF.speed * 0.4;
        }
        c.biteTimer -= dt;
        if (d < c.radius + player.radius + 6 && c.biteTimer <= 0 && !playerSheltered) {
          c.biteTimer = WOLF.biteCooldown;
          events |= damagePlayer(WOLF.biteDamage);
          addFloater(player.x, player.y - 30, `Wolf bite! −${WOLF.biteDamage}`, '#e06c5a');
        }
        // Wolves chew through walls that block their path.
        const wall = solidAt(c.x + moveX * 26, c.y + moveY * 26, true);
        if (wall && d < 300) {
          wall.hp -= 22 * dt;
          if (wall.hp <= 0) burst(wall.x, wall.y, '#a5834f', 10, 90);
        }
      }

      let nx = c.x + moveX * speed * dt;
      let ny = c.y + moveY * speed * dt;
      if (!solidAt(nx, ny, true)) c.x = clamp(nx, 24, WORLD.width - 24);
      if (!solidAt(c.x, ny, true)) c.y = clamp(ny, 24, WORLD.height - 24);
      if (speed > 0) c.angle = Math.atan2(moveY, moveX);
    }
    // Clear out the dead and the burned-out.
    for (let i = creatures.length - 1; i >= 0; i -= 1) if (creatures[i].dead) creatures.splice(i, 1);
    for (let i = buildings.length - 1; i >= 0; i -= 1) if (buildings[i].hp <= 0) buildings.splice(i, 1);
    return events;
  }

  function step(dt, move, sprinting) {
    if (player.dead) return 0;
    let events = 0;
    events |= updateClock(dt);
    if (messageTimer > 0) messageTimer -= dt;

    // Movement, with tree trunks and walls as obstacles.
    const len = Math.hypot(move.x, move.y);
    if (len > 0) {
      const speed = sprinting && player.hunger > 4 ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
      const vx = (move.x / len) * speed * dt;
      const vy = (move.y / len) * speed * dt;
      player.faceX = move.x / len;
      player.faceY = move.y / len;
      const blocked = (x, y) => {
        if (solidAt(x, y, false)) return true;
        for (const n of nodes) {
          if (n.gone || n.kind === NODE_BUSH) continue;
          if (distance(x, y, n.x, n.y) < n.radius * 0.62 + player.radius * 0.6) return true;
        }
        return false;
      };
      if (!blocked(player.x + vx, player.y)) player.x += vx;
      if (!blocked(player.x, player.y + vy)) player.y += vy;
      player.x = clamp(player.x, 22, WORLD.width - 22);
      player.y = clamp(player.y, 22, WORLD.height - 22);
      player.walkCycle += dt * (sprinting ? 11 : 8);
    }
    player.swingTimer = Math.max(0, player.swingTimer - dt);
    player.swingAnim = Math.max(0, player.swingAnim - dt);
    player.hurtTimer = Math.max(0, player.hurtTimer - dt);

    events |= updateSurvival(dt, sprinting && len > 0);
    events |= updateCreatures(dt);

    // Campfires burn down; bushes regrow.
    for (const b of buildings) {
      if (b.kind === 'campfire' && b.fuel > 0) {
        b.fuel -= dt;
        if (random.chance(dt * 2.2)) {
          particles.push({ x: b.x + random.range(-7, 7), y: b.y - 6, vx: random.range(-6, 6), vy: random.range(-46, -26), life: random.range(0.4, 0.9), maxLife: 0.9, colour: random.pick(['#f2a541', '#e2703a', '#f7c65c']), size: random.range(1.6, 3.2) });
        }
      }
    }
    for (const n of nodes) {
      if (n.kind === NODE_BUSH && n.berries <= 0) {
        n.regrow -= dt;
        if (n.regrow <= 0) n.berries = 3;
      }
    }
    for (let i = floaters.length - 1; i >= 0; i -= 1) {
      floaters[i].life -= dt;
      floaters[i].y -= 22 * dt;
      if (floaters[i].life <= 0) floaters.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    return events;
  }

  scatterDecor();
  placeNodes();
  placeBoars();
  say('Day 1. Gather wood and stone before dusk — you will want a fire.');

  return {
    player, inv, stats, nodes, creatures, buildings, floaters, particles, decor, clock,
    get score() { return score; },
    get message() { return messageTimer > 0 ? message : ''; },
    step, swing, gatherByHand, eatBest, cookAtFire, build, stokeFire,
    nearestNode, nearestFire, canAfford,
    addScore(n) { score += n; },
    // Helpers the screenshot scenes use to stage a believable moment.
    stage: {
      setCycle(v) { clock.cycle = v; clock.phase = phaseAt(v); },
      setWeather(w) { clock.weather = w; },
      give(item, n) { inv[item] += n; },
      setStat(name, v) { player[name] = v; },
      placeBuilding(kind, x, y) {
        const b = { kind, x, y, hp: 60, maxHp: 60 };
        if (kind === 'campfire') { b.hp = 999; b.maxHp = 999; b.fuel = FIRE.fuelSeconds; }
        if (kind === 'snare') b.armed = true;
        buildings.push(b);
        return b;
      },
      addWolf(x, y) { return spawnWolf(x, y); },
      addBoar(x, y) { return spawnBoar(x, y); },
      setDay(n) { clock.day = n; },
      setScore(n) { score = n; },
      face(x, y) { player.faceX = x; player.faceY = y; },
      movePlayer(x, y) { player.x = x; player.y = y; },
      say,
    },
  };
}
