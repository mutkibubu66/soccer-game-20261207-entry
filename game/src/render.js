// render.js — everything the eye sees: the striped pitch with its markings,
// the goals and their nets, the players and the ball with their shadows, the
// scoreboard and clock, and the menu, goal and full-time screens. All drawing
// is canvas 2D, no images, so the game renders the same offline anywhere.

import {
  AWAY_TEAM,
  BALL_RADIUS,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  DIFFICULTIES,
  DIFFICULTY_ORDER,
  GOAL_DEPTH,
  GOAL_HALF,
  HOME_TEAM,
  PITCH,
  PITCH_CENTER_X,
  PITCH_CENTER_Y,
  PLAYER_RADIUS,
  STAMINA_MAX,
  formatClock,
} from './config.js';
import { ballSpeed } from './physics.js';
import { resultText, scoreLine } from './match.js';

const STRIPES = 12;

export function drawScene(ctx, match, input) {
  // Fresh buttons each frame: the update that runs next reads the ones drawn
  // now, so stale rectangles from a previous screen never answer a click.
  input.buttons.clear();
  drawPitch(ctx);
  drawGoals(ctx);
  drawBall(ctx, match.ball);
  for (const player of match.players) drawPlayer(ctx, player, match);
  drawScoreboard(ctx, match);
  if (match.screen === 'menu') drawMenu(ctx, match, input);
  else if (match.screen === 'goal') drawGoalBanner(ctx, match);
  else if (match.screen === 'paused') drawPaused(ctx, input);
  else if (match.screen === 'ended') drawEndScreen(ctx, match, input);
}

function drawPitch(ctx) {
  // Mown stripes, alternating light and dark green.
  for (let i = 0; i < STRIPES; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(PITCH.x + (i * PITCH.width) / STRIPES, PITCH.y, PITCH.width / STRIPES, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  // Touchlines and halfway line.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTER_X, PITCH.y);
  ctx.lineTo(PITCH_CENTER_X, PITCH.y + PITCH.height);
  ctx.stroke();
  // Centre circle and spot.
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH_CENTER_Y - 130, 150, 260);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH_CENTER_Y - 78, 62, 156);
    ctx.beginPath();
    ctx.arc(x0 + dir * 150, PITCH_CENTER_Y, 70, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs: a quarter circle inside the pitch at each corner.
  const corners = [
    { x: PITCH.x, y: PITCH.y, from: 0, to: Math.PI / 2 },
    { x: PITCH.x + PITCH.width, y: PITCH.y, from: Math.PI / 2, to: Math.PI },
    { x: PITCH.x, y: PITCH.y + PITCH.height, from: -Math.PI / 2, to: 0 },
    { x: PITCH.x + PITCH.width, y: PITCH.y + PITCH.height, from: Math.PI, to: Math.PI * 1.5 },
  ];
  for (const corner of corners) {
    ctx.beginPath();
    ctx.arc(corner.x, corner.y, 16, corner.from, corner.to);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  // A goal is a white frame with a net: crosshatch lines behind the mouth.
  for (const side of [0, 1]) {
    const lineX = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const outX = side === 0 ? lineX - GOAL_DEPTH : lineX + GOAL_DEPTH;
    const top = PITCH_CENTER_Y - GOAL_HALF;
    const bottom = PITCH_CENTER_Y + GOAL_HALF;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(lineX, outX), top, GOAL_DEPTH, GOAL_HALF * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let y = top + 10; y < bottom; y += 14) {
      ctx.beginPath();
      ctx.moveTo(lineX, y);
      ctx.lineTo(outX, y);
      ctx.stroke();
    }
    for (let x = Math.min(lineX, outX) + 7; x < Math.max(lineX, outX); x += 9) {
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lineX, top);
    ctx.lineTo(outX, top);
    ctx.lineTo(outX, bottom);
    ctx.lineTo(lineX, bottom);
    ctx.stroke();
  }
}

function drawPlayer(ctx, player, match) {
  const team = player.team === 'home' ? HOME_TEAM : AWAY_TEAM;
  // Shadow on the grass.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x + 3, player.y + PLAYER_RADIUS + 4, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Kit: a coloured disc with a darker ring and a white number.
  ctx.fillStyle = team.colour;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
  // The controlled player gets a ring, an arrow and a stamina bar.
  if (match.controlled === player && (match.screen === 'playing' || match.screen === 'goal')) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - PLAYER_RADIUS - 16);
    ctx.lineTo(player.x - 6, player.y - PLAYER_RADIUS - 26);
    ctx.lineTo(player.x + 6, player.y - PLAYER_RADIUS - 26);
    ctx.closePath();
    ctx.fill();
    // Stamina bar above the player.
    const barW = 34;
    const barX = player.x - barW / 2;
    const barY = player.y - PLAYER_RADIUS - 34;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, 6);
    ctx.fillStyle = player.stamina > 30 ? '#4ade80' : '#f87171';
    ctx.fillRect(barX, barY, barW * (player.stamina / STAMINA_MAX), 4);
  }
  // Goalkeepers wear a yellow kit so they read at a glance.
  if (player.role === 0) {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(String(player.number), player.x, player.y + 0.5);
  }
}

