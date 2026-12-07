// ai.js — the brains of the other nine players: the red team's pressing and
// shooting, the blue teammates' support runs, and both goalkeepers.
// Every AI player chases a target point each frame; the match code moves it
// there, so this file only decides where to go and when to kick.

import {
  DIFFICULTIES,
  FORMATION,
  GOAL_HALF,
  PITCH,
  PITCH_CENTER_X,
  PITCH_CENTER_Y,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  angleTo,
  clamp,
  distance,
  pitchPoint,
} from './config.js';
import { ballSpeed, kickBall } from './physics.js';

function formationSpot(player, ball, teamAttacksRight) {
  const base = FORMATION[player.role];
  const fx = teamAttacksRight ? base.x : 1 - base.x;
  // The whole shape leans toward the ball: a team pushes up when it attacks.
  const lean = clamp((ball.x - PITCH_CENTER_X) / PITCH.width, -0.5, 0.5) * 0.22;
  const spot = pitchPoint(clamp(fx + lean, 0.03, 0.97), base.y);
  // Forwards drift toward the ball's lane; defenders stay home.
  if (player.role >= 3) spot.y += (ball.y - spot.y) * 0.25;
  return spot;
}

function moveToward(player, tx, ty, dt, speedScale) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return;
  const speed = PLAYER_SPEED * speedScale;
  const step = Math.min(dist, speed * dt);
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.facing = Math.atan2(dy, dx);
}

