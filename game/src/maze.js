// Maze building and route-finding. A level is carved by a recursive backtracker,
// lightly braided so a wrong turn can loop back instead of always dead-ending, then
// stocked: the exit at the farthest cell, doors on the shortest route with each key
// hidden in a branch reachable before its door (so every level is solvable by
// construction), gems in dead ends worth the detour, traps on corridors, power-ups
// off the main path, and hunters spawned far from the start.
import { shuffle } from './random.js';

export const WALL = 0;
export const FLOOR = 1;

const DIRS = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

export function tileAt(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return WALL;
  return maze.tiles[y * maze.cols + x];
}

function setTile(maze, x, y, value) {
  maze.tiles[y * maze.cols + x] = value;
}

function key(x, y) {
  return `${x},${y}`;
}

/** Breadth-first distances over floor tiles; `blocked` holds "x,y" tiles to avoid. */
export function bfsDistances(maze, from, blocked = null) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [from];
  dist[from.y * maze.cols + from.x] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    const d = dist[cell.y * maze.cols + cell.x];
    for (const dir of DIRS) {
      const nx = cell.x + dir.x;
      const ny = cell.y + dir.y;
      if (tileAt(maze, nx, ny) !== FLOOR) continue;
      if (blocked && blocked.has(key(nx, ny))) continue;
      if (dist[ny * maze.cols + nx] !== -1) continue;
      dist[ny * maze.cols + nx] = d + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

/** Shortest tile path from `from` to `to`, or null when there is none. */
export function bfsPath(maze, from, to, blocked = null) {
  const prev = new Map();
  const seen = new Set([key(from.x, from.y)]);
  const queue = [from];
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    if (cell.x === to.x && cell.y === to.y) {
      const path = [cell];
      let cursor = cell;
      while (prev.has(key(cursor.x, cursor.y))) {
        cursor = prev.get(key(cursor.x, cursor.y));
        path.push(cursor);
      }
      return path.reverse();
    }
    for (const dir of DIRS) {
      const nx = cell.x + dir.x;
      const ny = cell.y + dir.y;
      const id = key(nx, ny);
      if (seen.has(id) || tileAt(maze, nx, ny) !== FLOOR) continue;
      if (blocked && blocked.has(id) && !(nx === to.x && ny === to.y)) continue;
      seen.add(id);
      prev.set(id, cell);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

function carve(maze, random) {
  const visited = new Set([key(1, 1)]);
  const stack = [{ x: 1, y: 1 }];
  setTile(maze, 1, 1, FLOOR);
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRS) {
      const nx = cell.x + dir.x * 2;
      const ny = cell.y + dir.y * 2;
      if (nx < 1 || ny < 1 || nx >= maze.cols - 1 || ny >= maze.rows - 1) continue;
      if (!visited.has(key(nx, ny))) options.push({ x: nx, y: ny, wx: cell.x + dir.x, wy: cell.y + dir.y });
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = options[Math.floor(random() * options.length)];
    setTile(maze, next.wx, next.wy, FLOOR);
    setTile(maze, next.x, next.y, FLOOR);
    visited.add(key(next.x, next.y));
    stack.push({ x: next.x, y: next.y });
  }
  // Braid: knock out a few interior walls so routes can loop.
  const removable = [];
  for (let y = 1; y < maze.rows - 1; y += 1) {
    for (let x = 1; x < maze.cols - 1; x += 1) {
      if (tileAt(maze, x, y) !== WALL) continue;
      const horizontal = tileAt(maze, x - 1, y) === FLOOR && tileAt(maze, x + 1, y) === FLOOR;
      const vertical = tileAt(maze, x, y - 1) === FLOOR && tileAt(maze, x, y + 1) === FLOOR;
      if (horizontal || vertical) removable.push({ x, y });
    }
  }
  shuffle(random, removable);
  const loops = Math.floor(removable.length * 0.07);
  for (let i = 0; i < loops; i += 1) setTile(maze, removable[i].x, removable[i].y, FLOOR);
}

function floorsOf(maze) {
  const floors = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (tileAt(maze, x, y) === FLOOR) floors.push({ x, y });
    }
  }
  return floors;
}

