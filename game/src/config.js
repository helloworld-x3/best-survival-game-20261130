// Emberhollow tuning: world size, day length, survival drain rates, costs.
// Every number the game balances on lives here so the rest of the code
// reads as rules, not magic numbers.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1800 };

// One full day, in seconds, split into phases by fraction of the cycle.
export const DAY_LENGTH = 170;
export const PHASES = {
  dayEnd: 0.52,    // bright gathering time
  duskEnd: 0.66,   // light fades, build and light fires
  nightEnd: 0.93,  // wolves hunt, cold bites
  // the rest is dawn
};

export const PLAYER = {
  radius: 14,
  walkSpeed: 168,
  sprintSpeed: 258,
  swingCooldown: 0.34,
  swingRange: 58,
  swingDamage: 12,
  spearDamage: 30,
  reach: 64, // how close you must be to press E and gather by hand
};

export const STATS = {
  max: 100,
  hungerPerSecond: 100 / 260,       // a full belly lasts about four minutes
  hungerSprintExtra: 100 / 300,
  warmthNightPerSecond: 100 / 150,  // an unprotected night nearly empties it
  warmthRainMultiplier: 1.7,
  warmthDayRegen: 2.2,              // sunshine warms you slowly
  warmthFireRegen: 26,              // standing by a fire warms you fast
  starvePerSecond: 4.5,             // health loss while hunger or warmth is 0
  eatBerry: 13,
  eatRawMeat: 20,
  eatCookedMeat: 46,
  rawMeatRisk: 0.3,                 // chance raw meat makes you sick
  rawMeatSickDamage: 7,
  healCookedMeat: 6,
};

export const COSTS = {
  campfire: { wood: 5, stone: 3 },
  wall: { wood: 4 },
  snare: { wood: 3, stone: 1 },
  spear: { wood: 3, stone: 2 },
};

export const FIRE = {
  radius: 118,       // warmth and light reach
  wolfKeepOut: 104,  // wolves will not cross this ring while it burns
  fuelSeconds: 95,   // one campfire burns this long before it dies to embers
  refuelWood: 45,    // seconds of burn one wood buys back
};

export const WOLF = {
  radius: 15,
  speed: 118,
  nightSpeedBonus: 16,
  health: 46,
  biteDamage: 9,
  biteCooldown: 0.95,
  senseRange: 430,
};

export const BOAR = {
  radius: 15,
  speed: 62,
  fleeSpeed: 148,
  health: 30,
};

export const COUNTS = {
  trees: 88,
  rocks: 34,
  bushes: 26,
  boars: 5,
};
