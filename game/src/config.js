// config.js — every number that tunes Striker's Cup, the 5-a-side soccer game.
// One place for pitch geometry, teams, difficulties and physics tuning so the
// rest of the game reads like soccer, not arithmetic.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// The pitch lives below the scoreboard strip at the top of the canvas.
export const PITCH = { x: 70, y: 100, width: 1140, height: 540 };
export const PITCH_CENTER_X = PITCH.x + PITCH.width / 2;
export const PITCH_CENTER_Y = PITCH.y + PITCH.height / 2;

export const GOAL_HALF = 70; // half the height of a goal mouth, in pixels
export const GOAL_DEPTH = 28; // how far a goal net sticks out past the line
export const MATCH_SECONDS = 120; // a 2:00 match
export const GOAL_BANNER_SECONDS = 2.6;

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;
export const PLAYER_SPEED = 235; // px per second at full stamina
export const SPRINT_MULTIPLIER = 1.22;
export const BALL_FRICTION = 0.55; // exponential damping per second: shots keep their pace
export const BALL_MAX_SPEED = 980;
export const SHOT_POWER = 880;
export const PASS_POWER = 520;
export const CONTROL_RADIUS = 26; // how close a player must be to trap the ball
export const TACKLE_RADIUS = 36;
export const TACKLE_COOLDOWN = 0.9;

// Stamina: sprinting drains it, standing still refills it, and a tired
// player runs slower. It rewards shaping a move instead of chasing forever.
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 26; // per second while sprinting
export const STAMINA_REGEN = 16; // per second while not sprinting

export const DIFFICULTIES = {
  amateur: { label: 'Amateur', blurb: 'Relaxed defending, generous keeper', aiSpeed: 0.72, aiReact: 0.55, shotError: 95, gkReach: 0.7, passError: 60 },
  pro: { label: 'Pro', blurb: 'A fair fight, end to end', aiSpeed: 1.0, aiReact: 0.9, shotError: 46, gkReach: 1.0, passError: 30 },
  world: { label: 'World Class', blurb: 'Fast, ruthless, clinical', aiSpeed: 1.14, aiReact: 1.25, shotError: 22, gkReach: 1.25, passError: 12 },
};
export const DIFFICULTY_ORDER = ['amateur', 'pro', 'world'];

export const HOME_TEAM = {
  name: 'Azure FC',
  short: 'AZU',
  colour: '#2563eb',
  dark: '#1e40af',
  trim: '#ffffff',
  attacksRight: true,
  names: ['Rafi', 'Tanvir', 'Sakib', 'Arif', 'Nabil'],
  numbers: [1, 4, 5, 9, 10],
};

export const AWAY_TEAM = {
  name: 'Crimson FC',
  short: 'CRI',
  colour: '#dc2626',
  dark: '#991b1b',
  trim: '#ffffff',
  attacksRight: false,
  names: ['Rohan', 'Kabir', 'Imran', 'Farhan', 'Zayan'],
  numbers: [1, 2, 6, 8, 11],
};

// Formation spots as fractions across the pitch, from each team's own goal.
// [goalkeeper, left back, right back, left forward, right forward]
export const FORMATION = [
  { x: 0.04, y: 0.5 },
  { x: 0.24, y: 0.28 },
  { x: 0.24, y: 0.72 },
  { x: 0.44, y: 0.3 },
  { x: 0.44, y: 0.7 },
];

export function pitchPoint(fx, fy) {
  return { x: PITCH.x + fx * PITCH.width, y: PITCH.y + fy * PITCH.height };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

export function formatClock(secondsLeft) {
  const total = Math.max(0, Math.ceil(secondsLeft));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function formatMinute(elapsedSeconds) {
  return `${Math.max(1, Math.floor(elapsedSeconds / 60) + 1)}'`;
}