function degree(maze, x, y) {
  let count = 0;
  for (const dir of DIRS) if (tileAt(maze, x + dir.x, y + dir.y) === FLOOR) count += 1;
  return count;
}

const TRAP_POOLS = [
  ['spikes', 'mine'],
  ['spikes', 'mine', 'dart'],
  ['ice', 'spikes', 'dart', 'mine'],
  ['spikes', 'dart', 'mine', 'ice', 'rift'],
];

const POWERUP_CYCLE = ['speed', 'shield', 'compass', 'heart', 'ghost', 'freeze', 'magnet', 'burst'];

export function generateLevel(levelIndex, spec, random) {
  const maze = {
    cols: spec.cols,
    rows: spec.rows,
    tiles: new Uint8Array(spec.cols * spec.rows),
  };
  carve(maze, random);
  const start = { x: 1, y: 1 };
  const fromStart = bfsDistances(maze, start);
  let exit = start;
  let best = -1;
  for (const cell of floorsOf(maze)) {
    const d = fromStart[cell.y * maze.cols + cell.x];
    if (d > best) {
      best = d;
      exit = cell;
    }
  }

  const used = new Set([key(start.x, start.y), key(exit.x, exit.y)]);
  const doors = [];
  const keys = [];
  const doorBlocked = new Set();

  for (let i = 0; i < spec.doors; i += 1) {
    // Earlier doors count as open here: the player reaches each new door only
    // after opening the ones before it, keys in hand.
    const path = bfsPath(maze, start, exit, null);
    if (!path || path.length < 8) break;
    const candidates = path.slice(3, path.length - 2).filter(
      (c) => !used.has(key(c.x, c.y))
        && !doors.some((d) => Math.abs(d.x - c.x) + Math.abs(d.y - c.y) <= 1),
    );
    if (candidates.length === 0) break;
    // Order candidates: chokepoints (closing them cuts the exit off) first, then
    // the rest, each group from the middle of the route outward.
    const middle = Math.floor(candidates.length / 2);
    const ordered = [...candidates].sort(
      (a, b) => Math.abs(candidates.indexOf(a) - middle) - Math.abs(candidates.indexOf(b) - middle),
    );
    const chokepoints = ordered.filter((candidate) => {
      const test = new Set([key(candidate.x, candidate.y)]);
      return !bfsPath(maze, start, exit, test);
    });
    const tryOrder = [...chokepoints, ...ordered.filter((c) => !chokepoints.includes(c))];
    // A door is placed only together with a key reachable before it.
    let placed = false;
    for (const door of tryOrder) {
      const test = new Set([key(door.x, door.y)]);
      const region = bfsDistances(maze, start, test);
      const spots = floorsOf(maze)
        .filter((c) => region[c.y * maze.cols + c.x] >= 2 && !used.has(key(c.x, c.y)) && !(c.x === door.x && c.y === door.y))
        .sort((a, b) => {
          const deadA = degree(maze, a.x, a.y) === 1 ? 1 : 0;
          const deadB = degree(maze, b.x, b.y) === 1 ? 1 : 0;
          if (deadA !== deadB) return deadB - deadA;
          return region[b.y * maze.cols + b.x] - region[a.y * maze.cols + a.x];
        });
      if (spots.length === 0) continue;
      const keySpot = spots[Math.floor(random() * Math.min(3, spots.length))];
      doors.push({ x: door.x, y: door.y, open: false });
      doorBlocked.add(key(door.x, door.y));
      used.add(key(door.x, door.y));
      keys.push({ x: keySpot.x, y: keySpot.y, taken: false });
      used.add(key(keySpot.x, keySpot.y));
      placed = true;
      break;
    }
    if (!placed) break;
  }

  // Verify the whole key-and-door chain with generic keys (any key opens any
  // door): repeatedly take every reachable key and open every door the player
  // can reach. If the chain ever stalls, drop the last door and its key.
  const chainSolvable = () => {
    const takenKeys = new Set();
    const openDoors = new Set();
    let held = 0;
    for (let round = 0; round < 12; round += 1) {
      const blocked = new Set(
        doors.filter((d, di) => !openDoors.has(di)).map((d) => key(d.x, d.y)),
      );
      const region = bfsDistances(maze, start, blocked);
      let progressed = false;
      keys.forEach((keyItem, ki) => {
        if (!takenKeys.has(ki) && region[keyItem.y * maze.cols + keyItem.x] >= 0) {
          takenKeys.add(ki);
          held += 1;
          progressed = true;
        }
      });
      doors.forEach((door, di) => {
        if (openDoors.has(di) || held <= 0) return;
        const reachable = DIRS.some(
          (dir) => region[(door.y + dir.y) * maze.cols + (door.x + dir.x)] >= 0,
        );
        if (reachable) {
          openDoors.add(di);
          held -= 1;
          progressed = true;
        }
      });
      if (takenKeys.size === keys.length
        && region[exit.y * maze.cols + exit.x] >= 0) return true;
      if (!progressed) return false;
    }
    return false;
  };
  while (doors.length > 0 && !chainSolvable()) {
    const removedDoor = doors.pop();
    const removedKey = keys.pop();
    used.delete(key(removedDoor.x, removedDoor.y));
    if (removedKey) used.delete(key(removedKey.x, removedKey.y));
    doorBlocked.delete(key(removedDoor.x, removedDoor.y));
  }

  const distNow = bfsDistances(maze, start);
  const free = (cell, minDist = 3) => !used.has(key(cell.x, cell.y)) && distNow[cell.y * maze.cols + cell.x] >= minDist;

  // Gems: dead ends first, so every detour pays.
  const gemSpots = floorsOf(maze)
    .filter((c) => free(c, 3))
    .sort((a, b) => {
      const deadA = degree(maze, a.x, a.y) === 1 ? 1 : 0;
      const deadB = degree(maze, b.x, b.y) === 1 ? 1 : 0;
      return deadB - deadA;
    });
  shuffle(random, gemSpots);
  gemSpots.sort((a, b) => (degree(maze, b.x, b.y) === 1) - (degree(maze, a.x, a.y) === 1));
  const gems = [];
  for (const spot of gemSpots) {
    if (gems.length >= spec.gems) break;
    if (gems.some((g) => Math.abs(g.x - spot.x) + Math.abs(g.y - spot.y) < 3)) continue;
    gems.push({ x: spot.x, y: spot.y, taken: false, phase: random() * Math.PI * 2 });
    used.add(key(spot.x, spot.y));
  }

  // Traps on corridors, spaced apart; rifts come in linked pairs.
  const pool = TRAP_POOLS[Math.floor(levelIndex / 6)];
  const trapSpots = shuffle(random, floorsOf(maze).filter((c) => free(c, 4) && degree(maze, c.x, c.y) >= 2));
  const traps = [];
  const placeTrap = (type, spot) => {
    const trap = { type, x: spot.x, y: spot.y, phase: random() * 2, cooldown: 0, link: null, dirX: 0, dirY: 0, armed: true };
    if (type === 'dart') {
      let bestRun = 0;
      for (const dir of DIRS) {
        let run = 0;
        let cx = spot.x + dir.x;
        let cy = spot.y + dir.y;
        while (tileAt(maze, cx, cy) === FLOOR && run < 8) {
          run += 1;
          cx += dir.x;
          cy += dir.y;
        }
        if (run > bestRun) {
          bestRun = run;
          trap.dirX = dir.x;
          trap.dirY = dir.y;
        }
      }
      if (bestRun < 3) return false;
    }
    traps.push(trap);
    used.add(key(spot.x, spot.y));
    return true;
  };
  // Rift pairs stay inside one door-closed region, so a teleport can never strand
  // the player behind a locked door without a key.
  const doorTiles = new Set(doors.map((d) => key(d.x, d.y)));
  const componentOf = new Map();
  let componentCount = 0;
  for (const cell of floorsOf(maze)) {
    if (doorTiles.has(key(cell.x, cell.y)) || componentOf.has(key(cell.x, cell.y))) continue;
    const region = bfsDistances(maze, cell, doorTiles);
    for (const other of floorsOf(maze)) {
      if (region[other.y * maze.cols + other.x] >= 0) componentOf.set(key(other.x, other.y), componentCount);
    }
    componentCount += 1;
  }
  let trapIndex = 0;
  let riftPairs = 0;
  for (const spot of trapSpots) {
    if (traps.length >= spec.traps) break;
    if (traps.some((t) => Math.abs(t.x - spot.x) + Math.abs(t.y - spot.y) < 3)) continue;
    let type = pool[trapIndex % pool.length];
    trapIndex += 1;
    if (type === 'rift' && riftPairs >= 2) type = 'spikes';
    if (type === 'rift') {
      const partner = trapSpots.find(
        (c) => !used.has(key(c.x, c.y)) && Math.abs(c.x - spot.x) + Math.abs(c.y - spot.y) >= 8
          && componentOf.get(key(c.x, c.y)) === componentOf.get(key(spot.x, spot.y))
          && !traps.some((t) => Math.abs(t.x - c.x) + Math.abs(t.y - c.y) < 3),
      );
      if (!partner) continue;
      // A rift never sits on the only route: with every rift tile avoided, the
      // exit and every key must still be reachable, so careful players can
      // always walk around instead of being teleported in a loop.
      const avoid = new Set([key(spot.x, spot.y), key(partner.x, partner.y)]);
      for (const trap of traps) if (trap.type === 'rift') avoid.add(key(trap.x, trap.y));
      if (!bfsPath(maze, start, exit, avoid)) continue;
      if (!keys.every((keyItem) => bfsPath(maze, start, keyItem, avoid))) continue;
      placeTrap('rift', spot);
      placeTrap('rift', partner);
      traps[traps.length - 2].link = traps.length - 1;
      traps[traps.length - 1].link = traps.length - 2;
      riftPairs += 1;
    } else {
      placeTrap(type, spot);
    }
  }

  // Power-ups off the main route, cycling through all eight kinds across the game.
  const powerSpots = shuffle(random, floorsOf(maze).filter((c) => free(c, 4)));
  const powerups = [];
  for (const spot of powerSpots) {
    if (powerups.length >= spec.powerups) break;
    if (powerups.some((p) => Math.abs(p.x - spot.x) + Math.abs(p.y - spot.y) < 4)) continue;
    const type = POWERUP_CYCLE[(levelIndex * 2 + powerups.length) % POWERUP_CYCLE.length];
    powerups.push({ type, x: spot.x, y: spot.y, taken: false, phase: random() * Math.PI * 2 });
    used.add(key(spot.x, spot.y));
  }

  // Hunters spawn far from the start and apart from each other.
  const spawnSpots = floorsOf(maze)
    .filter((c) => distNow[c.y * maze.cols + c.x] >= 8)
    .sort((a, b) => distNow[b.y * maze.cols + b.x] - distNow[a.y * maze.cols + a.x]);
  const hunterSpawns = [];
  for (const type of spec.hunters) {
    const spot = spawnSpots.find(
      (c) => !hunterSpawns.some((s) => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) < 4),
    ) || spawnSpots[0] || exit;
    hunterSpawns.push({ type, x: spot.x, y: spot.y });
  }

  return { ...maze, start, exit, doors, keys, gems, traps, powerups, hunterSpawns };
}

/** Tiles a hunter or the player may not enter right now: walls plus closed doors. */
export function blockedSet(level) {
  const blocked = new Set();
  for (const door of level.doors) if (!door.open) blocked.add(key(door.x, door.y));
  return blocked;
}
