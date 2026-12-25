// Boot, keyboard, the frame loop, and screenshot staging. The staged states
// (?shot=cover|rain|map|shop|end) are real moments of the same simulation —
// parcels delivered, cash aboard, weather rolled in — never mock-ups.

import { newGame, update, buyUpgrade, stageShot } from './game.js';
import { draw } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261225;
let game = newGame(seed);

const shot = params.get('shot');
if (shot) stageShot(game, shot);

const input = { up: false, down: false, left: false, right: false, boost: false, interact: false };
const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'boost', ShiftRight: 'boost',
};
const SHOP_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];

addEventListener('keydown', (e) => {
  if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.code === 'KeyE' || e.code === 'Space') { input.interact = true; e.preventDefault(); }
  if (e.code === 'Enter' && !game.started) { game.started = true; announce('Route started. Load parcels at the hub with E.'); }
  if (e.code === 'KeyM' && game.started) game.mapOpen = !game.mapOpen;
  if (e.code === 'KeyU' && game.started) game.shopOpen = !game.shopOpen;
  if (e.code === 'KeyF' && game.started) game.featsOpen = !game.featsOpen;
  if (e.code === 'KeyP' && game.started) game.paused = !game.paused;
  if (e.code === 'Escape') { game.mapOpen = game.shopOpen = game.featsOpen = false; }
  if (game.shopOpen) {
    const i = SHOP_KEYS.indexOf(e.code);
    if (i >= 0 && buyUpgrade(game, i)) announce('Upgrade fitted.');
  }
  if (e.code === 'KeyR' && game.over) { game = newGame(seed + Math.floor(Math.random() * 999)); game.started = true; }
});
addEventListener('keyup', (e) => { if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false; });

// Touch: left half steers toward the touch, right half is throttle; a tap is E.
let touchSteer = null;
canvas.addEventListener('touchstart', (e) => {
  if (!game.started) { game.started = true; return; }
  const t = e.touches[0];
  if (t.clientX > innerWidth * 0.66) input.up = true;
  else if (t.clientX < innerWidth * 0.33) touchSteer = t.clientX;
  else input.interact = true;
  e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchmove', (e) => {
  const t = e.touches[0];
  if (touchSteer !== null) { input.left = t.clientX < touchSteer - 12; input.right = t.clientX > touchSteer + 12; }
  e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchend', () => { input.up = input.left = input.right = false; touchSteer = null; });

function announce(text) { status.textContent = text; }

function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize);
resize();
// A courier who tabs away should not lose the day: auto-pause when hidden.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.started && !game.over) game.paused = true;
});

let last = performance.now();
let announced = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game.started && !shot) update(game, dt, input);
  else if (shot) { game.t += dt; } // staged scenes still breathe: pins bob, rain falls
  draw(ctx, game, innerWidth, innerHeight);
  if (game.delivered !== announced) {
    announced = game.delivered;
    announce(`${game.delivered} of 30 parcels delivered.`);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
