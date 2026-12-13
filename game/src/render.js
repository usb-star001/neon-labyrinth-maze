// Everything the player sees: the maze with its camera, lighting and fog-filled
// minimap, the HUD (timer, score, gems, keys, hearts, power-up timers), and the
// title, how-to-play, level-select, pause, complete, game-over, victory and
// achievements screens. The title screen states the game's exact content counts.
// Button rectangles live here so drawing and click-testing always agree.
import {
  ACHIEVEMENTS, COUNTS, FIELD, FONT, HUNTER_INFO, LEVELS, POWERUP_INFO,
  TRAP_INFO, WORLDS, levelName, worldOf,
} from './config.js';
import { FLOOR, tileAt } from './maze.js';
import { spikesUp } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_HOWTO = 'howto';
export const SCREEN_SELECT = 'select';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_COMPLETE = 'complete';
export const SCREEN_DEAD = 'dead';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_ACHIEVEMENTS = 'achievements';

const HUD_H = 64;

export function getButtons(screen, view) {
  if (screen === SCREEN_TITLE) {
    return ['play', 'select', 'howto', 'achievements'].map((id, i) => ({
      id, x: 440, y: 372 + i * 62, w: 400, h: 50,
    }));
  }
  if (screen === SCREEN_COMPLETE) {
    return [
      { id: 'next', x: 340, y: 560, w: 180, h: 52 },
      { id: 'replay', x: 550, y: 560, w: 180, h: 52 },
      { id: 'levels', x: 760, y: 560, w: 180, h: 52 },
    ];
  }
  if (screen === SCREEN_DEAD) {
    return [
      { id: 'replay', x: 440, y: 470, w: 180, h: 52 },
      { id: 'levels', x: 660, y: 470, w: 180, h: 52 },
    ];
  }
  if (screen === SCREEN_VICTORY) {
    return [
      { id: 'levels', x: 440, y: 540, w: 180, h: 52 },
      { id: 'title', x: 660, y: 540, w: 180, h: 52 },
    ];
  }
  if (screen === SCREEN_PAUSED) {
    return [
      { id: 'resume', x: 490, y: 320, w: 300, h: 50 },
      { id: 'replay', x: 490, y: 384, w: 300, h: 50 },
      { id: 'levels', x: 490, y: 448, w: 300, h: 50 },
    ];
  }
  if (screen === SCREEN_SELECT) {
    const buttons = [];
    for (let i = 0; i < COUNTS.levels; i += 1) {
      const col = i % 6;
      const row = Math.floor(i / 6);
      buttons.push({ id: `level:${i}`, x: 290 + col * 122, y: 150 + row * 118, w: 104, h: 96 });
    }
    buttons.push({ id: 'back', x: 90, y: 630, w: 160, h: 48 });
    return buttons;
  }
  if (screen === SCREEN_HOWTO || screen === SCREEN_ACHIEVEMENTS) {
    return [{ id: 'back', x: 90, y: 630, w: 160, h: 48 }];
  }
  return [];
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    offsetX = (canvas.width - FIELD.width * scale) / 2;
    offsetY = (canvas.height - FIELD.height * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function text(str, x, y, size, color = '#eef1f5', align = 'left', weight = '600') {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h, fill = 'rgba(10,14,24,0.88)', stroke = 'rgba(255,255,255,0.16)') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function button(rect, label, active, accent = '#7dffb0') {
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
    ctx.fillStyle = active ? 'rgba(125,255,176,0.22)' : 'rgba(255,255,255,0.07)';
    ctx.fill();
    ctx.strokeStyle = active ? accent : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = active ? 2.5 : 1.5;
    ctx.stroke();
    text(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, 21, active ? '#ffffff' : '#cfd8e6', 'center', '700');
  }

  function star(cx, cy, r, filled, color = '#ffd94d') {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const radius = i % 2 === 0 ? r : r * 0.45;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    if (filled) {
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function heart(cx, cy, size, filled) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + size * 0.55);
    ctx.bezierCurveTo(cx - size * 1.1, cy - size * 0.2, cx - size * 0.55, cy - size, cx, cy - size * 0.35);
    ctx.bezierCurveTo(cx + size * 0.55, cy - size, cx + size * 1.1, cy - size * 0.2, cx, cy + size * 0.55);
    if (filled) {
      ctx.fillStyle = '#ff5d7d';
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function cameraFor(world) {
    const level = world.level;
    const viewW = FIELD.width;
    const viewH = FIELD.height - HUD_H;
    const fit = Math.min(viewW / level.cols, viewH / level.rows);
    const tile = Math.min(46, fit);
    const mazeW = level.cols * tile;
    const mazeH = level.rows * tile;
    let camX = 0;
    let camY = 0;
    if (mazeW > viewW) {
      camX = Math.max(0, Math.min(mazeW - viewW, world.player.x * tile - viewW / 2));
    } else {
      camX = -(viewW - mazeW) / 2;
    }
    if (mazeH > viewH) {
      camY = Math.max(0, Math.min(mazeH - viewH, world.player.y * tile - viewH / 2));
    } else {
      camY = -(viewH - mazeH) / 2;
    }
    if (world.shake > 0) {
      camX += (Math.random() - 0.5) * world.shake * 22;
      camY += (Math.random() - 0.5) * world.shake * 22;
    }
    return { tile, camX, camY, viewH };
  }

  function drawMaze(world, cam, palette, now) {
    const level = world.level;
    const { tile, camX, camY } = cam;
    const x0 = Math.max(0, Math.floor(camX / tile) - 1);
    const y0 = Math.max(0, Math.floor(camY / tile) - 1);
    const x1 = Math.min(level.cols - 1, Math.ceil((camX + FIELD.width) / tile) + 1);
    const y1 = Math.min(level.rows - 1, Math.ceil((camY + cam.viewH) / tile) + 1);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const sx = x * tile - camX;
        const sy = HUD_H + y * tile - camY;
        if (tileAt(level, x, y) === FLOOR) {
          ctx.fillStyle = (x + y) % 2 === 0 ? palette.floor : palette.floorAlt;
          ctx.fillRect(sx, sy, tile + 1, tile + 1);
        } else {
          ctx.fillStyle = palette.wall;
          ctx.fillRect(sx, sy, tile + 1, tile + 1);
          ctx.fillStyle = palette.wallTop;
          ctx.fillRect(sx + 2, sy + 2, tile - 4, Math.max(3, tile * 0.18));
          const hash = ((x * 73856093) ^ (y * 19349663)) % 5;
          if (hash === 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.beginPath();
            ctx.arc(sx + tile * 0.7, sy + tile * 0.65, tile * 0.07, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    // Ice slicks under everything else.
    for (const trap of level.traps) {
      if (trap.type !== 'ice') continue;
      const sx = trap.x * tile - camX;
      const sy = HUD_H + trap.y * tile - camY;
      ctx.fillStyle = 'rgba(168,240,255,0.5)';
      ctx.fillRect(sx + 2, sy + 2, tile - 4, tile - 4);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx + tile * 0.25, sy + tile * 0.7);
      ctx.lineTo(sx + tile * 0.55, sy + tile * 0.35);
      ctx.moveTo(sx + tile * 0.5, sy + tile * 0.75);
      ctx.lineTo(sx + tile * 0.8, sy + tile * 0.4);
      ctx.stroke();
    }
    drawExit(world, cam, palette, now);
    drawDoors(world, cam, palette);
    drawTraps(world, cam, palette, now);
    drawPickups(world, cam, palette, now);
  }

  function drawExit(world, cam, palette, now) {
    const level = world.level;
    const { tile, camX, camY } = cam;
    const cx = (level.exit.x + 0.5) * tile - camX;
    const cy = HUD_H + (level.exit.y + 0.5) * tile - camY;
    const open = world.exitOpen();
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, tile * 1.6);
    glow.addColorStop(0, open ? 'rgba(125,255,176,0.55)' : 'rgba(255,159,67,0.4)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - tile * 1.6, cy - tile * 1.6, tile * 3.2, tile * 3.2);
    for (let ring = 0; ring < 3; ring += 1) {
      const r = tile * (0.42 - ring * 0.11);
      const wobble = Math.sin(now * 3 + ring * 1.4) * 0.03;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * (1 + wobble), r * (1.25 - wobble), 0, 0, Math.PI * 2);
      ctx.strokeStyle = open ? '#7dffb0' : '#ff9f43';
      ctx.lineWidth = 3 - ring * 0.6;
      ctx.globalAlpha = 0.95 - ring * 0.22;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.beginPath();
    ctx.ellipse(cx, cy, tile * 0.16, tile * 0.24, 0, 0, Math.PI * 2);
    ctx.fillStyle = open ? '#d8ffe9' : '#5a3a1a';
    ctx.fill();
    if (!open) {
      text('🔒', cx, cy + 1, tile * 0.4, '#ffffff', 'center');
    }
    text(open ? 'EXIT' : `EXIT · ${level.keys.length - world.keysCollected} KEYS`, cx, cy - tile * 0.72, 13, open ? '#7dffb0' : '#ffcf9e', 'center', '800');
  }

  function drawDoors(world, cam, palette) {
    const { tile, camX, camY } = cam;
    for (const door of world.level.doors) {
      const sx = door.x * tile - camX;
      const sy = HUD_H + door.y * tile - camY;
      if (door.open) {
        ctx.fillStyle = 'rgba(255,217,77,0.14)';
        ctx.fillRect(sx + 2, sy + 2, tile - 4, tile - 4);
        continue;
      }
      ctx.fillStyle = '#3a2c10';
      ctx.fillRect(sx + 1, sy + 1, tile - 2, tile - 2);
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 3, sy + 3, tile - 6, tile - 6);
      ctx.beginPath();
      for (let i = 1; i <= 3; i += 1) {
        ctx.moveTo(sx + (tile * i) / 4, sy + 4);
        ctx.lineTo(sx + (tile * i) / 4, sy + tile - 4);
      }
      ctx.strokeStyle = 'rgba(255,217,77,0.75)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx + tile / 2, sy + tile / 2, tile * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd94d';
      ctx.fill();
      ctx.fillRect(sx + tile / 2 - 1.5, sy + tile / 2, 3, tile * 0.16);
    }
  }

  function drawTraps(world, cam, palette, now) {
    const { tile, camX, camY } = cam;
    for (const trap of world.level.traps) {
      const sx = trap.x * tile - camX;
      const sy = HUD_H + trap.y * tile - camY;
      const cx = sx + tile / 2;
      const cy = sy + tile / 2;
      if (trap.type === 'spikes') {
        const up = spikesUp(trap, world.time);
        const h = up ? tile * 0.42 : tile * 0.12;
        ctx.fillStyle = up ? '#e8eef7' : '#7c8aa0';
        for (let i = 0; i < 4; i += 1) {
          const bx = sx + tile * (0.16 + i * 0.22);
          ctx.beginPath();
          ctx.moveTo(bx, sy + tile * 0.85);
          ctx.lineTo(bx + tile * 0.09, sy + tile * 0.85 - h);
          ctx.lineTo(bx + tile * 0.18, sy + tile * 0.85);
          ctx.closePath();
          ctx.fill();
        }
        if (!up) text('· · ·', cx, cy - tile * 0.2, 12, 'rgba(255,255,255,0.4)', 'center');
      } else if (trap.type === 'mine') {
        if (!trap.armed) {
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.beginPath();
          ctx.arc(cx, cy, tile * 0.12, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        const dist = Math.hypot(trap.x + 0.5 - world.player.x, trap.y + 0.5 - world.player.y);
        const blinkRate = dist < 2 ? 10 : 3;
        const blink = Math.sin(now * blinkRate + trap.phase) > 0;
        ctx.beginPath();
        ctx.arc(cx, cy, tile * 0.24, 0, Math.PI * 2);
        ctx.fillStyle = '#2b2f38';
        ctx.fill();
        ctx.strokeStyle = '#ffb347';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, tile * 0.09, 0, Math.PI * 2);
        ctx.fillStyle = blink ? '#ff5d5d' : '#7a2d16';
        ctx.fill();
      } else if (trap.type === 'dart') {
        ctx.fillStyle = '#39424f';
        ctx.beginPath();
        ctx.roundRect(sx + tile * 0.22, sy + tile * 0.22, tile * 0.56, tile * 0.56, 5);
        ctx.fill();
        ctx.strokeStyle = '#ffb347';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + trap.dirX * tile * 0.34, cy + trap.dirY * tile * 0.34);
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, tile * 0.08, 0, Math.PI * 2);
        ctx.fillStyle = '#ffe066';
        ctx.fill();
      } else if (trap.type === 'rift') {
        const pulse = 1 + Math.sin(now * 4 + trap.phase) * 0.12;
        ctx.beginPath();
        ctx.ellipse(cx, cy, tile * 0.3 * pulse, tile * 0.2 * pulse, now * 0.7 % Math.PI, 0, Math.PI * 2);
        ctx.strokeStyle = '#ff7df9';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, tile * 0.1, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd6fb';
        ctx.fill();
      }
    }
    // Darts in flight.
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 3;
    for (const dart of world.darts) {
      const sx = dart.x * tile - camX;
      const sy = HUD_H + dart.y * tile - camY;
      ctx.beginPath();
      ctx.moveTo(sx - dart.vx * 0.03 * tile * 0.2, sy - dart.vy * 0.03 * tile * 0.2);
      ctx.lineTo(sx, sy);
      ctx.stroke();
    }
  }

  function drawPickups(world, cam, palette, now) {
    const { tile, camX, camY } = cam;
    for (const gem of world.level.gems) {
      if (gem.taken) continue;
      const cx = (gem.x + 0.5) * tile - camX;
      const cy = HUD_H + (gem.y + 0.5) * tile - camY + Math.sin(now * 3 + gem.phase) * 2;
      const r = tile * 0.16;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 1.3);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r * 1.3);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
      ctx.fillStyle = '#7dffea';
      ctx.fill();
      ctx.strokeStyle = '#d8fffa';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    for (const keyItem of world.level.keys) {
      if (keyItem.taken) continue;
      const cx = (keyItem.x + 0.5) * tile - camX;
      const cy = HUD_H + (keyItem.y + 0.5) * tile - camY + Math.sin(now * 3.4) * 2;
      const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, tile * 0.7);
      glow.addColorStop(0, 'rgba(255,217,77,0.5)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - tile * 0.7, cy - tile * 0.7, tile * 1.4, tile * 1.4);
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(cx - tile * 0.12, cy - tile * 0.08, tile * 0.14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - tile * 0.02, cy + tile * 0.02);
      ctx.lineTo(cx + tile * 0.24, cy + tile * 0.24);
      ctx.moveTo(cx + tile * 0.14, cy + tile * 0.14);
      ctx.lineTo(cx + tile * 0.24, cy + tile * 0.08);
      ctx.stroke();
    }
    const glyphs = { speed: '»', shield: '⛨', ghost: '◐', compass: '✦', freeze: '❄', magnet: '◎', heart: '♥', burst: '✺' };
    for (const power of world.level.powerups) {
      if (power.taken) continue;
      const info = POWERUP_INFO[power.type];
      const cx = (power.x + 0.5) * tile - camX;
      const cy = HUD_H + (power.y + 0.5) * tile - camY + Math.sin(now * 2.6 + power.phase) * 2;
      const pulse = 1 + Math.sin(now * 4 + power.phase) * 0.1;
      ctx.beginPath();
      ctx.arc(cx, cy, tile * 0.26 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(8,12,20,0.85)';
      ctx.fill();
      ctx.strokeStyle = info.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      text(glyphs[power.type], cx, cy + 1, tile * 0.34, info.color, 'center', '800');
    }
  }

  function drawHunter(hunter, cam, now) {
    const { tile, camX, camY } = cam;
    const cx = hunter.x * tile - camX;
    const cy = HUD_H + hunter.y * tile - camY + Math.sin(now * 6 + hunter.phase) * 1.5;
    const info = HUNTER_INFO[hunter.type];
    const r = tile * 0.3;
    ctx.save();
    if (hunter.stun > 0) ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.85, r * 0.9, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fill();
    if (hunter.type === 'chaser') {
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2 + now * 1.5;
        const rr = i % 2 === 0 ? r * 1.15 : r * 0.8;
        const x = cx + Math.cos(angle) * rr;
        const y = cy + Math.sin(angle) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = info.color;
      ctx.fill();
    } else if (hunter.type === 'ambusher') {
      ctx.beginPath();
      ctx.moveTo(cx + hunter.facing * r * 1.2, cy);
      ctx.lineTo(cx - hunter.facing * r, cy - r * 0.85);
      ctx.lineTo(cx - hunter.facing * r * 0.55, cy);
      ctx.lineTo(cx - hunter.facing * r, cy + r * 0.85);
      ctx.closePath();
      ctx.fillStyle = info.color;
      ctx.fill();
    } else if (hunter.type === 'patroller') {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 1.1);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r * 1.1);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
      ctx.fillStyle = info.color;
      ctx.fill();
    } else if (hunter.type === 'guardian') {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
      ctx.strokeStyle = info.color;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.75, 0, Math.PI * 2);
      ctx.fillStyle = info.color;
      ctx.fill();
    } else if (hunter.type === 'dasher') {
      const stretch = hunter.dashTime > 0 ? 1.5 : 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * stretch, r * 0.85, 0, 0, Math.PI * 2);
      ctx.fillStyle = info.color;
      ctx.fill();
      if (hunter.dashTime > 0) {
        ctx.strokeStyle = 'rgba(255,125,249,0.6)';
        ctx.lineWidth = 2;
        for (let i = 1; i <= 3; i += 1) {
          ctx.beginPath();
          ctx.moveTo(cx - hunter.facing * r * i * 0.7, cy - r * 0.4);
          ctx.lineTo(cx - hunter.facing * r * i * 0.7, cy + r * 0.4);
          ctx.stroke();
        }
      }
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = info.color;
      ctx.fill();
    }
    // Eyes look toward travel.
    const lookX = hunter.facing * r * 0.25;
    ctx.fillStyle = '#10141c';
    ctx.beginPath();
    ctx.arc(cx + lookX - r * 0.28, cy - r * 0.1, r * 0.13, 0, Math.PI * 2);
    ctx.arc(cx + lookX + r * 0.28, cy - r * 0.1, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
    if (hunter.stun > 0) {
      text('✦ ✦', cx, cy - r * 1.4, 14, '#ffe066', 'center', '800');
    }
    ctx.restore();
  }

  function drawPlayer(world, cam, now) {
    const { tile, camX, camY } = cam;
    const player = world.player;
    const cx = player.x * tile - camX;
    const cy = HUD_H + player.y * tile - camY + Math.sin(player.walkPhase) * 1.6;
    const r = tile * 0.32;
    ctx.save();
    if (player.invulnerable > 0 && Math.floor(now * 14) % 2 === 0) ctx.globalAlpha = 0.45;
    if (world.timers.ghost > 0) ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.9, r * 0.9, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fill();
    // Scarf trailing behind the facing.
    ctx.strokeStyle = '#ff5d7d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - player.faceX * r * 0.5, cy - r * 0.2);
    ctx.quadraticCurveTo(
      cx - player.faceX * r * 1.3, cy + Math.sin(now * 8) * 3,
      cx - player.faceX * r * 1.7, cy + r * 0.3,
    );
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#2dd4bf';
    ctx.fill();
    ctx.strokeStyle = '#d8fffa';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.25, r * 0.62, Math.PI * 0.95, Math.PI * 2.05);
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = 4;
    ctx.stroke();
    const lookX = player.faceX * r * 0.22;
    const lookY = player.faceY * r * 0.18;
    ctx.fillStyle = '#0b1220';
    ctx.beginPath();
    ctx.arc(cx + lookX - r * 0.26, cy + lookY, r * 0.11, 0, Math.PI * 2);
    ctx.arc(cx + lookX + r * 0.26, cy + lookY, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (world.shield) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.45 + Math.sin(now * 5) * 1.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(143,227,255,0.85)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  function drawLighting(world, cam, palette) {
    const { tile, camX, camY } = cam;
    const cx = world.player.x * tile - camX;
    const cy = HUD_H + world.player.y * tile - camY;
    const radius = tile * (world.timers.compass > 0 ? 9 : 5.2);
    const gradient = ctx.createRadialGradient(cx, cy, radius * 0.35, cx, cy, radius * 1.7);
    gradient.addColorStop(0, 'rgba(0,0,0,0)');
    gradient.addColorStop(1, palette.fog);
    ctx.save();
    ctx.globalAlpha = palette.darkness + 0.35;
    ctx.fillStyle = gradient;
    ctx.fillRect(0, HUD_H, FIELD.width, cam.viewH);
    ctx.restore();
  }

  function drawEdgeArrow(world, cam, palette) {
    const level = world.level;
    const { tile, camX, camY } = cam;
    let target = null;
    let label = '';
    let color = '#7dffb0';
    if (world.exitOpen()) {
      target = level.exit;
      label = 'EXIT';
    } else {
      const keyItem = level.keys.find((k) => !k.taken);
      if (keyItem) {
        target = keyItem;
        label = 'KEY';
        color = '#ffd94d';
      }
    }
    if (!target) return;
    const tx = (target.x + 0.5) * tile - camX;
    const ty = HUD_H + (target.y + 0.5) * tile - camY;
    if (tx > 40 && tx < FIELD.width - 40 && ty > HUD_H + 40 && ty < FIELD.height - 40) return;
    const cx = FIELD.width / 2;
    const cy = HUD_H + cam.viewH / 2;
    const angle = Math.atan2(ty - cy, tx - cx);
    const ax = cx + Math.cos(angle) * (FIELD.width / 2 - 56);
    const ay = Math.max(HUD_H + 36, Math.min(FIELD.height - 36, cy + Math.sin(angle) * (cam.viewH / 2 - 40)));
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
    text(label, ax, ay + 22, 12, color, 'center', '800');
  }

  function drawMinimap(world, palette) {
    const level = world.level;
    const mapW = 232;
    const mapH = Math.round((mapW * level.rows) / level.cols);
    const x = FIELD.width - mapW - 16;
    const y = HUD_H + 12;
    panel(x - 8, y - 26, mapW + 16, mapH + 36, 'rgba(8,12,20,0.82)');
    text('MAP', x, y - 13, 12, '#9fb3c8', 'left', '700');
    const cell = mapW / level.cols;
    for (let ty = 0; ty < level.rows; ty += 1) {
      for (let tx = 0; tx < level.cols; tx += 1) {
        if (!world.revealed.has(`${tx},${ty}`)) continue;
        ctx.fillStyle = tileAt(level, tx, ty) === FLOOR ? palette.wallTop : 'rgba(255,255,255,0.14)';
        ctx.fillRect(x + tx * cell, y + ty * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }
    for (const door of level.doors) {
      if (!world.revealed.has(`${door.x},${door.y}`)) continue;
      ctx.fillStyle = door.open ? 'rgba(255,217,77,0.35)' : '#ffd94d';
      ctx.fillRect(x + door.x * cell - 1, y + door.y * cell - 1, cell + 2, cell + 2);
    }
    for (const keyItem of level.keys) {
      if (keyItem.taken || !world.revealed.has(`${keyItem.x},${keyItem.y}`)) continue;
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(x + (keyItem.x + 0.5) * cell, y + (keyItem.y + 0.5) * cell, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (world.revealed.has(`${level.exit.x},${level.exit.y}`) || world.timers.compass > 0) {
      ctx.fillStyle = world.exitOpen() ? '#7dffb0' : '#ff9f43';
      ctx.beginPath();
      ctx.arc(x + (level.exit.x + 0.5) * cell, y + (level.exit.y + 0.5) * cell, 4, 0, Math.PI * 2);
      ctx.fill();
      text('EXIT', x + (level.exit.x + 0.5) * cell, y + (level.exit.y + 0.5) * cell - 9, 9, '#ffffff', 'center', '800');
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + world.player.x * cell, y + world.player.y * cell, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const fraction = Math.round((world.revealed.size / (level.cols * level.rows)) * 100);
    text(`${fraction}% mapped`, x + mapW, y - 13, 12, '#9fb3c8', 'right', '700');
  }

  function drawHud(world, view, palette) {
    ctx.fillStyle = 'rgba(8,12,20,0.92)';
    ctx.fillRect(0, 0, FIELD.width, HUD_H);
    ctx.fillStyle = palette.glow;
    ctx.fillRect(0, HUD_H - 2, FIELD.width, 2);
    text(levelName(world.levelIndex), 18, 22, 20, '#ffffff', 'left', '800');
    text(`Level ${world.levelIndex + 1} / ${COUNTS.levels}`, 18, 46, 13, '#9fb3c8', 'left', '600');
    const spec = LEVELS[world.levelIndex];
    const overPar = world.time > spec.par;
    text(formatTime(world.time), FIELD.width / 2, 24, 30, overPar ? '#ffb347' : '#ffffff', 'center', '800');
    text(`par ${formatTime(spec.par)} · ${world.exitOpen() ? 'EXIT OPEN' : 'exit sealed'}`, FIELD.width / 2, 48, 13, world.exitOpen() ? '#7dffb0' : '#ffcf9e', 'center', '700');
    text(`SCORE ${world.score}`, FIELD.width - 18, 22, 20, '#ffffff', 'right', '800');
    text(`◆ ${world.gemsCollected}/${world.level.gems.length}   ⚿ keys ${world.keysCollected}/${world.level.keys.length} (held ${world.keysHeld})`, FIELD.width - 18, 46, 14, '#cfd8e6', 'right', '600');
    for (let i = 0; i < 5; i += 1) {
      if (i < Math.max(3, world.hearts)) heart(240 + i * 30, 32, 11, i < world.hearts);
    }
    // Active power-up chips along the bottom.
    const chips = [];
    if (world.timers.speed > 0) chips.push(['SPEED', world.timers.speed, '#7dffb0']);
    if (world.timers.ghost > 0) chips.push(['GHOST', world.timers.ghost, '#d6c9ff']);
    if (world.timers.compass > 0) chips.push(['COMPASS', world.timers.compass, '#ffd94d']);
    if (world.timers.freeze > 0) chips.push(['FROZEN', world.timers.freeze, '#a8f0ff']);
    if (world.timers.magnet > 0) chips.push(['MAGNET', world.timers.magnet, '#ff9fd6']);
    if (world.shield) chips.push(['SHIELD', null, '#8fe3ff']);
    chips.forEach(([label, seconds, color], i) => {
      const x = 16 + i * 138;
      panel(x, FIELD.height - 46, 128, 34, 'rgba(8,12,20,0.8)');
      text(seconds === null ? label : `${label} ${seconds.toFixed(0)}s`, x + 64, FIELD.height - 28, 14, color, 'center', '800');
    });
    text('WASD / arrows move · P pause · R restart · M mute', FIELD.width - 16, FIELD.height - 28, 13, 'rgba(255,255,255,0.55)', 'right', '600');
    // Touch d-pad hint, bottom-left above the chips.
    ctx.save();
    ctx.globalAlpha = view.touch ? 0.85 : 0.28;
    const dpadX = 150;
    const dpadY = FIELD.height - 120;
    for (const [dx, dy, glyph] of [[0, -1, '▲'], [0, 1, '▼'], [-1, 0, '◀'], [1, 0, '▶']]) {
      ctx.beginPath();
      ctx.arc(dpadX + dx * 34, dpadY + dy * 34, 22, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fill();
      text(glyph, dpadX + dx * 34, dpadY + dy * 34 + 1, 15, '#ffffff', 'center', '800');
    }
    ctx.restore();
  }

  function drawParticles(world, cam) {
    const { tile, camX, camY } = cam;
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.beginPath();
      ctx.arc(p.x * tile - camX, HUD_H + p.y * tile - camY, p.size * tile, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of world.floaters) {
      ctx.globalAlpha = Math.min(1, f.life);
      text(f.text, f.x * tile - camX, HUD_H + f.y * tile - camY, 16, f.color, 'center', '800');
    }
    ctx.globalAlpha = 1;
  }

  function drawPlay(world, view, now) {
    const palette = WORLDS[worldOf(world.levelIndex)];
    ctx.fillStyle = palette.floor;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const cam = cameraFor(world);
    drawMaze(world, cam, palette, now);
    for (const hunter of world.hunters) drawHunter(hunter, cam, now);
    drawPlayer(world, cam, now);
    drawParticles(world, cam);
    drawLighting(world, cam, palette);
    drawEdgeArrow(world, cam, palette);
    drawHud(world, view, palette);
    drawMinimap(world, palette);
    if (world.timers.freeze > 0) {
      text('TIME FROZEN', FIELD.width / 2, HUD_H + 28, 18, '#a8f0ff', 'center', '800');
    }
  }

  function drawBackdrop(world, now) {
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    if (!world.level) return;
    const palette = WORLDS[worldOf(world.levelIndex)];
    const level = world.level;
    const tile = Math.min(FIELD.width / level.cols, FIELD.height / level.rows);
    const ox = (FIELD.width - level.cols * tile) / 2;
    const oy = (FIELD.height - level.rows * tile) / 2;
    ctx.save();
    ctx.globalAlpha = 0.5;
    for (let y = 0; y < level.rows; y += 1) {
      for (let x = 0; x < level.cols; x += 1) {
        ctx.fillStyle = tileAt(level, x, y) === FLOOR ? palette.floorAlt : palette.wall;
        ctx.fillRect(ox + x * tile, oy + y * tile, tile + 1, tile + 1);
      }
    }
    ctx.restore();
    const gradient = ctx.createRadialGradient(FIELD.width / 2, 300, 60, FIELD.width / 2, 360, 620);
    gradient.addColorStop(0, 'rgba(7,11,20,0.25)');
    gradient.addColorStop(1, 'rgba(7,11,20,0.88)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function totalStars(save) {
    return Object.values(save.stars).reduce((sum, n) => sum + n, 0);
  }

  function drawTitle(world, view, now) {
    drawBackdrop(world, now);
    const pulse = 1 + Math.sin(now * 2) * 0.015;
    ctx.save();
    ctx.translate(FIELD.width / 2, 128);
    ctx.scale(pulse, pulse);
    text('NEON LABYRINTH', 0, 0, 76, '#ffffff', 'center', '900');
    ctx.restore();
    text('Outrun the hunters. Steal every key. Unseal the exit.', FIELD.width / 2, 188, 21, '#9fd8ff', 'center', '600');
    panel(240, 216, 800, 118, 'rgba(8,14,26,0.85)', 'rgba(125,255,176,0.4)');
    text(`${COUNTS.levels} LEVELS  ·  ${COUNTS.worlds} WORLDS  ·  ${COUNTS.hunters} HUNTERS`, FIELD.width / 2, 248, 27, '#7dffb0', 'center', '900');
    text(`${COUNTS.traps} TRAPS  ·  ${COUNTS.powerups} POWER-UPS  ·  ${COUNTS.achievements} ACHIEVEMENTS`, FIELD.width / 2, 288, 27, '#ffd94d', 'center', '900');
    text('Mazes grow from 15×11 to 31×23 · every run timed, scored and star-rated', FIELD.width / 2, 316, 15, '#cfd8e6', 'center', '600');
    const labels = { play: '▶  PLAY', select: 'LEVEL SELECT', howto: 'HOW TO PLAY', achievements: 'ACHIEVEMENTS' };
    getButtons(SCREEN_TITLE, view).forEach((rect, i) => {
      button(rect, labels[rect.id], view.menuIndex === i);
    });
    const save = view.save;
    text(
      `Progress: ${totalStars(save)} / ${COUNTS.levels * 3} stars · ${save.achievements.length} / ${COUNTS.achievements} achievements · campaign score ${save.campaignScore}`,
      FIELD.width / 2, 640, 16, '#9fb3c8', 'center', '600',
    );
    text('Keyboard, mouse and touch · M mutes · progress saves in this browser', FIELD.width / 2, 668, 14, 'rgba(255,255,255,0.45)', 'center', '600');
  }

  function drawHowto(world, view) {
    drawBackdrop(world, 0);
    panel(60, 36, 1160, 640);
    text('HOW TO PLAY', 640, 72, 36, '#ffffff', 'center', '900');
    text('Collect every key to unseal the exit portal, then reach it. Keys also open locked doors.', 640, 106, 17, '#cfd8e6', 'center', '600');
    text('Move with WASD or arrow keys (touch d-pad on screen). P pauses, R restarts, M mutes.', 640, 130, 17, '#cfd8e6', 'center', '600');
    text('Stars: finish ★ · beat par time ★ · all gems or no damage ★. The minimap fills as you explore.', 640, 154, 17, '#cfd8e6', 'center', '600');
    const colX = [110, 470, 830];
    text('6 HUNTERS', colX[0], 196, 20, '#ff9f9f', 'left', '900');
    Object.values(HUNTER_INFO).forEach((info, i) => {
      const y = 232 + i * 62;
      ctx.beginPath();
      ctx.arc(colX[0] + 12, y, 10, 0, Math.PI * 2);
      ctx.fillStyle = info.color;
      ctx.fill();
      text(info.name, colX[0] + 32, y - 8, 16, '#ffffff', 'left', '800');
      text(info.blurb, colX[0] + 32, y + 12, 12.5, '#aebdd2', 'left', '500');
    });
    text('5 TRAPS', colX[1], 196, 20, '#ffb347', 'left', '900');
    Object.values(TRAP_INFO).forEach((info, i) => {
      const y = 232 + i * 62;
      text(info.name, colX[1], y - 8, 16, '#ffffff', 'left', '800');
      text(info.blurb, colX[1], y + 12, 12.5, '#aebdd2', 'left', '500');
    });
    text('Touching a hunter or a trap costs a heart.', colX[1], 232 + 5 * 62, 13.5, '#ff9f9f', 'left', '700');
    text('Three hearts per level. A shield blocks one hit.', colX[1], 232 + 5 * 62 + 22, 13.5, '#aebdd2', 'left', '600');
    text('8 POWER-UPS', colX[2], 196, 20, '#7dffb0', 'left', '900');
    Object.values(POWERUP_INFO).forEach((info, i) => {
      const y = 222 + i * 42;
      ctx.beginPath();
      ctx.arc(colX[2] + 10, y, 8, 0, Math.PI * 2);
      ctx.fillStyle = info.color;
      ctx.fill();
      text(`${info.name} — ${info.blurb}`, colX[2] + 26, y, 13, '#dbe6f5', 'left', '600');
    });
    getButtons(SCREEN_HOWTO, view).forEach((rect) => button(rect, '◀ BACK', true));
  }

  function drawSelect(world, view) {
    drawBackdrop(world, 0);
    text('LEVEL SELECT', 640, 56, 38, '#ffffff', 'center', '900');
    text(
      `${totalStars(view.save)} / ${COUNTS.levels * 3} stars · campaign score ${view.save.campaignScore} · pick an unlocked level`,
      640, 92, 16, '#9fb3c8', 'center', '600',
    );
    for (let w = 0; w < COUNTS.worlds; w += 1) {
      text(WORLDS[w].name.toUpperCase(), 150, 198 + w * 118, 16, WORLDS[w].glow, 'center', '900');
      text(WORLDS[w].tagline, 150, 220 + w * 118, 11.5, '#8fa3bd', 'center', '500');
    }
    getButtons(SCREEN_SELECT, view).forEach((rect) => {
      if (rect.id === 'back') {
        button(rect, '◀ BACK', false);
        return;
      }
      const index = Number(rect.id.split(':')[1]);
      const unlocked = index < view.save.unlocked;
      const stars = view.save.stars[index] || 0;
      const selected = view.selected === index;
      ctx.beginPath();
      ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
      ctx.fillStyle = unlocked ? (selected ? 'rgba(125,255,176,0.2)' : 'rgba(255,255,255,0.07)') : 'rgba(255,255,255,0.03)';
      ctx.fill();
      ctx.strokeStyle = selected ? '#7dffb0' : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = selected ? 2.5 : 1.5;
      ctx.stroke();
      text(unlocked ? `${index + 1}` : '🔒', rect.x + rect.w / 2, rect.y + 26, 24, unlocked ? '#ffffff' : '#7c8aa0', 'center', '900');
      text(`${LEVELS[index].cols}×${LEVELS[index].rows}`, rect.x + rect.w / 2, rect.y + 50, 12, '#9fb3c8', 'center', '600');
      for (let s = 0; s < 3; s += 1) star(rect.x + 28 + s * 24, rect.y + 74, 9, s < stars);
    });
    const best = view.save.best[view.selected];
    text(
      best
        ? `${levelName(view.selected)} — best ${best.score} pts in ${formatTime(best.time)}`
        : `${levelName(view.selected)} — par ${formatTime(LEVELS[view.selected].par)}, ${LEVELS[view.selected].hunters.length} hunters, ${LEVELS[view.selected].doors} locked doors`,
      640, 652, 16, '#dbe6f5', 'center', '600',
    );
  }

  function drawAchievements(world, view) {
    drawBackdrop(world, 0);
    panel(190, 36, 900, 640);
    text('ACHIEVEMENTS', 640, 76, 34, '#ffffff', 'center', '900');
    text(`${view.save.achievements.length} / ${COUNTS.achievements} earned`, 640, 108, 16, '#9fb3c8', 'center', '600');
    ACHIEVEMENTS.forEach((achievement, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 240 + col * 440;
      const y = 152 + row * 78;
      const earned = view.save.achievements.includes(achievement.id);
      panel(x, y, 400, 64, earned ? 'rgba(255,217,77,0.12)' : 'rgba(255,255,255,0.04)', earned ? 'rgba(255,217,77,0.5)' : 'rgba(255,255,255,0.12)');
      star(x + 32, y + 32, 15, earned);
      text(achievement.name, x + 60, y + 22, 17, earned ? '#ffe9a8' : '#aebdd2', 'left', '800');
      text(achievement.blurb, x + 60, y + 44, 13, '#8fa3bd', 'left', '500');
    });
    getButtons(SCREEN_ACHIEVEMENTS, view).forEach((rect) => button(rect, '◀ BACK', true));
  }

  function drawComplete(world, view) {
    drawPlay(world, view, 0);
    ctx.fillStyle = 'rgba(4,8,16,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(290, 90, 700, 520);
    text('LEVEL CLEAR!', 640, 140, 42, '#7dffb0', 'center', '900');
    text(levelName(world.levelIndex), 640, 178, 19, '#cfd8e6', 'center', '700');
    const result = world.result;
    for (let s = 0; s < 3; s += 1) star(560 + s * 80, 232, 30, s < result.stars);
    const rows = [
      ['Time', `${formatTime(result.time)}  (par ${formatTime(result.par)})`],
      ['Gems', `${result.gems} / ${result.gemsTotal}`],
      ['Damage taken', `${result.damage}`],
      ['Time bonus', `+${result.timeBonus}`],
      ['Flawless bonus', `+${result.flawlessBonus}`],
      ['Star bonus', `+${result.starBonus}`],
      ['Level score', `${result.score}`],
      ['Campaign score', `${view.save.campaignScore}`],
    ];
    rows.forEach(([label, value], i) => {
      const y = 286 + i * 32;
      text(label, 400, y, 17, '#9fb3c8', 'left', '600');
      text(value, 880, y, 17, '#ffffff', 'right', '800');
    });
    if (view.newAchievements && view.newAchievements.length > 0) {
      text(`Achievement unlocked: ${view.newAchievements.join(', ')}`, 640, 548, 15, '#ffd94d', 'center', '800');
    }
    const labels = { next: world.levelIndex >= COUNTS.levels - 1 ? 'FINISH ▶' : 'NEXT ▶', replay: 'REPLAY', levels: 'LEVELS' };
    getButtons(SCREEN_COMPLETE, view).forEach((rect, i) => button(rect, labels[rect.id], view.menuIndex === i));
  }

  function drawDead(world, view) {
    drawPlay(world, view, 0);
    ctx.fillStyle = 'rgba(16,4,8,0.74)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(340, 170, 600, 380);
    text('THE LABYRINTH KEEPS YOU', 640, 240, 34, '#ff8fa3', 'center', '900');
    text(`You fell in ${levelName(world.levelIndex)} after ${formatTime(world.time)}.`, 640, 286, 18, '#dbe6f5', 'center', '600');
    text(`Gems ${world.gemsCollected}/${world.level.gems.length} · keys ${world.keysCollected}/${world.level.keys.length} · score ${world.score}`, 640, 320, 17, '#9fb3c8', 'center', '600');
    text('Tip: locked doors block hunters too. Bait a chase, then slip through.', 640, 362, 15, '#ffd94d', 'center', '600');
    text('The Star Compass reveals the whole map for 10 seconds.', 640, 388, 15, '#aebdd2', 'center', '600');
    getButtons(SCREEN_DEAD, view).forEach((rect, i) => {
      button(rect, rect.id === 'replay' ? '↻ RETRY' : 'LEVELS', view.menuIndex === i);
    });
  }

  function drawVictory(world, view) {
    drawBackdrop(world, 0);
    panel(290, 110, 700, 490);
    text('🏆', 640, 180, 54, '#ffd94d', 'center');
    text('LABYRINTH MASTERED!', 640, 238, 40, '#ffd94d', 'center', '900');
    text('All 24 levels cleared across the four worlds.', 640, 280, 19, '#dbe6f5', 'center', '600');
    text(`Total stars ${totalStars(view.save)} / ${COUNTS.levels * 3}`, 640, 340, 24, '#ffffff', 'center', '800');
    text(`Campaign score ${view.save.campaignScore}`, 640, 380, 24, '#ffffff', 'center', '800');
    text(`Achievements ${view.save.achievements.length} / ${COUNTS.achievements}`, 640, 420, 24, '#ffffff', 'center', '800');
    text('Replay any level to chase the missing stars.', 640, 470, 16, '#9fb3c8', 'center', '600');
    getButtons(SCREEN_VICTORY, view).forEach((rect, i) => {
      button(rect, rect.id === 'levels' ? 'LEVELS' : 'TITLE', view.menuIndex === i);
    });
  }

  function drawPaused(world, view) {
    drawPlay(world, view, 0);
    ctx.fillStyle = 'rgba(4,8,16,0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(440, 210, 400, 330);
    text('PAUSED', 640, 262, 36, '#ffffff', 'center', '900');
    text(`${levelName(world.levelIndex)} · ${formatTime(world.time)} · score ${world.score}`, 640, 296, 15, '#9fb3c8', 'center', '600');
    const labels = { resume: '▶ RESUME', replay: '↻ RESTART LEVEL', levels: 'LEVEL SELECT' };
    getButtons(SCREEN_PAUSED, view).forEach((rect, i) => button(rect, labels[rect.id], view.menuIndex === i));
  }

  return {
    draw(world, view) {
      const now = performance.now() / 1000;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#05070d';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
      ctx.beginPath();
      ctx.rect(0, 0, FIELD.width, FIELD.height);
      ctx.clip();
      switch (view.screen) {
        case SCREEN_TITLE: drawTitle(world, view, now); break;
        case SCREEN_HOWTO: drawHowto(world, view); break;
        case SCREEN_SELECT: drawSelect(world, view); break;
        case SCREEN_ACHIEVEMENTS: drawAchievements(world, view); break;
        case SCREEN_PLAY: drawPlay(world, view, now); break;
        case SCREEN_PAUSED: drawPaused(world, view); break;
        case SCREEN_COMPLETE: drawComplete(world, view); break;
        case SCREEN_DEAD: drawDead(world, view); break;
        case SCREEN_VICTORY: drawVictory(world, view); break;
        default: drawPlay(world, view, now); break;
      }
      if (view.toast) {
        panel(390, 86, 500, 44, 'rgba(20,26,10,0.92)', 'rgba(255,217,77,0.6)');
        text(view.toast, 640, 109, 16, '#ffe9a8', 'center', '800');
      }
    },
  };
}
