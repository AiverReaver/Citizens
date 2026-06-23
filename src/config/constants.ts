// Central tunables for STUCK. Tweak the "feel" here without hunting through code.
// This build is a vertical endless runner: the Citizen auto-runs UP a road, the
// camera trails behind (Subway-Surfers style), and each term ends at a voting booth.

export const GAME = {
  width: 960,
  height: 540,
  bgColor: 0x0e0e12,
} as const;

// The road the Citizen runs along. Centered horizontally; the player steers
// freely left/right within it. EMP pressure leans from the right, CJP from the left.
export const ROAD = {
  centerX: GAME.width / 2, // 480
  width: 520,
  get left() {
    return this.centerX - this.width / 2; // 220
  },
  get right() {
    return this.centerX + this.width / 2; // 740
  },
} as const;

// The camera advances forward on its own (independent of the player), so the
// world keeps barreling on even when a pothole slows the Citizen. The player
// starts around playerScreenY and moves freely within the view.
export const CAMERA = {
  playerScreenY: 0.72,
  scrollSpeed: 195, // world forward pace (px/s)
} as const;

export const COLORS = {
  citizen: 0xf5f5f5,
  citizenDodge: 0x6cf0c2,
  citizenSlow: 0x8a6d3b,
  truth: 0xffd23f,
  emp: 0xff4d4d, // Eternal Mandate Party — red, leans from the RIGHT
  cjp: 0xff9f1c, // Cockroach Janta Party — orange, leans from the LEFT
  road: 0x16161e,
  roadEdge: 0x2a2a36,
  laneMark: 0x232330,
  pothole: 0x050509,
  booth: 0x4fc3f7,
  // Meter colors
  livelihood: 0x4fc3f7,
  sanity: 0xab7dff,
  hope: 0x7bd88f,
  vote: 0xffd23f,
} as const;

export const PLAYER = {
  radius: 12,
  moveSpeed: 330, // free 2D movement speed (must exceed CAMERA.scrollSpeed to gain ground)
  dodgeSpeed: 620, // dash speed (in the current movement direction)
  dodgeDurationMs: 170,
  dodgeIFramesMs: 280,
  dodgeCooldownMs: 950,
  dodgeCost: 4, // Livelihood spent per dodge — immunity isn't free
  edgePadY: 30, // keep the Citizen this far from the top/bottom of the view
} as const;

export const METERS = {
  max: 100,
  start: 100,
  passiveDrainPerSec: 0.5, // slow erosion just from existing
} as const;

// Which meter each side erodes, and how hard a hit lands.
export const DAMAGE = {
  emp: { meter: "sanity", amount: 16 } as const, // surveillance/raids fray your nerves
  cjp: { meter: "hope", amount: 16 } as const, // broken promises crush hope
  // passive drain hits livelihood the most so all three stay in play
  passiveLivelihoodMult: 2.2,
} as const;

// The parties fire at each other across the road; the Citizen is stuck in the
// crossfire. Shots launch in your general direction, then home in as they get
// close — and the lower your Sanity, the harder they fixate on you.
export const SPAWN = {
  spawnAhead: 60, // px above the camera top to place Truth pickups
} as const;

export const PROJECTILE = {
  fireIntervalMs: 720, // base time between volleys (per side)
  dominantMult: 0.6, // dominant side fires this much more often
  burstMin: 1, // shots per volley — randomized for chaos
  burstMax: 3,
  speed: 230, // initial travel speed
  size: 16,
  spreadDeg: 22, // launch spread around the aim line
  towardUs: 0.38, // 0 = pure party-vs-party crossfire, 1 = aimed straight at you
  fromTopChance: 0.18, // a few shots rain from ahead, straight at the Citizen
  attractRadius: 250, // within this distance the shot starts curving toward you
  baseTurn: 2.4, // homing strength at full Sanity
  sanityBoost: 6.0, // extra homing strength added as Sanity hits zero
  maxSpeed: 360, // homing can speed shots up, capped here
} as const;

// "Keep your head" — hold to slow the world to a crawl while the Citizen stays
// responsive (bullet-time). Burns Sanity, which also makes the crossfire home
// in harder afterward: a real risk/reward. Fuel meter is configurable.
export const SLOWMO = {
  fuelMeter: "sanity" as const, // which meter pays for it
  scale: 0.4, // world runs at 40% speed while held
  drainPerSec: 26, // fuel drained per real second while held
  minToActivate: 6, // need at least this much fuel to start
} as const;

// Potholes pock the road (Indian-roads chaos). Hit one and the Citizen bogs
// down — slowed for a moment, making the crossfire harder to dodge.
export const POTHOLE = {
  spawnIntervalMs: 1300,
  minSize: 42,
  maxSize: 74,
  slowFactor: 0.45, // run/steer speed multiplier while bogged down
  slowMs: 650, // how long the slow lingers after touching one
} as const;

export const TRUTH = {
  spawnIntervalMs: 1400,
  size: 14,
  perPickup: 1,
  neededForVote: 6, // pickups to fully charge a Vote (cosmetic bonus; booth always casts)
} as const;

// A term is a stretch of road ending at a voting booth. Fixed speed, so each
// term covers the same distance.
export const TERM = {
  distance: 3600, // world px from one booth to the next
  cardHoldMs: 2600, // how long the "Nothing changes" card sits before running resumes
  boothHeight: 70,
} as const;
