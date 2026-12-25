/* Signal Relay. One simulation tick is 100 ms. Drawing never changes the replay state. */
(() => {
  'use strict';
  const LEFT = 44, RIGHT = 596, CEILING = 65, SORTER = 337;
  const TARGET = 5, CHANCES = 3;
  const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
  const mix = (a, b, t) => a + (b - a) * t;
  const halfWidth = score => 66 - 3 * Math.min(score, TARGET - 1);

  function random(s) {
    s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
    return s.seed / 4294967296;
  }

  function dispatch(s) {
    s.x = s.lastX = 190 + Math.floor(random(s) * 260);
    s.y = s.lastY = CEILING;
    s.vx = (random(s) < 0.5 ? -1 : 1) * (5 + random(s) * 3);
    s.vy = 9.5 + s.score * 0.9;
    s.trail = [];
  }

  function init(seed) {
    const s = {
      seed: seed >>> 0, tick: 0, score: 0, won: false, lost: false,
      paddle: 320, lastPaddle: 320, misses: 0, delay: 0, pulse: 0, contact: 320, armed: false
    };
    dispatch(s);
    return s;
  }

  function step(s, action) {
    if (s.won || s.lost) return;
    s.tick++;
    const half = halfWidth(s.score);
    s.lastPaddle = s.paddle;
    const move = action === 1 ? -20 : action === 2 ? 20 : 0;
    s.paddle = clamp(s.paddle + move, LEFT - 10 + half, RIGHT + 10 - half);
    if (move) s.armed = true;
    s.lastX = s.x;
    s.lastY = s.y;
    if (s.pulse) s.pulse--;
    if (s.delay) {
      if (--s.delay === 0) dispatch(s);
      return;
    }
    s.trail.unshift([s.x, s.y]);
    if (s.trail.length > 6) s.trail.pop();

    // Resolve walls and the moving sorter at the instant of contact. The
    // remaining fraction of the tick continues in the reflected direction.
    let left = 1;
    while (left > 0) {
      const tx = ((s.vx > 0 ? RIGHT : LEFT) - s.x) / s.vx;
      const ty = s.vy < 0 ? (CEILING - s.y) / s.vy
        : s.y < SORTER ? (SORTER - s.y) / s.vy : Infinity;
      const dt = Math.max(0, Math.min(left, tx, ty));
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      left -= dt;
      if (tx <= dt) {
        s.x = s.vx > 0 ? RIGHT : LEFT;
        s.vx = -s.vx;
      }
      if (ty <= dt) {
        if (s.vy < 0) {
          s.y = CEILING;
          s.vy = -s.vy;
        } else {
          s.y = SORTER;
          const center = mix(s.lastPaddle, s.paddle, 1 - left);
          const offset = (s.x - center) / (half + 8);
          if (s.armed && Math.abs(offset) <= 1) {
            s.score++;
            s.contact = s.x;
            s.pulse = 6;
            s.vy = -(9.5 + 0.9 * s.score);
            const angle = 0.55 * s.vx + offset * 8 + 0.12 * (s.paddle - s.lastPaddle);
            s.vx = (Math.sign(angle) || Math.sign(s.vx)) * clamp(Math.abs(angle), 4.6, 11.5);
            if (s.score === TARGET) {
              s.won = true;
              return;
            }
          }
        }
      }
    }
    if (s.y > 374) {
      s.misses++;
      s.lost = s.misses === CHANCES;
      s.delay = 9;
    }
  }

  function box(c, x, y, w, h, fill, r = 0) {
    c.fillStyle = fill;
    if (!r) {
      c.fillRect(x, y, w, h);
      return;
    }
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }

  function line(c, points, color, width = 1) {
    c.beginPath();
    c.strokeStyle = color;
    c.lineWidth = width;
    c.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
    c.stroke();
  }

  function envelope(c, x, y, scale, color, angle = 0) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(scale, scale);
    box(c, -15, -10, 30, 20, '#091e23', 3);
    box(c, -14, -9, 28, 18, color, 2);
    line(c, [[-13, 7], [0, -2], [13, 7]], '#392e2c88', 1.5);
    line(c, [[-13, -7], [0, 2], [13, -7]], '#18363b', 2.1);
    line(c, [[-11, -8], [0, 0], [11, -8]], '#ffffffaa', 1);
    c.restore();
  }

  function backdrop(c, s) {
    box(c, 0, 0, 640, 400, '#102e32');
    const sky = c.createLinearGradient(0, 48, 0, 350);
    sky.addColorStop(0, '#0a252b');
    sky.addColorStop(1, '#1d4140');
    box(c, 32, 48, 576, 310, sky, 5);
    for (let i = 0; i < 78; i++) {
      const x = 46 + (i * 167 + 32) % 550;
      const y = 61 + (i * i * 7 + i * 3) % 163;
      box(c, x, y, i % 7 ? 1 : 2, 2, '#96cec240');
    }
    // Night skyline with a clock tower, lit office windows and duplex rooftops.
    for (let i = 0; i < 20; i++) {
      const x = 34 + 29 * i;
      const h = 34 + ((i * 19 + i * i * 11) % 65);
      box(c, x, 345 - h, 21, h, '#143335');
      box(c, x + 3, 340 - h, 10, 5, '#143335');
      for (let w = 0; w < 10; w++) {
        if ((i * 7 + w * 17) % 5 === 0 && h > 13 + 9 * (w >> 1)) {
          box(c, x + 4 + (w % 2) * 9, 352 - h + 9 * (w >> 1), 4, 5, '#dab37048');
        }
      }
    }
    box(c, 278, 248, 84, 97, '#102d32');
    box(c, 298, 215, 44, 130, '#102d32');
    line(c, [[295, 215], [320, 193], [345, 215]], '#102d32', 6);
    c.strokeStyle = '#39605a';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(320, 232, 12, 0, Math.PI * 2);
    c.stroke();
    line(c, [[320, 224], [320, 232], [326, 235]], '#53756a', 2);

    // Side rails with graduated markings and a numbered bank of mail slots.
    for (const x of [22, 610]) {
      box(c, x, 46, 8, 315, '#294e4e', 3);
      for (let y = 56; y < 355; y += 16) box(c, x + 2, y, 4, 2, '#80a69b');
    }
    box(c, 22, 10, 596, 37, '#244848', 6);
    for (let i = 0; i < TARGET; i++) {
      const x = 33 + i * 116;
      const lit = i < s.score;
      box(c, x, 15, 109, 27, lit ? '#80dfbd' : '#173539', 4);
      box(c, x + 33, 26, 66, 6, lit ? '#266356' : '#071d23', 3);
      c.fillStyle = lit ? '#123432' : '#96bdb1';
      c.font = 'bold 13px monospace';
      c.fillText('0' + (i + 1), x + 8, 33);
    }
    box(c, 32, 365, 576, 2, '#47716b');
    c.font = 'bold 12px monospace';
    c.fillStyle = '#9bbeb6';
    c.fillText('CHANCES', 34, 388);
    for (let i = 0; i < CHANCES; i++) {
      envelope(c, 117 + i * 26, 383, 0.7, i < CHANCES - s.misses ? '#ffb07d' : '#365558');
    }
    c.textAlign = 'right';
    c.fillText(s.lost ? 'SHIFT CLOSED' : s.won ? 'DISPATCH COMPLETE' : s.delay ? 'MISSED  /  NEXT MAIL' :
      !s.armed ? 'MOVE TO ACTIVATE' : s.vy > 0 ? 'INCOMING' : 'SENT', 606, 388);
    c.textAlign = 'left';
  }

  function draw(c, s, alpha = 1) {
    c.save();
    const a = clamp(alpha, 0, 1);
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    backdrop(c, s);
    const p = mix(s.lastPaddle, s.paddle, a);
    const w = halfWidth(s.score);
    box(c, p - w + 4, 351, 2 * w - 8, 11, '#071f25', 4);
    box(c, p - w, 347, 2 * w, 11, s.armed ? '#6ed6bd' : '#8d9f9e', 5);
    box(c, p - w + 3, 347, 2 * w - 6, 3, '#ceffe3', 2);
    for (const x of [p - w + 6, p + w - 17]) box(c, x, 351, 11, 5, '#2e7065', 1);
    line(c, [[p - 5, 356], [p, 351], [p + 5, 356]], '#275952', 2);
    if (s.pulse) {
      c.globalAlpha = s.pulse / 6;
      for (let i = 1; i < 8; i++) {
        const theta = i * Math.PI / 8;
        const r = 18 + (6 - s.pulse) * 5;
        const ray = d => [s.contact + d * Math.cos(theta), SORTER - d * Math.sin(theta)];
        line(c, [ray(r), ray(r + 7)], '#9bffdb', 2);
      }
      c.globalAlpha = 1;
    }
    if (!s.delay) {
      const color = s.vy > 0 ? '#ffbc68' : '#aaf4cd';
      s.trail.forEach(([x, y], i) => {
        c.globalAlpha = (6 - i) * 0.075;
        box(c, x - 3, y - 2, 6, 4, color, 2);
      });
      c.globalAlpha = 1;
      envelope(c, mix(s.lastX, s.x, a), mix(s.lastY, s.y, a), 1, color, s.vx * 0.022);
    }
    c.restore();
  }

  globalThis.SignalRelay = {
    init, step, draw, target: TARGET, unit: 'returns',
    tip: 'Move left or right to catch each envelope. Return five before you miss three.'
  };
})();
