// Neon Labyrinth — every tuning number, world palette and content count in one place.
// Content, exactly as shipped: 24 levels, 4 worlds, 6 hunter types, 5 trap types,
// 8 power-ups, 12 achievements. Mazes grow from 15x11 to 31x23 tiles.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const SAVE_KEY = 'neon-labyrinth.save.v1';

export const COUNTS = {
  levels: 24,
  worlds: 4,
  hunters: 6,
  traps: 5,
  powerups: 8,
  achievements: 12,
};

export const WORLDS = [
  {
    name: 'Verdant Ruins',
    tagline: 'Moss, stone and sleeping thorns',
    wall: '#1f6f4a', wallTop: '#35a06b', floor: '#0d2419', floorAlt: '#102b1e',
    glow: '#7dffb0', accent: '#ffd94d', fog: 'rgba(4,18,10,0.55)', darkness: 0.25,
    scale: [0, 2, 4, 7, 9], tempo: 112, baseNote: 220,
  },
  {
    name: 'Ember Foundry',
    tagline: 'Iron halls over rivers of fire',
    wall: '#7a2d16', wallTop: '#c85a2a', floor: '#241009', floorAlt: '#2c140a',
    glow: '#ffb347', accent: '#ffe066', fog: 'rgba(20,6,2,0.6)', darkness: 0.4,
    scale: [0, 3, 5, 7, 10], tempo: 124, baseNote: 196,
  },
  {
    name: 'Frost Vault',
    tagline: 'Ice mirrors and frozen bells',
    wall: '#1d4e7a', wallTop: '#3f8fd2', floor: '#081a2b', floorAlt: '#0b2138',
    glow: '#8fe3ff', accent: '#ffffff', fog: 'rgba(2,10,22,0.6)', darkness: 0.45,
    scale: [0, 2, 3, 7, 9], tempo: 104, baseNote: 262,
  },
  {
    name: 'Void Nexus',
    tagline: 'Where the labyrinth dreams back',
    wall: '#4b1d7a', wallTop: '#8a3fd2', floor: '#150826', floorAlt: '#1b0c33',
    glow: '#ff7df9', accent: '#7dffea', fog: 'rgba(8,2,20,0.65)', darkness: 0.55,
    scale: [0, 1, 5, 7, 8], tempo: 132, baseNote: 175,
  },
];

// One row per level: maze size, locked doors (each needs its own key), the hunter
// roster that stalks it, trap and gem density, and the par time for the speed star.
export const LEVELS = [
  { cols: 15, rows: 11, doors: 1, hunters: ['wanderer'], traps: 2, gems: 6, powerups: 1, par: 35 },
  { cols: 17, rows: 11, doors: 1, hunters: ['wanderer', 'wanderer'], traps: 3, gems: 7, powerups: 1, par: 55 },
  { cols: 17, rows: 13, doors: 1, hunters: ['chaser'], traps: 4, gems: 8, powerups: 2, par: 45 },
  { cols: 19, rows: 13, doors: 2, hunters: ['chaser', 'wanderer'], traps: 5, gems: 9, powerups: 2, par: 85 },
  { cols: 19, rows: 15, doors: 2, hunters: ['chaser', 'patroller'], traps: 6, gems: 10, powerups: 2, par: 75 },
  { cols: 21, rows: 15, doors: 2, hunters: ['chaser', 'patroller', 'wanderer'], traps: 7, gems: 11, powerups: 2, par: 55 },
  { cols: 21, rows: 15, doors: 2, hunters: ['patroller', 'dasher'], traps: 8, gems: 11, powerups: 2, par: 60 },
  { cols: 21, rows: 17, doors: 2, hunters: ['dasher', 'chaser'], traps: 9, gems: 12, powerups: 3, par: 65 },
  { cols: 23, rows: 17, doors: 3, hunters: ['dasher', 'patroller', 'wanderer'], traps: 10, gems: 13, powerups: 3, par: 70 },
  { cols: 23, rows: 17, doors: 3, hunters: ['chaser', 'dasher', 'patroller'], traps: 11, gems: 13, powerups: 3, par: 50 },
  { cols: 25, rows: 17, doors: 3, hunters: ['ambusher', 'dasher'], traps: 12, gems: 14, powerups: 3, par: 95 },
  { cols: 25, rows: 19, doors: 3, hunters: ['ambusher', 'chaser', 'patroller'], traps: 13, gems: 15, powerups: 3, par: 105 },
  { cols: 25, rows: 19, doors: 3, hunters: ['ambusher', 'patroller', 'wanderer'], traps: 14, gems: 15, powerups: 3, par: 120 },
  { cols: 25, rows: 19, doors: 3, hunters: ['chaser', 'ambusher', 'dasher'], traps: 15, gems: 16, powerups: 3, par: 155 },
  { cols: 27, rows: 19, doors: 3, hunters: ['patroller', 'ambusher', 'chaser'], traps: 16, gems: 16, powerups: 4, par: 105 },
  { cols: 27, rows: 21, doors: 3, hunters: ['dasher', 'ambusher', 'patroller', 'wanderer'], traps: 17, gems: 17, powerups: 4, par: 130 },
  { cols: 27, rows: 21, doors: 3, hunters: ['guardian', 'chaser', 'ambusher'], traps: 18, gems: 18, powerups: 4, par: 90 },
  { cols: 29, rows: 21, doors: 3, hunters: ['guardian', 'dasher', 'patroller', 'chaser'], traps: 19, gems: 19, powerups: 4, par: 70 },
  { cols: 29, rows: 21, doors: 3, hunters: ['guardian', 'ambusher', 'dasher'], traps: 20, gems: 19, powerups: 4, par: 110 },
  { cols: 29, rows: 23, doors: 3, hunters: ['guardian', 'chaser', 'ambusher', 'patroller'], traps: 21, gems: 20, powerups: 4, par: 95 },
  { cols: 31, rows: 23, doors: 3, hunters: ['dasher', 'guardian', 'ambusher', 'chaser'], traps: 22, gems: 21, powerups: 5, par: 80 },
  { cols: 31, rows: 23, doors: 3, hunters: ['guardian', 'patroller', 'dasher', 'ambusher', 'wanderer'], traps: 23, gems: 22, powerups: 5, par: 80 },
  { cols: 31, rows: 23, doors: 3, hunters: ['chaser', 'guardian', 'ambusher', 'dasher', 'patroller'], traps: 24, gems: 23, powerups: 5, par: 135 },
  { cols: 31, rows: 23, doors: 3, hunters: ['guardian', 'ambusher', 'dasher', 'chaser', 'patroller', 'wanderer'], traps: 26, gems: 24, powerups: 5, par: 90 },
];