// The nearest outfield player on a team to the ball.
export function nearestOutfield(players, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.role === 0) continue;
    const d = distance(p.x, p.y, ball.x, ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

// A goalkeeper guards its line, tracks the ball's height, and rushes a slow
// ball that comes within reach — then clears it upfield.
export function updateGoalkeeper(keeper, ball, dt, difficulty, teamAttacksRight) {
  const goalX = teamAttacksRight
    ? PITCH.x + 14
    : PITCH.x + PITCH.width - 14;
  const diff = DIFFICULTIES[difficulty];
  const reach = 150 * diff.gkReach;
  const ballDist = distance(keeper.x, keeper.y, ball.x, ball.y);

  if (ball.owner === keeper) {
    const upfield = teamAttacksRight ? 0 : Math.PI;
    kickBall(ball, upfield + (Math.random() - 0.5) * 0.4, 0.55);
    ball.lastTouch = keeper.team;
    return;
  }

  if (!ball.owner && ballDist < reach && ballSpeed(ball) < 420) {
    moveToward(keeper, ball.x, ball.y, dt, 1.15 * diff.aiSpeed);
    return;
  }

  // Hold the line: a step off the post toward the ball, tracking its height.
  const trackY = clamp(ball.y, PITCH_CENTER_Y - GOAL_HALF - 10, PITCH_CENTER_Y + GOAL_HALF + 10);
  const guardX = goalX + (teamAttacksRight ? 1 : -1) * 0; // on the line
  const targetY = PITCH_CENTER_Y + (trackY - PITCH_CENTER_Y) * 0.55;
  moveToward(keeper, guardX, targetY, dt, 1.1 * diff.aiSpeed);
}

// The red team, and the blue teammates the human does not control.
export function updateAiPlayer(player, state, dt) {
  const { ball, difficulty } = state;
  const diff = DIFFICULTIES[difficulty];
  const speedScale = diff.aiSpeed * (player.team === 'away' ? 1 : 0.92);
  const teamAttacksRight = player.team === 'home';
  const attackGoalX = teamAttacksRight ? PITCH.x + PITCH.width : PITCH.x;
  const attackGoalY = PITCH_CENTER_Y;

  if (ball.owner === player) {
    // With the ball: dribble at the goal, shoot in range, pass when pressed.
    const distToGoal = distance(player.x, player.y, attackGoalX, attackGoalY);
    const shootRange = player.team === 'away' ? 300 : 340;
    const nearestFoe = nearestFoeTo(player, state);
    const pressed = nearestFoe && distance(player.x, player.y, nearestFoe.x, nearestFoe.y) < 55;
    if (distToGoal < shootRange && Math.random() < diff.aiReact * dt * 0.9) {
      const err = (Math.random() - 0.5) * 2 * diff.shotError;
      const angle = angleTo(player.x, player.y, attackGoalX, attackGoalY + err);
      kickBall(ball, angle, 0.85);
      ball.lastTouch = player.team;
      state.sounds.kick(0.9);
      return;
    }
    if (pressed && Math.random() < diff.aiReact * dt * 3) {
      passToTeammate(player, state);
      return;
    }
    moveToward(player, attackGoalX, attackGoalY + (player.y - attackGoalY) * 0.4, dt, speedScale);
    return;
  }

  if (ball.owner && ball.owner.team === player.team) {
    // A teammate has it: spread out to offer a passing lane.
    const spot = formationSpot(player, ball, teamAttacksRight);
    const laneX = spot.x + (teamAttacksRight ? 60 : -60);
    moveToward(player, laneX, spot.y, dt, speedScale);
    return;
  }

  // The ball is loose or the other team has it: the nearest player presses,
  // the rest fall back into shape.
  const chaser = nearestOutfield(state.players.filter((p) => p.team === player.team), ball);
  if (chaser === player) {
    const intercept = predictBall(ball, 0.35);
    moveToward(player, intercept.x, intercept.y, dt, speedScale * 1.05);
  } else {
    const spot = formationSpot(player, ball, teamAttacksRight);
    moveToward(player, spot.x, spot.y, dt, speedScale * 0.85);
  }
}

function nearestFoeTo(player, state) {
  let best = null;
  let bestDist = Infinity;
  for (const p of state.players) {
    if (p.team === player.team) continue;
    const d = distance(p.x, p.y, player.x, player.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function predictBall(ball, seconds) {
  if (ball.owner) return { x: ball.owner.x, y: ball.owner.y };
  return {
    x: clamp(ball.x + ball.vx * seconds, PITCH.x, PITCH.x + PITCH.width),
    y: clamp(ball.y + ball.vy * seconds, PITCH.y, PITCH.y + PITCH.height),
  };
}

// Pass to the teammate in the best space: furthest upfield with a clear lane.
export function passToTeammate(player, state) {
  const { ball } = state;
  const mates = state.players.filter((p) => p.team === player.team && p !== player && p.role !== 0);
  if (mates.length === 0) return false;
  const teamAttacksRight = player.team === 'home';
  const scored = mates.map((m) => {
    const upfield = teamAttacksRight ? m.x : PITCH.x + PITCH.width - m.x;
    const openness = nearestFoeDistance(m, state);
    return { mate: m, score: upfield * 0.6 + openness };
  });
  scored.sort((a, b) => b.score - a.score);
  const target = scored[0].mate;
  const diff = DIFFICULTIES[state.difficulty];
  const err = (Math.random() - 0.5) * 2 * diff.passError;
  const angle = angleTo(player.x, player.y, target.x, target.y + err);
  kickBall(ball, angle, 0.55);
  ball.lastTouch = player.team;
  state.sounds.kick(0.5);
  return true;
}

function nearestFoeDistance(player, state) {
  let best = Infinity;
  for (const p of state.players) {
    if (p.team === player.team) continue;
    best = Math.min(best, distance(p.x, p.y, player.x, player.y));
  }
  return best;
}

// Where a player stands at kickoff, from its formation spot.
export function kickoffSpot(player, teamAttacksRight) {
  const base = FORMATION[player.role];
  const fx = teamAttacksRight ? base.x : 1 - base.x;
  const spot = pitchPoint(fx, base.y);
  if (player.role === 3) spot.x = PITCH_CENTER_X + (teamAttacksRight ? -30 : 30);
  return spot;
}

export { PLAYER_RADIUS };
