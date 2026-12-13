// The rules of a run: movement and wall collision, keys and locked doors, the sealed
// exit, gems, the five traps, the eight power-ups, hunter contact, the fog that fills
// the minimap as you explore, particles, and the timer/score/star accounting. The
// world knows nothing about screens or sound: step() returns event names the caller
// turns into audio and announcements.
import { LEVELS, PLAYER, POWERUP_INFO, REVEAL_RADIUS, SCORE } from './config.js';
import { FLOOR, blockedSet, generateLevel, tileAt } from './maze.js';
import { createHunter, updateHunter } from './enemies.js';
import { createRandom } from './random.js';

export const RUN_PLAYING = 'playing';
export const RUN_COMPLETE = 'complete';
export const RUN_DEAD = 'dead';

const SPIKE_PERIOD = 2.0;
const SPIKE_UP = 0.9;

export function spikesUp(trap, time) {
  return ((time + trap.phase) % SPIKE_PERIOD) < SPIKE_UP;
}

export function createWorld() {
  const world = {
    levelIndex: 0,
    level: null,
    player: null,
    hunters: [],
    darts: [],
    particles: [],
    floaters: [],
    revealed: new Set(),
    time: 0,
    score: 0,
    hearts: PLAYER.hearts,
    keysHeld: 0,
    keysCollected: 0,
    doorsOpened: 0,
    gemsCollected: 0,
    damageTaken: 0,
    trapDamage: 0,
    powerupsUsed: new Set(),
    timers: { speed: 0, ghost: 0, compass: 0, freeze: 0, magnet: 0 },
    shield: false,
    state: RUN_PLAYING,
    result: null,
    random: createRandom(1),
    teleportCooldown: 0,
    shake: 0,
  };

  function solidAt(x, y) {
    if (tileAt(world.level, x, y) !== FLOOR) return true;
    for (const door of world.level.doors) {
      if (!door.open && door.x === x && door.y === y) return true;
    }
    return false;
  }

  function circleHitsWall(px, py) {
    const r = PLAYER.radius;
    const minX = Math.floor(px - r);
    const maxX = Math.floor(px + r);
    const minY = Math.floor(py - r);
    const maxY = Math.floor(py + r);
    for (let ty = minY; ty <= maxY; ty += 1) {
      for (let tx = minX; tx <= maxX; tx += 1) {
        if (!solidAt(tx, ty)) continue;
        const nearX = Math.max(tx, Math.min(px, tx + 1));
        const nearY = Math.max(ty, Math.min(py, ty + 1));
        if ((px - nearX) ** 2 + (py - nearY) ** 2 < r * r) return true;
      }
    }
    return false;
  }

  function revealAround() {
    const level = world.level;
    const px = Math.floor(world.player.x);
    const py = Math.floor(world.player.y);
    const seen = new Set([`${px},${py}`]);
    const queue = [{ x: px, y: py, d: 0 }];
    while (queue.length > 0) {
      const cell = queue.shift();
      world.revealed.add(`${cell.x},${cell.y}`);
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (tileAt(level, cell.x + dx, cell.y + dy) !== FLOOR) {
            world.revealed.add(`${cell.x + dx},${cell.y + dy}`);
          }
        }
      }
      if (cell.d >= REVEAL_RADIUS + 1) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cell.x + dx;
        const ny = cell.y + dy;
        const id = `${nx},${ny}`;
        if (seen.has(id) || tileAt(level, nx, ny) !== FLOOR) continue;
        seen.add(id);
        queue.push({ x: nx, y: ny, d: cell.d + 1 });
      }
    }
    if (world.timers.compass > 0) {
      for (let y = 0; y < level.rows; y += 1) {
        for (let x = 0; x < level.cols; x += 1) world.revealed.add(`${x},${y}`);
      }
    }
  }

  function burst(x, y, color, count, speed = 2.4) {
    for (let i = 0; i < count; i += 1) {
      const angle = world.random() * Math.PI * 2;
      const v = speed * (0.4 + world.random() * 0.8);
      world.particles.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
        life: 0.5 + world.random() * 0.5, maxLife: 1, color, size: 0.05 + world.random() * 0.07,
      });
    }
  }

  function floater(x, y, text, color) {
    world.floaters.push({ x, y, text, color, life: 1.1 });
  }

  function damage(events, fromX, fromY, isTrap) {
    const player = world.player;
    if (player.invulnerable > 0 || world.timers.ghost > 0) return;
    if (world.shield) {
      world.shield = false;
      player.invulnerable = PLAYER.invulnerable;
      events.push('shield-block');
      burst(player.x, player.y, '#8fe3ff', 14);
      floater(player.x, player.y - 0.6, 'BLOCKED', '#8fe3ff');
      return;
    }
    world.hearts -= 1;
    world.damageTaken += 1;
    if (isTrap) world.trapDamage += 1;
    player.invulnerable = PLAYER.invulnerable;
    const dx = player.x - fromX;
    const dy = player.y - fromY;
    const len = Math.hypot(dx, dy) || 1;
    player.vx = (dx / len) * 5;
    player.vy = (dy / len) * 5;
    world.shake = 0.35;
    events.push('hit');
    burst(player.x, player.y, '#ff5d5d', 16);
    floater(player.x, player.y - 0.6, '-1 HEART', '#ff5d5d');
    if (world.hearts <= 0) {
      world.state = RUN_DEAD;
      events.push('dead');
    }
  }

  function applyPowerup(type, events) {
    const info = POWERUP_INFO[type];
    world.powerupsUsed.add(type);
    events.push(`powerup:${type}`);
    floater(world.player.x, world.player.y - 0.7, info.name.toUpperCase(), info.color);
    burst(world.player.x, world.player.y, info.color, 18);
    switch (type) {
      case 'speed': world.timers.speed = info.seconds; break;
      case 'ghost': world.timers.ghost = info.seconds; break;
      case 'compass': world.timers.compass = info.seconds; break;
      case 'freeze': world.timers.freeze = info.seconds; break;
      case 'magnet': world.timers.magnet = info.seconds; break;
      case 'shield': world.shield = true; break;
      case 'heart':
        world.hearts = Math.min(5, world.hearts + 1);
        break;
      case 'burst': {
        for (const hunter of world.hunters) hunter.stun = Math.max(hunter.stun, 3);
        for (const trap of world.level.traps) {
          if (trap.type === 'mine' && Math.hypot(trap.x + 0.5 - world.player.x, trap.y + 0.5 - world.player.y) < 3.5) {
            trap.armed = false;
          }
        }
        world.shake = 0.3;
        break;
      }
      default: break;
    }
  }

  function completeLevel(events) {
    const spec = LEVELS[world.levelIndex];
    const timeBonus = Math.max(0, Math.floor(spec.par - world.time)) * SCORE.timeBonusPerSecond;
    const flawlessBonus = world.damageTaken === 0 ? SCORE.flawlessBonus : 0;
    let stars = 1;
    if (world.time <= spec.par) stars += 1;
    if (world.gemsCollected === world.level.gems.length || world.damageTaken === 0) stars += 1;
    const starBonus = stars * SCORE.starBonus;
    world.score += timeBonus + flawlessBonus + starBonus;
    world.result = {
      time: world.time, par: spec.par, stars, timeBonus, flawlessBonus, starBonus,
      gems: world.gemsCollected, gemsTotal: world.level.gems.length,
      damage: world.damageTaken, trapDamage: world.trapDamage,
      keys: world.keysCollected, doors: world.doorsOpened,
      score: world.score,
      revealedFraction: world.revealed.size / (world.level.cols * world.level.rows),
      powerupsUsed: [...world.powerupsUsed],
      trapsInLevel: world.level.traps.length,
      heartsLeft: world.hearts,
    };
    world.state = RUN_COMPLETE;
    events.push('complete');
    burst(world.level.exit.x + 0.5, world.level.exit.y + 0.5, '#7dffb0', 40, 3.6);
  }

  world.startLevel = (levelIndex) => {
    world.levelIndex = levelIndex;
    const spec = LEVELS[levelIndex];
    world.random = createRandom(1000 + levelIndex * 7919);
    world.level = generateLevel(levelIndex, spec, world.random);
    world.player = {
      x: world.level.start.x + 0.5, y: world.level.start.y + 0.5,
      vx: 0, vy: 0, faceX: 1, faceY: 0, invulnerable: 0, walkPhase: 0,
    };
    world.hunters = world.level.hunterSpawns.map((spawn) => createHunter(spawn.type, spawn, world.level, world.random));
    world.darts = [];
    world.particles = [];
    world.floaters = [];
    world.revealed = new Set();
    world.time = 0;
    world.score = 0;
    world.hearts = PLAYER.hearts;
    world.keysHeld = 0;
    world.keysCollected = 0;
    world.doorsOpened = 0;
    world.gemsCollected = 0;
    world.damageTaken = 0;
    world.trapDamage = 0;
    world.powerupsUsed = new Set();
    world.timers = { speed: 0, ghost: 0, compass: 0, freeze: 0, magnet: 0 };
    world.shield = false;
    world.state = RUN_PLAYING;
    world.result = null;
    world.teleportCooldown = 0;
    world.shake = 0;
    revealAround();
  };

  world.exitOpen = () => world.keysCollected >= world.level.keys.length;

  world.step = (dt, input) => {
    const events = [];
    if (world.state !== RUN_PLAYING) return events;
    const level = world.level;
    const player = world.player;
    world.time += dt;
    for (const name of Object.keys(world.timers)) {
      if (world.timers[name] > 0) world.timers[name] = Math.max(0, world.timers[name] - dt);
    }
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (world.teleportCooldown > 0) world.teleportCooldown -= dt;
    if (world.shake > 0) world.shake = Math.max(0, world.shake - dt);

    // Movement: velocity eases toward the input direction; ice makes the easing
    // sluggish so you slide, everywhere else it answers at once.
    const onIce = level.traps.some(
      (t) => t.type === 'ice' && t.x === Math.floor(player.x) && t.y === Math.floor(player.y),
    );
    const boost = world.timers.speed > 0 ? 1.45 : 1;
    const targetVx = input.dx * PLAYER.speed * boost;
    const targetVy = input.dy * PLAYER.speed * boost;
    const ease = onIce ? 1.6 * dt : 20 * dt;
    player.vx += (targetVx - player.vx) * Math.min(1, ease);
    player.vy += (targetVy - player.vy) * Math.min(1, ease);
    if (input.dx !== 0 || input.dy !== 0) {
      player.faceX = input.dx;
      player.faceY = input.dy;
      player.walkPhase += dt * 10;
    }
    const nextX = player.x + player.vx * dt;
    if (!circleHitsWall(nextX, player.y)) player.x = nextX;
    else player.vx = 0;
    const nextY = player.y + player.vy * dt;
    if (!circleHitsWall(player.x, nextY)) player.y = nextY;
    else player.vy = 0;

    // Doors open when you push against them holding a key.
    for (const door of level.doors) {
      if (door.open) continue;
      const dist = Math.hypot(door.x + 0.5 - player.x, door.y + 0.5 - player.y);
      if (dist < 1.05 && world.keysHeld > 0) {
        door.open = true;
        world.keysHeld -= 1;
        world.doorsOpened += 1;
        world.score += SCORE.door;
        events.push('door');
        burst(door.x + 0.5, door.y + 0.5, '#ffd94d', 16);
        floater(door.x + 0.5, door.y, 'DOOR OPEN', '#ffd94d');
      }
    }

    // Pickups.
    for (const gem of level.gems) {
      if (gem.taken) continue;
      let gx = gem.x + 0.5;
      let gy = gem.y + 0.5;
      const dist = Math.hypot(gx - player.x, gy - player.y);
      if (world.timers.magnet > 0 && dist < 2.6 && dist > 0.01) {
        gem.x += ((player.x - gx) / dist) * dt * 3.2;
        gem.y += ((player.y - gy) / dist) * dt * 3.2;
        gx = gem.x + 0.5;
        gy = gem.y + 0.5;
      }
      if (Math.hypot(gx - player.x, gy - player.y) < 0.5) {
        gem.taken = true;
        world.gemsCollected += 1;
        world.score += SCORE.gem;
        events.push('gem');
        burst(gx, gy, '#7dffea', 8, 1.8);
        floater(gx, gy - 0.4, `+${SCORE.gem}`, '#7dffea');
      }
    }
    for (const keyItem of level.keys) {
      if (keyItem.taken) continue;
      if (Math.hypot(keyItem.x + 0.5 - player.x, keyItem.y + 0.5 - player.y) < 0.55) {
        keyItem.taken = true;
        world.keysHeld += 1;
        world.keysCollected += 1;
        world.score += SCORE.key;
        events.push('key');
        burst(keyItem.x + 0.5, keyItem.y + 0.5, '#ffd94d', 16);
        floater(keyItem.x + 0.5, keyItem.y, 'KEY!', '#ffd94d');
        if (world.exitOpen()) {
          events.push('exit-open');
          floater(player.x, player.y - 0.8, 'EXIT UNSEALED', '#7dffb0');
        }
      }
    }
    for (const power of level.powerups) {
      if (power.taken) continue;
      if (Math.hypot(power.x + 0.5 - player.x, power.y + 0.5 - player.y) < 0.55) {
        power.taken = true;
        applyPowerup(power.type, events);
      }
    }

    // Traps.
    const playerTileX = Math.floor(player.x);
    const playerTileY = Math.floor(player.y);
    for (const trap of level.traps) {
      if (trap.cooldown > 0) trap.cooldown -= dt;
      const cx = trap.x + 0.5;
      const cy = trap.y + 0.5;
      const dist = Math.hypot(cx - player.x, cy - player.y);
      if (trap.type === 'spikes') {
        if (trap.x === playerTileX && trap.y === playerTileY && spikesUp(trap, world.time)) {
          damage(events, cx, cy + 0.4, true);
        }
      } else if (trap.type === 'mine') {
        if (trap.armed && dist < 0.55) {
          trap.armed = false;
          world.shake = Math.max(world.shake, 0.3);
          events.push('mine');
          burst(cx, cy, '#ffb347', 24, 3.2);
          if (dist < 1.05) damage(events, cx, cy, true);
        }
      } else if (trap.type === 'dart') {
        if (trap.cooldown <= 0) {
          const alignedX = trap.dirX !== 0 && playerTileY === trap.y
            && Math.sign(playerTileX - trap.x) === trap.dirX && Math.abs(playerTileX - trap.x) <= 7;
          const alignedY = trap.dirY !== 0 && playerTileX === trap.x
            && Math.sign(playerTileY - trap.y) === trap.dirY && Math.abs(playerTileY - trap.y) <= 7;
          if (alignedX || alignedY) {
            let clear = true;
            let tx = trap.x + trap.dirX;
            let ty = trap.y + trap.dirY;
            while (tx !== playerTileX || ty !== playerTileY) {
              if (solidAt(tx, ty)) { clear = false; break; }
              tx += trap.dirX;
              ty += trap.dirY;
            }
            if (clear) {
              trap.cooldown = 1.7;
              world.darts.push({ x: cx, y: cy, vx: trap.dirX * 8, vy: trap.dirY * 8 });
              events.push('dart');
            }
          }
        }
      } else if (trap.type === 'rift') {
        if (trap.x === playerTileX && trap.y === playerTileY && world.teleportCooldown <= 0 && trap.link !== null) {
          const twin = level.traps[trap.link];
          burst(player.x, player.y, '#ff7df9', 18);
          player.x = twin.x + 0.5;
          player.y = twin.y + 0.5;
          player.vx = 0;
          player.vy = 0;
          world.teleportCooldown = 1.2;
          events.push('rift');
          burst(player.x, player.y, '#ff7df9', 18);
          floater(player.x, player.y - 0.6, 'RIFT!', '#ff7df9');
          revealAround();
        }
      }
    }

    // Darts in flight.
    for (const dart of world.darts) {
      dart.x += dart.vx * dt;
      dart.y += dart.vy * dt;
      if (solidAt(Math.floor(dart.x), Math.floor(dart.y))) dart.dead = true;
      else if (Math.hypot(dart.x - player.x, dart.y - player.y) < 0.32) {
        dart.dead = true;
        damage(events, dart.x - dart.vx * 0.05, dart.y - dart.vy * 0.05, true);
      }
    }
    world.darts = world.darts.filter((d) => !d.dead);

    // Hunters.
    const blocked = blockedSet(level);
    const ctx = { level, player, blocked, random: world.random, frozen: world.timers.freeze > 0 };
    for (const hunter of world.hunters) {
      updateHunter(hunter, ctx, dt);
      if (Math.hypot(hunter.x - player.x, hunter.y - player.y) < 0.55) {
        damage(events, hunter.x, hunter.y, false);
        if (world.state !== RUN_PLAYING) return events;
      }
    }

    revealAround();

    // Exit.
    if (playerTileX === level.exit.x && playerTileY === level.exit.y) {
      if (world.exitOpen()) completeLevel(events);
      else if (!world.sealedHintAt || world.time - world.sealedHintAt > 2) {
        world.sealedHintAt = world.time;
        events.push('sealed');
        floater(player.x, player.y - 0.7, `SEALED — ${level.keys.length - world.keysCollected} KEYS LEFT`, '#ff9f43');
      }
    }

    // Particles and floaters.
    for (const p of world.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
    }
    world.particles = world.particles.filter((p) => p.life > 0);
    for (const f of world.floaters) {
      f.life -= dt;
      f.y -= dt * 0.7;
    }
    world.floaters = world.floaters.filter((f) => f.life > 0);
    return events;
  };

  return world;
}