export const HUNTER_INFO = {
  wanderer: { name: 'Wanderer', color: '#b8c4d6', speed: 1.7, blurb: 'Drifts the halls at random. Slow, but it is always somewhere.' },
  chaser: { name: 'Chaser', color: '#ff5d5d', speed: 2.2, blurb: 'Knows the shortest path to you and takes it.' },
  ambusher: { name: 'Ambusher', color: '#ff9f43', speed: 2.3, blurb: 'Cuts toward where you are heading, not where you are.' },
  patroller: { name: 'Patroller', color: '#f2c94c', speed: 2.0, blurb: 'Walks a beat between far corners, then lunges when close.' },
  dasher: { name: 'Dasher', color: '#ff7df9', speed: 1.9, blurb: 'Prowls slowly, then bursts down straight corridors.' },
  guardian: { name: 'Guardian', color: '#7dffea', speed: 2.1, blurb: 'Haunts the exit and the keys. Fastest when you near its charge.' },
};

export const TRAP_INFO = {
  spikes: { name: 'Spike bed', blurb: 'Rises and falls on a rhythm. Cross while it sleeps.' },
  dart: { name: 'Dart turret', blurb: 'Fires down its corridor when you step into its line.' },
  mine: { name: 'Ember mine', blurb: 'Blinks faster as you near. One step too close sets it off.' },
  ice: { name: 'Ice slick', blurb: 'You slide until a wall stops you. Aim before you step on.' },
  rift: { name: 'Void rift', blurb: 'Throws you to its twin rift across the maze.' },
};

export const POWERUP_INFO = {
  speed: { name: 'Speed Boots', color: '#7dffb0', seconds: 8, blurb: '+45% speed for 8 seconds.' },
  shield: { name: 'Aegis Shield', color: '#8fe3ff', seconds: 0, blurb: 'Blocks the next hit completely.' },
  ghost: { name: 'Ghost Veil', color: '#d6c9ff', seconds: 6, blurb: 'Hunters and traps cannot touch you for 6 seconds.' },
  compass: { name: 'Star Compass', color: '#ffd94d', seconds: 10, blurb: 'Reveals the whole map and points to the exit for 10 seconds.' },
  freeze: { name: 'Time Freeze', color: '#a8f0ff', seconds: 4, blurb: 'Every hunter stops for 4 seconds.' },
  magnet: { name: 'Gem Magnet', color: '#ff9fd6', seconds: 10, blurb: 'Nearby gems fly to you for 10 seconds.' },
  heart: { name: 'Heart Bloom', color: '#ff6b9d', seconds: 0, blurb: 'Restores one heart at once.' },
  burst: { name: 'Nova Burst', color: '#ffe066', seconds: 0, blurb: 'Stuns every hunter and clears mines around you.' },
};

export const ACHIEVEMENTS = [
  { id: 'first-exit', name: 'First Exit', blurb: 'Finish any level.' },
  { id: 'speedrunner', name: 'Speedrunner', blurb: 'Finish a level under its par time.' },
  { id: 'flawless', name: 'Flawless', blurb: 'Finish a level taking no damage.' },
  { id: 'gem-hoarder', name: 'Gem Hoarder', blurb: 'Collect every gem in a level.' },
  { id: 'keymaster', name: 'Keymaster', blurb: 'Open 10 locked doors in total.' },
  { id: 'explorer', name: 'Explorer', blurb: 'Reveal 90% of one maze map.' },
  { id: 'survivor', name: 'Survivor', blurb: 'Finish a level with one heart left.' },
  { id: 'trap-dodger', name: 'Trap Dodger', blurb: 'Finish a level with 5+ traps and no trap damage.' },
  { id: 'power-player', name: 'Power Player', blurb: 'Use 5 different power-ups in one level.' },
  { id: 'world-tour', name: 'World Tour', blurb: 'Reach the Void Nexus, the fourth world.' },
  { id: 'star-collector', name: 'Star Collector', blurb: 'Earn 36 stars in total.' },
  { id: 'labyrinth-master', name: 'Labyrinth Master', blurb: 'Finish level 24, the heart of the Nexus.' },
];

export const PLAYER = { radius: 0.32, speed: 3.4, hearts: 3, invulnerable: 1.2 };
export const SCORE = { gem: 50, key: 100, door: 75, timeBonusPerSecond: 10, flawlessBonus: 200, starBonus: 150 };
export const REVEAL_RADIUS = 3;

export function worldOf(levelIndex) {
  return Math.floor(levelIndex / 6);
}

export function levelName(levelIndex) {
  const world = WORLDS[worldOf(levelIndex)];
  return `${world.name} ${levelIndex % 6 + 1}`;
}
