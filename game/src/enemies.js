// The six hunters. Each one moves tile to tile along a breadth-first path, but each
// chooses its target differently: the Wanderer drifts, the Chaser takes the shortest
// route to you, the Ambusher cuts to where you are heading, the Patroller walks a
// beat and lunges when close, the Dasher bursts down straight corridors, and the
// Guardian haunts the exit and the keys. Closed doors block every hunter, so a locked
// door is also a shield until you open it.
import { HUNTER_INFO } from './config.js';
import { FLOOR, bfsPath, tileAt } from './maze.js';

export function createHunter(type, spawn, level, random) {
  const info = HUNTER_INFO[type];
  return {
    type,
    x: spawn.x + 0.5,
    y: spawn.y + 0.5,
    home: { x: spawn.x, y: spawn.y },
    speed: info.speed,
    path: null,
    pathIndex: 0,
    repath: random() * 0.4,
    stun: 0,
    dashTime: 0,
    dashCooldown: 1 + random() * 2,
    patrolIndex: 0,
    patrolPoints: patrolPoints(level, spawn),
    phase: random() * Math.PI * 2,
    facing: 1,
  };
}

function patrolPoints(level, spawn) {
  const points = [{ x: spawn.x, y: spawn.y }];
  const corners = [
    { x: 1, y: 1 },
    { x: level.cols - 2, y: 1 },
    { x: 1, y: level.rows - 2 },
    { x: level.cols - 2, y: level.rows - 2 },
    { x: level.exit.x, y: level.exit.y },
  ];
  for (const corner of corners) {
    const spot = nearestFloor(level, corner.x, corner.y);
    if (spot && !points.some((p) => p.x === spot.x && p.y === spot.y)) points.push(spot);
  }
  return points;
}

export function nearestFloor(level, x, y) {
  if (tileAt(level, x, y) === FLOOR) return { x, y };
  for (let radius = 1; radius <= 4; radius += 1) {
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (tileAt(level, x + dx, y + dy) === FLOOR) return { x: x + dx, y: y + dy };
      }
    }
  }
  return null;
}

function tileOf(hunter) {
  return { x: Math.floor(hunter.x), y: Math.floor(hunter.y) };
}

function setPath(hunter, level, target, blocked) {
  if (!target) {
    hunter.path = null;
    return;
  }
  hunter.path = bfsPath(level, tileOf(hunter), target, blocked);
  hunter.pathIndex = hunter.path && hunter.path.length > 1 ? 1 : 0;
}

function corridorClear(level, blocked, from, to) {
  if (from.x !== to.x && from.y !== to.y) return false;
  const dx = Math.sign(to.x - from.x);
  const dy = Math.sign(to.y - from.y);
  let x = from.x;
  let y = from.y;
  while (x !== to.x || y !== to.y) {
    x += dx;
    y += dy;
    if (tileAt(level, x, y) !== FLOOR) return false;
    if (blocked.has(`${x},${y}`)) return false;
  }
  return true;
}

function chooseTarget(hunter, ctx) {
  const { level, player, blocked, random } = ctx;
  const playerTile = { x: Math.floor(player.x), y: Math.floor(player.y) };
  const here = tileOf(hunter);
  switch (hunter.type) {
    case 'wanderer': {
      if (hunter.path && hunter.pathIndex < hunter.path.length) return null;
      for (let tries = 0; tries < 12; tries += 1) {
        const spot = nearestFloor(
          level,
          here.x + Math.floor(random() * 13) - 6,
          here.y + Math.floor(random() * 13) - 6,
        );
        if (spot && bfsPath(level, here, spot, blocked)) return spot;
      }
      return playerTile;
    }
    case 'chaser':
      return playerTile;
    case 'ambusher': {
      const ahead = nearestFloor(
        level,
        playerTile.x + player.faceX * 3,
        playerTile.y + player.faceY * 3,
      );
      if (ahead && bfsPath(level, here, ahead, blocked)) return ahead;
      return playerTile;
    }
    case 'patroller': {
      const near = Math.abs(here.x - playerTile.x) + Math.abs(here.y - playerTile.y) <= 4;
      if (near) return playerTile;
      if (!hunter.path || hunter.pathIndex >= hunter.path.length) {
        hunter.patrolIndex = (hunter.patrolIndex + 1) % hunter.patrolPoints.length;
      }
      return hunter.patrolPoints[hunter.patrolIndex];
    }
    case 'dasher': {
      const dist = Math.abs(here.x - playerTile.x) + Math.abs(here.y - playerTile.y);
      if (hunter.dashCooldown <= 0 && dist <= 7 && corridorClear(level, blocked, here, playerTile)) {
        hunter.dashTime = 0.9;
        hunter.dashCooldown = 2.6;
      }
      return playerTile;
    }
    case 'guardian': {
      const guardSpots = [{ x: level.exit.x, y: level.exit.y }];
      for (const keyItem of level.keys) if (!keyItem.taken) guardSpots.push({ x: keyItem.x, y: keyItem.y });
      let guard = guardSpots[0];
      let guardDist = Infinity;
      for (const spot of guardSpots) {
        const d = Math.abs(spot.x - playerTile.x) + Math.abs(spot.y - playerTile.y);
        if (d < guardDist) {
          guardDist = d;
          guard = spot;
        }
      }
      hunter.alarmed = guardDist <= 5;
      return hunter.alarmed ? playerTile : guard;
    }
    default:
      return playerTile;
  }
}

/** Advance one hunter by dt seconds. ctx: { level, player, blocked, random, frozen }. */
export function updateHunter(hunter, ctx, dt) {
  if (hunter.stun > 0) {
    hunter.stun = Math.max(0, hunter.stun - dt);
    return;
  }
  if (ctx.frozen) return;
  hunter.dashCooldown = Math.max(0, hunter.dashCooldown - dt);
  hunter.repath -= dt;
  const needsPath = !hunter.path || hunter.pathIndex >= hunter.path.length;
  if (hunter.repath <= 0 || needsPath) {
    hunter.repath = hunter.type === 'wanderer' ? 0.8 : 0.35;
    const target = chooseTarget(hunter, ctx);
    if (target) setPath(hunter, ctx.level, target, ctx.blocked);
  }
  if (!hunter.path || hunter.pathIndex >= hunter.path.length) return;
  let speed = hunter.speed;
  if (hunter.type === 'dasher' && hunter.dashTime > 0) {
    speed *= 2.6;
    hunter.dashTime -= dt;
  }
  if (hunter.type === 'guardian' && hunter.alarmed) speed *= 1.35;
  const waypoint = hunter.path[hunter.pathIndex];
  const tx = waypoint.x + 0.5;
  const ty = waypoint.y + 0.5;
  const dx = tx - hunter.x;
  const dy = ty - hunter.y;
  const distance = Math.hypot(dx, dy);
  const step = speed * dt;
  if (distance <= step) {
    hunter.x = tx;
    hunter.y = ty;
    hunter.pathIndex += 1;
  } else {
    hunter.x += (dx / distance) * step;
    hunter.y += (dy / distance) * step;
    if (Math.abs(dx) > 0.05) hunter.facing = dx > 0 ? 1 : -1;
  }
}
