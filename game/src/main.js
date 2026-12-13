// Boot and the one loop. The world advances in fixed 1/60 s steps; this file owns
// the screens around it (title, how-to-play, level select, achievements, pause,
// level clear, game over, victory), the saved progress in localStorage, the
// achievement checks, and turning world events into sound and announcements.
//
// ?shot=title|play|late|complete stages that scene for a screenshot (shots.js).
import { ACHIEVEMENTS, COUNTS, SAVE_KEY, STEP, WORLDS, levelName, worldOf } from './config.js';
import { RUN_COMPLETE, RUN_DEAD, createWorld } from './world.js';
import {
  ACTION_BACK, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput,
} from './input.js';
import {
  SCREEN_ACHIEVEMENTS, SCREEN_COMPLETE, SCREEN_DEAD, SCREEN_HOWTO, SCREEN_PAUSED,
  SCREEN_PLAY, SCREEN_SELECT, SCREEN_TITLE, SCREEN_VICTORY, createRenderer,
  formatTime, getButtons,
} from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas);
const audio = createAudio();

function freshSave() {
  return {
    unlocked: 1,
    stars: {},
    best: {},
    achievements: [],
    stats: { doorsOpened: 0 },
    campaignScore: 0,
    muted: false,
  };
}

function loadSave() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(SAVE_KEY) || 'null');
    if (!parsed || typeof parsed !== 'object') return freshSave();
    return { ...freshSave(), ...parsed, stats: { ...freshSave().stats, ...(parsed.stats || {}) } };
  } catch {
    return freshSave();
  }
}

function storeSave() {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(view.save));
  } catch {
    // Storage can be off (private windows): progress then lasts this visit only.
  }
}

const view = {
  screen: SCREEN_TITLE,
  save: loadSave(),
  menuIndex: 0,
  selected: 0,
  newAchievements: [],
  toast: null,
  touch: false,
};
audio.setMuted(view.save.muted);
view.selected = Math.min(view.save.unlocked - 1, COUNTS.levels - 1);

function announce(message) {
  status.textContent = message;
}

function totalStars() {
  return Object.values(view.save.stars).reduce((sum, n) => sum + n, 0);
}

function unlockAchievement(id) {
  if (view.save.achievements.includes(id)) return null;
  view.save.achievements.push(id);
  const achievement = ACHIEVEMENTS.find((a) => a.id === id);
  return achievement ? achievement.name : id;
}

function checkAchievements(result) {
  const earned = [];
  const tryUnlock = (id, condition) => {
    if (!condition) return;
    const name = unlockAchievement(id);
    if (name) earned.push(name);
  };
  tryUnlock('first-exit', true);
  tryUnlock('speedrunner', result.time <= result.par);
  tryUnlock('flawless', result.damage === 0);
  tryUnlock('gem-hoarder', result.gems === result.gemsTotal);
  tryUnlock('explorer', result.revealedFraction >= 0.9);
  tryUnlock('survivor', result.heartsLeft === 1);
  tryUnlock('trap-dodger', result.trapsInLevel >= 5 && result.trapDamage === 0);
  tryUnlock('power-player', result.powerupsUsed.length >= 5);
  tryUnlock('keymaster', view.save.stats.doorsOpened >= 10);
  tryUnlock('star-collector', totalStars() >= 36);
  tryUnlock('labyrinth-master', world.levelIndex === COUNTS.levels - 1);
  return earned;
}

function startLevel(levelIndex) {
  world.startLevel(levelIndex);
  view.screen = SCREEN_PLAY;
  view.menuIndex = 0;
  view.newAchievements = [];
  audio.startMusic(WORLDS[worldOf(levelIndex)]);
  if (levelIndex >= 18) {
    const name = unlockAchievement('world-tour');
    if (name) {
      view.toast = `Achievement unlocked: ${name}`;
      setTimeout(() => { view.toast = null; }, 3200);
      storeSave();
    }
  }
  announce(`${levelName(levelIndex)}. Collect every key to unseal the exit, then reach the portal.`);
}

function finishLevel() {
  const result = world.result;
  const index = world.levelIndex;
  view.save.stats.doorsOpened += result.doors;
  const previousBest = view.save.best[index];
  if (!previousBest || result.score > previousBest.score) {
    view.save.best[index] = { score: result.score, time: result.time };
  }
  view.save.stars[index] = Math.max(view.save.stars[index] || 0, result.stars);
  view.save.unlocked = Math.max(view.save.unlocked, Math.min(COUNTS.levels, index + 2));
  view.save.campaignScore = Object.values(view.save.best).reduce((sum, b) => sum + b.score, 0);
  view.newAchievements = checkAchievements(result);
  storeSave();
  view.screen = SCREEN_COMPLETE;
  view.menuIndex = 0;
  audio.stopMusic();
  announce(`Level clear. ${result.stars} stars. Score ${result.score}.`);
}

function handleWorldEvents(events) {
  for (const event of events) {
    if (event === 'gem') audio.play('gem');
    else if (event === 'key') { audio.play('key'); announce(`Key collected. ${world.keysCollected} of ${world.level.keys.length}.`); }
    else if (event === 'door') audio.play('door');
    else if (event === 'hit') { audio.play('hit'); announce(`Hit. ${world.hearts} hearts left.`); }
    else if (event === 'shield-block') audio.play('shieldBlock');
    else if (event === 'mine') audio.play('mine');
    else if (event === 'dart') audio.play('dart');
    else if (event === 'rift') audio.play('rift');
    else if (event === 'sealed') { audio.play('sealed'); announce('The exit is sealed. Collect every key first.'); }
    else if (event === 'exit-open') { audio.play('exitOpen'); announce('Exit unsealed. Reach the portal.'); }
    else if (event.startsWith('powerup:')) audio.play(event);
    else if (event === 'complete') audio.play('complete');
    else if (event === 'dead') audio.play('dead');
  }
}

