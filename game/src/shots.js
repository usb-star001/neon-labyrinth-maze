// Screenshot staging: ?shot=title|play|late|complete (see shots.json) builds that
// scene by actually simulating a run — walking the real paths, collecting the real
// keys and gems, opening the real doors — then freezes it for the camera. The play
// scenes show the maze, the exit, the half-filled minimap and the running timer
// exactly as a player mid-run would see them.
import { STEP } from './config.js';
import { bfsPath, blockedSet } from './maze.js';
import {
  SCREEN_COMPLETE, SCREEN_PLAY, SCREEN_TITLE,
} from './render.js';

function avoidSet(world) {
  const blocked = blockedSet(world.level);
  for (const trap of world.level.traps) {
    if (trap.type === 'rift') blocked.add(`${trap.x},${trap.y}`);
  }
  return blocked;
}

function route(world, target) {
  const from = { x: Math.floor(world.player.x), y: Math.floor(world.player.y) };
  return bfsPath(world.level, from, target, avoidSet(world))
    || bfsPath(world.level, from, target, blockedSet(world.level));
}

function followPath(world, target, maxSteps) {
  for (let stepCount = 0; stepCount < maxSteps; stepCount += 1) {
    const player = world.player;
    const from = { x: Math.floor(player.x), y: Math.floor(player.y) };
    if (from.x === target.x && from.y === target.y) return true;
    const path = route(world, target);
    if (!path || path.length < 2) return false;
    const next = path[1];
    const dx = next.x + 0.5 - player.x;
    const dy = next.y + 0.5 - player.y;
    const len = Math.hypot(dx, dy) || 1;
    world.step(STEP, { dx: dx / len, dy: dy / len });
    if (world.state !== 'playing') return true;
  }
  return false;
}

/** Play like a person would: reachable key, then a reachable door, repeat. */
function playTowardExit(world, keyRuns, exitSteps) {
  for (let i = 0; i < keyRuns; i += 1) {
    const keyItem = world.level.keys.find((k) => !k.taken && route(world, k));
    if (keyItem) {
      followPath(world, { x: keyItem.x, y: keyItem.y }, 4000);
      continue;
    }
    if (world.keysHeld > 0) {
      const door = world.level.doors.find((d) => !d.open && route(world, d));
      if (door) followPath(world, { x: door.x, y: door.y }, 4000);
    }
  }
  // Head for the exit, opening doors on the way when the route is barred.
  let remaining = exitSteps;
  while (remaining > 0 && world.state === 'playing') {
    if (route(world, world.level.exit)) {
      followPath(world, world.level.exit, remaining);
      break;
    }
    const keyItem = world.level.keys.find((k) => !k.taken && route(world, k));
    if (keyItem) {
      followPath(world, { x: keyItem.x, y: keyItem.y }, 4000);
      continue;
    }
    const door = world.level.doors.find((d) => !d.open && route(world, d));
    if (door && world.keysHeld > 0) {
      followPath(world, { x: door.x, y: door.y }, 4000);
      continue;
    }
    break;
  }
}

/** Simulate a budgeted run: chase reachable keys, open doors, head for the exit. */
function simulate(world, totalSteps) {
  for (let i = 0; i < totalSteps && world.state === 'playing'; i += 1) {
    const keyItem = world.level.keys.find((k) => !k.taken && route(world, k));
    let target = keyItem || null;
    if (!target && world.keysHeld > 0) {
      target = world.level.doors.find((d) => !d.open && route(world, d)) || null;
    }
    if (!target) target = world.level.exit;
    const path = route(world, target);
    if (!path || path.length < 2) {
      world.step(STEP, { dx: 0, dy: 0 });
      continue;
    }
    const next = path[1];
    const dx = next.x + 0.5 - world.player.x;
    const dy = next.y + 0.5 - world.player.y;
    const len = Math.hypot(dx, dy) || 1;
    world.step(STEP, { dx: dx / len, dy: dy / len });
  }
}

function stagePlay(world, levelIndex, totalSteps) {
  world.startLevel(levelIndex);
  world.player.invulnerable = 9999;
  simulate(world, totalSteps);
  // A few idle steps so hunters settle into threatening positions near the player.
  for (let i = 0; i < 60; i += 1) world.step(STEP, { dx: 0, dy: 0 });
  world.player.invulnerable = 0;
  world.hearts = 3;
  world.damageTaken = 0;
  world.trapDamage = 0;
}

export function stageShot(name, world, view) {
  view.menuIndex = 0;
  if (name === 'play') {
    stagePlay(world, 7, 1050);
    view.screen = SCREEN_PLAY;
  } else if (name === 'late') {
    stagePlay(world, 19, 1700);
    view.screen = SCREEN_PLAY;
  } else if (name === 'complete') {
    world.startLevel(2);
    world.player.invulnerable = 9999;
    playTowardExit(world, 6, 6000);
    world.player.invulnerable = 0;
    view.screen = SCREEN_COMPLETE;
    view.newAchievements = ['First Exit'];
    view.save.campaignScore = world.result ? world.result.score : 0;
  } else {
    world.startLevel(0);
    view.screen = SCREEN_TITLE;
  }
  return view;
}
