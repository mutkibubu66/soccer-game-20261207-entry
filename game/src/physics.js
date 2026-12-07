// physics.js — the ball: friction, bounces off the posts and the lines,
// and the moment it crosses a goal line inside the mouth. Players trap a
// slow ball that comes close; a kick sends it flying with a capped speed.

import {
  BALL_FRICTION,
  BALL_MAX_SPEED,
  BALL_RADIUS,
  CONTROL_RADIUS,
  GOAL_DEPTH,
  GOAL_HALF,
  PITCH,
  PITCH_CENTER_Y,
  clamp,
} from './config.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH_CENTER_Y,
    vx: 0,
    vy: 0,
    owner: null, // the player currently dribbling it, or null when loose
    lastTouch: null, // team short code of the last player to touch it
    trail: [], // recent positions, drawn as a motion blur when it flies
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

// A kick from (x, y) toward an angle, with power 0..1 of the shot ceiling.
export function kickBall(ball, angle, power) {
  const speed = Math.min(BALL_MAX_SPEED, 260 + power * 720);
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.owner = null;
}

// One step of ball motion. Returns 'home' or 'away' when a goal is scored
// (the team that scored), or null when play goes on.
export function updateBall(ball, dt) {
  if (ball.owner) {
    // A dribbled ball rides a step ahead of its owner's feet.
    const owner = ball.owner;
    ball.x = owner.x + Math.cos(owner.facing) * 20;
    ball.y = owner.y + Math.sin(owner.facing) * 20;
    ball.vx = 0;
    ball.vy = 0;
    pushTrail(ball);
    return null;
  }

  const damping = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= damping;
  ball.vy *= damping;
  if (ballSpeed(ball) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  pushTrail(ball);

  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.height;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  const mouthTop = PITCH_CENTER_Y - GOAL_HALF;
  const mouthBottom = PITCH_CENTER_Y + GOAL_HALF;

  // Top and bottom touchlines: the ball bounces back into play.
  if (ball.y - BALL_RADIUS < top) {
    ball.y = top + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.72;
  }
  if (ball.y + BALL_RADIUS > bottom) {
    ball.y = bottom - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }

  // The goalposts are solid round pegs: the ball bounces off them.
  for (const postY of [mouthTop, mouthBottom]) {
    for (const postX of [left, right]) {
      const dx = ball.x - postX;
      const dy = ball.y - postY;
      const dist = Math.hypot(dx, dy);
      const minDist = BALL_RADIUS + 5;
      if (dist > 0 && dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = postX + nx * minDist;
        ball.y = postY + ny * minDist;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.8;
          ball.vy *= 0.8;
        }
      }
    }
  }

  // Behind each goal line, outside the mouth, the ball bounces back.
  if (ball.x - BALL_RADIUS < left && (ball.y < mouthTop || ball.y > mouthBottom)) {
    ball.x = left + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.72;
  }
  if (ball.x + BALL_RADIUS > right && (ball.y < mouthTop || ball.y > mouthBottom)) {
    ball.x = right - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.72;
  }

  // Inside the mouth and over the line: a goal. The line itself decides it,
  // so a shot that beats the keeper always counts, however hard it was hit.
  if (ball.x < left && ball.y > mouthTop && ball.y < mouthBottom) return 'away'; // red scores in the left goal
  if (ball.x > right && ball.y > mouthTop && ball.y < mouthBottom) return 'home'; // blue scores in the right goal
  return null;
}

function pushTrail(ball) {
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 10) ball.trail.shift();
}

// Can this player trap the loose ball right now?
export function canTrap(player, ball) {
  if (ball.owner) return false;
  if (ballSpeed(ball) > 620) return false;
  return Math.hypot(ball.x - player.x, ball.y - player.y) < CONTROL_RADIUS + 6;
}

export function clampToPitch(player, radius) {
  player.x = clamp(player.x, PITCH.x + radius, PITCH.x + PITCH.width - radius);
  player.y = clamp(player.y, PITCH.y + radius, PITCH.y + PITCH.height - radius);
}