function drawBall(ctx, ball) {
  // Motion blur when it flies, then a shadow and the classic black-and-white ball.
  const speed = ballSpeed(ball);
  if (speed > 320) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ball.trail[0]?.x ?? ball.x, ball.trail[0]?.y ?? ball.y);
    ctx.lineTo(ball.x, ball.y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + BALL_RADIUS + 3, BALL_RADIUS, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - 5, ball.y - 4, 1.6, 0, Math.PI * 2);
  ctx.arc(ball.x + 5, ball.y - 3, 1.6, 0, Math.PI * 2);
  ctx.arc(ball.x - 4, ball.y + 5, 1.6, 0, Math.PI * 2);
  ctx.arc(ball.x + 5, ball.y + 4, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, match) {
  const cx = CANVAS_WIDTH / 2;
  // Board: team colours, score, clock, and the difficulty under it.
  ctx.fillStyle = 'rgba(10,15,30,0.88)';
  roundRect(ctx, cx - 250, 12, 500, 64, 12);
  ctx.fill();
  ctx.fillStyle = HOME_TEAM.colour;
  roundRect(ctx, cx - 250, 12, 150, 64, 12);
  ctx.fill();
  ctx.fillStyle = AWAY_TEAM.colour;
  roundRect(ctx, cx + 100, 12, 150, 64, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(HOME_TEAM.short, cx - 175, 34);
  ctx.fillText(AWAY_TEAM.short, cx + 175, 34);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(scoreLine(match), cx, 36);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#facc15';
  ctx.fillText(formatClock(match.clock), cx, 62);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`Striker's Cup · 5-a-side · ${DIFFICULTIES[match.difficulty].label}`, cx, 88);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawMenu(ctx, match, input) {
  ctx.fillStyle = 'rgba(6,12,28,0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText("STRIKER'S CUP", CANVAS_WIDTH / 2, 150);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('5-a-side soccer · Azure FC vs Crimson FC', CANVAS_WIDTH / 2, 200);
  ctx.fillStyle = '#e5e7eb';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Move: WASD or arrows · Shoot: Space or click to aim · Pass / tackle: Shift or X', CANVAS_WIDTH / 2, 246);
  ctx.fillText('Sprint: hold Shift while moving · Pause: P · Restart: R · Mute: M', CANVAS_WIDTH / 2, 272);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Pick your difficulty', CANVAS_WIDTH / 2, 330);
  const bw = 260;
  const bh = 92;
  const gap = 30;
  const totalW = bw * 3 + gap * 2;
  let x = (CANVAS_WIDTH - totalW) / 2;
  const y = 360;
  for (const key of DIFFICULTY_ORDER) {
    const diff = DIFFICULTIES[key];
    const selected = match.difficulty === key;
    input.registerButton(`difficulty-${key}`, x, y, bw, bh);
    ctx.fillStyle = selected ? '#facc15' : 'rgba(255,255,255,0.12)';
    roundRect(ctx, x, y, bw, bh, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? '#facc15' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = selected ? 4 : 2;
    ctx.stroke();
    ctx.fillStyle = selected ? '#111827' : '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(diff.label, x + bw / 2, y + 30);
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = selected ? '#374151' : '#d1d5db';
    ctx.fillText(diff.blurb, x + bw / 2, y + 62);
    x += bw + gap;
  }
  // The big kick-off button.
  const kx = CANVAS_WIDTH / 2 - 170;
  const ky = 500;
  input.registerButton('kickoff', kx, ky, 340, 64);
  ctx.fillStyle = '#22c55e';
  roundRect(ctx, kx, ky, 340, 64, 14);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('⚽  KICK OFF', CANVAS_WIDTH / 2, ky + 33);
  ctx.fillStyle = '#9ca3af';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('First to the final whistle wins · 2:00 on the clock · a draw goes to nobody', CANVAS_WIDTH / 2, 600);
}

function drawGoalBanner(ctx, match) {
  // A flash of gold across the pitch, then the scorer's name.
  const flash = Math.min(1, match.goalBanner);
  ctx.fillStyle = `rgba(250,204,21,${0.22 * flash})`;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const cx = CANVAS_WIDTH / 2;
  const cy = 300;
  ctx.fillStyle = 'rgba(10,15,30,0.9)';
  roundRect(ctx, cx - 330, cy - 80, 660, 160, 18);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('GOAL!', cx, cy - 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  const scorer = match.goalScorer;
  const teamName = match.goalTeam === 'home' ? HOME_TEAM.name : AWAY_TEAM.name;
  ctx.fillText(scorer ? `${scorer.name} · ${teamName} · ${scorer.minute}` : teamName, cx, cy + 32);
  ctx.fillStyle = '#e5e7eb';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(`${HOME_TEAM.short} ${scoreLine(match)} ${AWAY_TEAM.short}`, cx, cy + 62);
}

function drawPaused(ctx, input) {
  ctx.fillStyle = 'rgba(6,12,28,0.7)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('PAUSED', CANVAS_WIDTH / 2, 300);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#d1d5db';
  ctx.fillText('Press P to resume · R to restart the match', CANVAS_WIDTH / 2, 360);
  input.registerButton('resume', CANVAS_WIDTH / 2 - 120, 400, 240, 56);
  ctx.fillStyle = '#22c55e';
  roundRect(ctx, CANVAS_WIDTH / 2 - 120, 400, 240, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('RESUME', CANVAS_WIDTH / 2, 429);
}

function drawEndScreen(ctx, match, input) {
  ctx.fillStyle = 'rgba(6,12,28,0.78)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const cx = CANVAS_WIDTH / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = match.winner === 'home' ? '#facc15' : '#ffffff';
  ctx.font = 'bold 60px system-ui, sans-serif';
  ctx.fillText('FULL TIME', cx, 130);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(resultText(match), cx, 190);
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(`${HOME_TEAM.name}  ${scoreLine(match)}  ${AWAY_TEAM.name}`, cx, 258);
  ctx.fillStyle = '#d1d5db';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Striker's Cup · ${DIFFICULTIES[match.difficulty].label} · 2:00 played`, cx, 306);
  // Goalscorers, in the order the goals came.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('GOALSCORERS', cx, 356);
  ctx.font = '20px system-ui, sans-serif';
  if (match.scorers.length === 0) {
    ctx.fillStyle = '#9ca3af';
    ctx.fillText('No goals — a goalless stalemate.', cx, 392);
  } else {
    match.scorers.forEach((goal, i) => {
      const team = goal.team === 'home' ? HOME_TEAM : AWAY_TEAM;
      ctx.fillStyle = team.colour;
      ctx.fillText(`⚽  ${goal.minute}  ${goal.name} (${team.name})`, cx, 392 + i * 32);
    });
  }
  const by = 540;
  input.registerButton('play-again', cx - 170, by, 340, 64);
  ctx.fillStyle = '#22c55e';
  roundRect(ctx, cx - 170, by, 340, 64, 14);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('PLAY AGAIN', cx, by + 33);
  ctx.fillStyle = '#9ca3af';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Press R or click Play Again for a rematch', cx, by + 92);
}