function activate(buttonId) {
  audio.unlock();
  audio.play('click');
  if (buttonId === 'play') startLevel(Math.min(view.save.unlocked - 1, COUNTS.levels - 1));
  else if (buttonId === 'select' || buttonId === 'levels') {
    view.screen = SCREEN_SELECT;
    view.selected = Math.min(world.levelIndex, view.save.unlocked - 1);
  } else if (buttonId === 'howto') view.screen = SCREEN_HOWTO;
  else if (buttonId === 'achievements') view.screen = SCREEN_ACHIEVEMENTS;
  else if (buttonId === 'back' || buttonId === 'title') view.screen = SCREEN_TITLE;
  else if (buttonId === 'resume') view.screen = SCREEN_PLAY;
  else if (buttonId === 'replay') startLevel(world.levelIndex);
  else if (buttonId === 'next') {
    if (world.levelIndex >= COUNTS.levels - 1) view.screen = SCREEN_VICTORY;
    else startLevel(world.levelIndex + 1);
  } else if (buttonId.startsWith('level:')) {
    const index = Number(buttonId.split(':')[1]);
    if (index < view.save.unlocked) startLevel(index);
  }
  view.menuIndex = 0;
}

function menuButtons() {
  return getButtons(view.screen, view);
}

function handleMenuKeys(input) {
  const buttons = menuButtons();
  if (buttons.length === 0) return;
  const direction = input.direction();
  if (view.screen === SCREEN_SELECT) {
    if (direction.dx > 0.5) view.selected = Math.min(COUNTS.levels - 1, view.selected + 1);
    if (direction.dx < -0.5) view.selected = Math.max(0, view.selected - 1);
    if (direction.dy > 0.5) view.selected = Math.min(COUNTS.levels - 1, view.selected + 6);
    if (direction.dy < -0.5) view.selected = Math.max(0, view.selected - 6);
    return;
  }
  if (direction.dy > 0.5) view.menuIndex = Math.min(buttons.length - 1, view.menuIndex + 1);
  if (direction.dy < -0.5) view.menuIndex = Math.max(0, view.menuIndex - 1);
  if (direction.dx > 0.5) view.menuIndex = Math.min(buttons.length - 1, view.menuIndex + 1);
  if (direction.dx < -0.5) view.menuIndex = Math.max(0, view.menuIndex - 1);
}

let menuCooldown = 0;

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();
  world.startLevel(0);
  announce('Neon Labyrinth. Press Enter or tap Play.');

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    view.touch = input.touchActive();
    if (actions & ACTION_MUTE) {
      view.save.muted = !view.save.muted;
      audio.setMuted(view.save.muted);
      storeSave();
      view.toast = view.save.muted ? 'Sound off' : 'Sound on';
      setTimeout(() => { view.toast = null; }, 1400);
    }
    if (view.screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        view.screen = SCREEN_PAUSED;
        view.menuIndex = 0;
        announce('Paused.');
      } else if (actions & ACTION_RESTART) {
        startLevel(world.levelIndex);
      }
      return;
    }
    if (view.screen === SCREEN_PAUSED && (actions & ACTION_PAUSE)) {
      view.screen = SCREEN_PLAY;
      return;
    }
    if (click) {
      const px = click.x * 1280;
      const py = click.y * 720;
      const hit = menuButtons().find((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
      if (hit) {
        if (hit.id.startsWith('level:')) view.selected = Number(hit.id.split(':')[1]);
        activate(hit.id);
        return;
      }
    }
    if (actions & ACTION_CONFIRM) {
      if (view.screen === SCREEN_SELECT) {
        if (view.selected < view.save.unlocked) startLevel(view.selected);
      } else {
        const buttons = menuButtons();
        if (buttons[view.menuIndex]) activate(buttons[view.menuIndex].id);
      }
      return;
    }
    if ((actions & ACTION_BACK) && view.screen !== SCREEN_TITLE && view.screen !== SCREEN_PAUSED) {
      view.screen = SCREEN_TITLE;
    }
  }

  function step() {
    if (view.screen !== SCREEN_PLAY) return;
    const inputState = lastInput;
    const events = world.step(STEP, inputState);
    handleWorldEvents(events);
    if (world.state === RUN_COMPLETE) finishLevel();
    else if (world.state === RUN_DEAD) {
      view.screen = SCREEN_DEAD;
      view.menuIndex = 0;
      audio.stopMusic();
      announce('Game over. The labyrinth keeps you.');
    }
  }

  let lastInput = { dx: 0, dy: 0 };

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    menuCooldown -= 1 / 60;
    if (view.screen !== SCREEN_PLAY && menuCooldown <= 0) {
      const before = view.screen === SCREEN_SELECT ? view.selected : view.menuIndex;
      handleMenuKeys(input);
      const after = view.screen === SCREEN_SELECT ? view.selected : view.menuIndex;
      if (before !== after) menuCooldown = 0.18;
    }
    lastInput = input.direction();
    if (view.screen === SCREEN_PLAY) {
      while (accumulator >= STEP && view.screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, view);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && view.screen === SCREEN_PLAY) {
      view.screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });
  requestAnimationFrame(frame);
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(shot, world, view);
  let painted = 0;
  function paint() {
    renderer.draw(world, view);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
} else {
  runGame();
}
