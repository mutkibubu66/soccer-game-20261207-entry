// match.js — the match itself: its state machine, the 2:00 clock, goals and
// goalscorers, kickoffs, and who the human controls. The renderer and the
// loop ask this file what is happening; they never keep match facts of
// their own.

import {
  AWAY_TEAM,
  GOAL_BANNER_SECONDS,
  HOME_TEAM,
  MATCH_SECONDS,
  PITCH_CENTER_X,
  PITCH_CENTER_Y,
  formatMinute,
} from './config.js';
import { createBall } from './physics.js';
import { kickoffSpot } from './ai.js';

export function createPlayer(team, role) {
  const teamDef = team === 'home' ? HOME_TEAM : AWAY_TEAM;
  return {
    team,
    role, // 0 goalkeeper, 1-2 defenders, 3-4 forwards
    name: teamDef.names[role],
    number: teamDef.numbers[role],
    x: 0,
    y: 0,
    facing: team === 'home' ? 0 : Math.PI,
    stamina: 100,
    tackleCooldown: 0,
  };
}

export function createMatch(difficulty) {
  const players = [];
  for (const team of ['home', 'away']) {
    for (let role = 0; role < 5; role++) players.push(createPlayer(team, role));
  }
  const match = {
    difficulty,
    screen: 'menu', // menu | playing | goal | paused | ended
    players,
    ball: createBall(),
    homeScore: 0,
    awayScore: 0,
    clock: MATCH_SECONDS,
    elapsed: 0,
    goalBanner: 0,
    goalScorer: null,
    goalTeam: null,
    scorers: [], // {name, team, minute} in the order the goals came
    controlled: null, // the blue player the human moves
    kickoffTeam: 'home',
    winner: null, // 'home' | 'away' | 'draw', set at full time
    sounds: null, // set by main.js
  };
  resetKickoff(match, 'home');
  return match;
}

// Everybody back to formation; the kickoff team gets the ball at the spot.
export function resetKickoff(match, teamWithBall) {
  for (const player of match.players) {
    const spot = kickoffSpot(player, player.team === 'home');
    player.x = spot.x;
    player.y = spot.y;
    player.facing = player.team === 'home' ? 0 : Math.PI;
    player.tackleCooldown = 0;
  }
  match.ball = createBall();
  const kicker = match.players.find((p) => p.team === teamWithBall && p.role === 3);
  match.ball.x = PITCH_CENTER_X;
  match.ball.y = PITCH_CENTER_Y;
  match.ball.owner = kicker;
  match.ball.lastTouch = teamWithBall;
  match.kickoffTeam = teamWithBall;
  match.controlled = match.players.find((p) => p.team === 'home' && p.role === 3);
  if (kicker) kicker.facing = kicker.team === 'home' ? 0 : Math.PI;
}

// The human always controls the blue outfield player nearest the ball.
// Keepers are never handed to the human: they guard the line on their own.
export function pickControlled(match) {
  const ball = match.ball;
  let best = null;
  let bestDist = Infinity;
  for (const player of match.players) {
    if (player.team !== 'home' || player.role === 0) continue;
    const d = Math.hypot(ball.x - player.x, ball.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  if (best && best !== match.controlled) match.controlled = best;
}

// A goal has crossed the line: record it, celebrate, then kick off again.
export function registerGoal(match, scoringTeam) {
  const scorer = nearestScorer(match, scoringTeam);
  if (scoringTeam === 'home') match.homeScore += 1;
  else match.awayScore += 1;
  const entry = {
    name: scorer ? scorer.name : scoringTeam === 'home' ? HOME_TEAM.name : AWAY_TEAM.name,
    team: scoringTeam,
    minute: formatMinute(match.elapsed),
  };
  match.scorers.push(entry);
  match.goalScorer = entry;
  match.goalTeam = scoringTeam;
  match.goalBanner = GOAL_BANNER_SECONDS;
  match.screen = 'goal';
  if (match.sounds) match.sounds.cheer();
}

// The scorer is the player of that team nearest the ball as it crossed the
// line — almost always the shooter, since the shot came from their boot.
function nearestScorer(match, team) {
  let best = null;
  let bestDist = Infinity;
  for (const player of match.players) {
    if (player.team !== team || player.role === 0) continue;
    const d = Math.hypot(match.ball.x - player.x, match.ball.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}

// One tick of the match clock and the goal banner. Returns true at full time.
export function tickMatchClock(match, dt) {
  if (match.screen === 'goal') {
    match.goalBanner -= dt;
    if (match.goalBanner <= 0) {
      resetKickoff(match, match.goalTeam === 'home' ? 'away' : 'home');
      match.screen = 'playing';
    }
    return false;
  }
  if (match.screen !== 'playing') return false;
  match.clock -= dt;
  match.elapsed += dt;
  if (match.clock <= 0) {
    match.clock = 0;
    endMatch(match);
    return true;
  }
  return false;
}

export function endMatch(match) {
  match.screen = 'ended';
  match.ball.owner = null;
  if (match.homeScore > match.awayScore) match.winner = 'home';
  else if (match.awayScore > match.homeScore) match.winner = 'away';
  else match.winner = 'draw';
  if (match.sounds) match.sounds.whistle(3);
}

export function resultText(match) {
  if (match.winner === 'home') return 'YOU WIN!';
  if (match.winner === 'away') return 'CRIMSON FC WIN';
  return "IT'S A DRAW";
}

export function scoreLine(match) {
  return `${match.homeScore} - ${match.awayScore}`;
}
