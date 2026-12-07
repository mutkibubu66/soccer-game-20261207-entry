// main.js — Striker's Cup entry point: the game loop, the human player's
// controls, and the screen flow (menu → playing → goal → full time).
// It owns no soccer rules itself; match.js, ai.js and physics.js do.

import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  DIFFICULTY_ORDER,
  GOAL_HALF,
  PASS_POWER,
  PITCH,
  PITCH_CENTER_X,
  PITCH_CENTER_Y,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  SHOT_POWER,
  SPRINT_MULTIPLIER,
  STAMINA_DRAIN,
  STAMINA_MAX,
  STAMINA_REGEN,
  TACKLE_COOLDOWN,
  TACKLE_RADIUS,
  angleTo,
  clamp,
  distance,
} from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { canTrap, createBall, kickBall, updateBall, clampToPitch, ballSpeed } from './physics.js';
import { createMatch, endMatch, pickControlled, registerGoal, resetKickoff, tickMatchClock } from './match.js';
import { passToTeammate, updateAiPlayer, updateGoalkeeper } from './ai.js';
import { drawScene } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sounds = new SoundBank();

let match = createMatch('pro');
match.sounds = sounds;
let lastTime = performance.now();
let frameCount = 0;

// ---- starting and restarting ------------------------------------------------

function startMatch(difficulty) {
  match = createMatch(difficulty);
  match.sounds = sounds;
  match.screen = 'playing';
  sounds.ensure();
  sounds.whistle(1);
}

function restartMatch() {
  startMatch(match.difficulty);
}

// ---- the human player's actions --------------------------------------------

function humanShoot(targetX, targetY) {
  const player = match.controlled;
  const ball = match.ball;
  if (!player || ball.owner !== player) return;
  const dist = distance(player.x, player.y, targetX, targetY);
  const power = clamp(0.55 + dist / 900, 0.55, 1);
  const angle = angleTo(player.x, player.y, targetX, targetY);
  kickBall(ball, angle, power);
  ball.lastTouch = 'home';
  sounds.kick(power);
  player.facing = angle;
}

function shootAtGoal() {
  // Aim at the far post the keeper guards least: pick a spot in the mouth.
  const goalX = PITCH.x + PITCH.width;
  const aimY = PITCH_CENTER_Y + (Math.random() < 0.5 ? -1 : 1) * (GOAL_HALF - 18) * Math.random();
  humanShoot(goalX, aimY);
}

function humanPassOrTackle() {
  const player = match.controlled;
  const ball = match.ball;
  if (!player) return;
  if (ball.owner === player) {
    if (passToTeammate(player, match)) return;
    // Nobody to pass to: knock it forward into space instead.
    kickBall(ball, player.facing, 0.5);
    ball.lastTouch = 'home';
    sounds.kick(0.5);
    return;
  }
  // Defending: a tackle steals the ball from a carrier within reach.
  if (player.tackleCooldown > 0) return;
  const carrier = ball.owner;
  if (carrier && carrier.team === 'away' && distance(player.x, player.y, carrier.x, carrier.y) < TACKLE_RADIUS) {
    ball.owner = player;
    ball.lastTouch = 'home';
    player.tackleCooldown = TACKLE_COOLDOWN;
    sounds.kick(0.35);
  }
}

function moveControlled(dt) {
  const player = match.controlled;
  if (!player) return;
  const move = input.moveVector();
  const sprinting = input.sprinting && (move.x !== 0 || move.y !== 0);
  if (sprinting && player.stamina > 0) player.stamina = Math.max(0, player.stamina - STAMINA_DRAIN * dt);
  else player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN * dt);
  const staminaFactor = 0.72 + 0.28 * (player.stamina / STAMINA_MAX);
  const speed = PLAYER_SPEED * (sprinting && player.stamina > 0 ? SPRINT_MULTIPLIER : 1) * staminaFactor;
  player.x += move.x * speed * dt;
  player.y += move.y * speed * dt;
  if (move.x !== 0 || move.y !== 0) player.facing = Math.atan2(move.y, move.x);
  clampToPitch(player, PLAYER_RADIUS);
  if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
}

// ---- one frame of play ------------------------------------------------------

function updatePlaying(dt) {
  moveControlled(dt);

  // The human's buttons: shoot, pass/tackle, and click-to-aim shooting.
  if (input.wasPressed(' ')) shootAtGoal();
  if (input.wasPressed('x') || input.wasPressed('shift')) humanPassOrTackle();
  const click = input.clickedPoint();
  if (click && match.ball.owner === match.controlled) {
    humanShoot(click.x, click.y);
  }

  // The other nine players think, then everybody traps a loose ball.
  for (const player of match.players) {
    if (player.team === 'home' && player === match.controlled) continue;
    if (player.role === 0) {
      updateGoalkeeper(player, match.ball, dt, match.difficulty, player.team === 'home');
    } else {
      updateAiPlayer(player, match, dt);
    }
    clampToPitch(player, PLAYER_RADIUS);
  }
  separatePlayers();
  pickControlled(match);

  if (!match.ball.owner) {
    let best = null;
    let bestDist = Infinity;
    for (const player of match.players) {
      const d = distance(player.x, player.y, match.ball.x, match.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    if (best && canTrap(best, match.ball)) {
      match.ball.owner = best;
      match.ball.lastTouch = best.team;
      if (best.team === 'home') match.controlled = best;
    }
  }

  const goal = updateBall(match.ball, dt);
  if (goal) {
    registerGoal(match, goal);
    return;
  }
  tickMatchClock(match, dt);
}

// Players are solid: push overlapping pairs apart so nobody stacks. The ball
// carrier barges through, though — a pressing defender slows a dribble by
// tackling for the ball, never by standing in the carrier's way and
// cancelling every step the carrier takes.
function separatePlayers() {
  const players = match.players;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 2;
      if (dist > 0 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        const aHasBall = match.ball.owner === a;
        const bHasBall = match.ball.owner === b;
        if (aHasBall && !bHasBall) {
          b.x += nx * push * 2;
          b.y += ny * push * 2;
        } else if (bHasBall && !aHasBall) {
          a.x -= nx * push * 2;
          a.y -= ny * push * 2;
        } else {
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }
}

// ---- screens ----------------------------------------------------------------

function updateMenu() {
  for (const [index, key] of DIFFICULTY_ORDER.entries()) {
    if (input.clickedButton(`difficulty-${key}`) || input.wasPressed(String(index + 1))) {
      match.difficulty = key;
      sounds.ensure();
      sounds.click();
    }
  }
  if (input.clickedButton('kickoff') || input.wasPressed('enter') || input.wasPressed(' ')) {
    startMatch(match.difficulty);
  }
}

function updatePaused() {
  if (input.wasPressed('p') || input.clickedButton('resume')) {
    match.screen = 'playing';
    sounds.click();
  }
  if (input.wasPressed('r')) restartMatch();
}

function updateEnded() {
  if (input.wasPressed('r') || input.clickedButton('play-again')) restartMatch();
}

function update(dt) {
  if (input.wasPressed('m')) sounds.setMuted(!sounds.muted);
  if (match.screen === 'menu') updateMenu();
  else if (match.screen === 'playing') {
    if (input.wasPressed('p')) {
      match.screen = 'paused';
    } else if (input.wasPressed('r')) {
      restartMatch();
    } else {
      updatePlaying(dt);
    }
  } else if (match.screen === 'goal') {
    if (input.wasPressed('r')) restartMatch();
    else tickMatchClock(match, dt);
  } else if (match.screen === 'paused') updatePaused();
  else if (match.screen === 'ended') updateEnded();
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  frameCount++;
  update(dt);
  drawScene(ctx, match, input);
  input.endFrame();
  requestAnimationFrame(frame);
}

// ---- playtest hooks ---------------------------------------------------------
// Only used by the maker's own screenshot script: they jump the real game to
// a real state (a goal, the final whistle) so its screens can be captured.
// They call the same functions the game itself calls; they add no gameplay.

window.__soccer = {
  get match() {
    return match;
  },
  start(difficulty) {
    startMatch(difficulty);
  },
  goal(team) {
    if (match.screen === 'playing') registerGoal(match, team);
  },
  setClock(seconds) {
    match.clock = seconds;
  },
  state() {
    return {
      screen: match.screen,
      score: `${match.homeScore}-${match.awayScore}`,
      clock: match.clock,
      scorers: match.scorers.map((s) => `${s.minute} ${s.name}`),
      ball: {
        x: Math.round(match.ball.x),
        y: Math.round(match.ball.y),
        owner: match.ball.owner ? `${match.ball.owner.team}:${match.ball.owner.name}` : null,
        speed: Math.round(Math.hypot(match.ball.vx, match.ball.vy)),
      },
      controlled: match.controlled ? `${match.controlled.name} (${Math.round(match.controlled.x)},${Math.round(match.controlled.y)})` : null,
      frames: frameCount,
      keys: Array.from(input.keys),
      move: input.moveVector(),
      stamina: match.controlled ? Math.round(match.controlled.stamina) : null,
    };
  },
};

requestAnimationFrame(frame);
