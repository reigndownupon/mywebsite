/* Switchboard. A patch has three positions. Each connects exactly one pair of sockets. */
(() => {
  'use strict';
  const TARGET = 3;
  function route(s) {
    const next = n => {
      s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
      return (s.rng >>> 8) % n;
    };
    s.selected = 0;
    s.alert = false;
    s.input = next(3);
    s.cables = [];
    let lane = s.input;
    for (let i = 0; i < 3 + s.score; i++) {
      const span = next(2) + 1;
      // Position zero, one or two denotes the cable's left socket.
      const offset = next(2) + 1;
      s.cables.push({ position: (lane + offset) % 3, span });
      lane = (lane + span) % 3;
    }
    s.output = lane;
  }

  function init(seed) {
    const s = { tick: 0, score: 0, won: false, lost: false, rng: seed >>> 0 };
    route(s);
    return s;
  }

  // Current stops at the first patch whose input socket does not match.
  function connected(s) {
    let lane = s.input, count = 0;
    for (const cable of s.cables) {
      if (cable.position !== lane) break;
      lane = (lane + cable.span) % 3;
      count++;
    }
    return count;
  }

  function step(s, action) {
    if (s.won || s.lost) return;
    s.tick++;
    if (!action) return;
    const n = s.cables.length;
    s.alert = false;
    if (action === 1 || action === 2) {
      s.selected = (s.selected + (action === 1 ? n - 1 : 1)) % n;
    } else if (action === 3) {
      const patch = s.cables[s.selected];
      patch.position = (patch.position + 1) % 3;
    } else if (action === 4) {
      const count = connected(s);
      if (count !== n) {
        s.selected = count;
        s.alert = true;
        return;
      }
      s.score++;
      if (s.score === TARGET) s.won = true;
      else route(s);
    }
  }

  function draw(c, s) {
    c.save();
    const mint = '#8ff2c8', brass = '#f7c25f', coral = '#ff9876';
    const dark = '#102e32', deep = '#082227', nickel = '#92b6ab';
    const n = s.cables.length, lit = connected(s), ready = lit === n;
    const left = 61, width = 518 / n, x = i => left + i * width;
    const y = lane => 136 + lane * 62;
    function box(x, y, w, h, fill) {
      c.fillStyle = fill;
      c.fillRect(x, y, w, h);
    }
    function circle(x, y, radius, fill) {
      c.fillStyle = fill;
      c.beginPath();
      c.arc(x, y, radius, 0, Math.PI * 2);
      c.fill();
    }
    function label(str, x, y, size, color, align = 'center') {
      c.fillStyle = color;
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.font = 'bold ' + size + 'px monospace';
      c.fillText(str, x, y);
    }
    function socket(x, y, live, used) {
      circle(x, y + 2, 13, '#061b1f');
      circle(x, y, 12, live ? mint : used ? '#b98756' : '#4e7773');
      circle(x, y, 9, '#163235');
      circle(x, y, 6, live ? '#50d2ac' : used ? '#a66e45' : deep);
      if (live) circle(x - 1, y - 1, 3.5, '#f1ffe0');
      else if (used) circle(x - 1, y - 1, 2.5, '#ffcf83');
    }

    box(0, 0, 640, 400, dark);
    box(10, 10, 620, 380, '#205054');
    box(12, 12, 616, 376, dark);
    box(22, 20, 596, 47, deep);
    label('CIRCUIT 0' + Math.min(TARGET, s.score + 1), 38, 44, 21, '#e2efda', 'left');
    label(['INTAKE', 'TRANSFER', 'DISPATCH'][Math.min(2, s.score)], 320, 44, 18, nickel);
    for (let i = 0; i < TARGET; i++) {
      const px = 514 + 36 * i;
      circle(px, 44, 11, '#376364');
      circle(px, 44, 8, i < s.score ? mint : i === s.score ? brass : '#0c282d');
      if (i < s.score) circle(px - 2, 42, 3, '#eaffeb');
    }

    for (let i = 0; i < n; i++) {
      const a = x(i), w = width, mid = a + w / 2;
      const selected = i === s.selected && !s.won;
      const edge = selected ? brass : '#3a6565';
      box(a + 4, 80, w - 8, 233, edge);
      box(a + 6, 82, w - 12, 229, selected ? '#344b42' : '#183a3d');
      box(a + 4, 80, w - 8, 32, selected ? brass : '#254e50');
      label((selected ? '▸ ' : '') + '0' + (i + 1), mid, 97, 19, selected ? deep : '#b6d0c3');
      for (let k = 0; k < 3; k++) {
        for (let p = a + 18; p < a + w - 15; p += 10) box(p, y(k), 4, 2, '#396461');
      }
      if (i < lit) label('ON', mid, 294, 17, mint);
      else if (selected) label('TURN', mid, 294, 17, brass);
      else label('· · ·', mid, 294, 17, nickel);
    }

    // Continuous lit and unlit cables have different thicknesses and end plugs.
    c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const a = x(i), b = x(i + 1), patch = s.cables[i];
      const top = y(patch.position), bottom = y((patch.position + patch.span) % 3);
      const wire = (color, weight, offset) => {
        c.beginPath();
        c.moveTo(a, top + offset);
        c.bezierCurveTo(a + width * .65, top + offset, b - width * .65, bottom + offset, b, bottom + offset);
        c.strokeStyle = color;
        c.lineWidth = weight;
        c.stroke();
      };
      wire('#081e22', 16, 3);
      wire(i < lit ? '#429d83' : '#875643', 12, 0);
      wire(i < lit ? mint : coral, i < lit ? 7 : 4, -1);
    }
    label('IN', 29, y(s.input), 17, mint);
    label('OUT', 610, y(s.output), 16, ready ? mint : brass);
    for (let i = 0; i <= n; i++) {
      const prev = s.cables[i - 1], next = s.cables[i];
      const from = prev ? (prev.position + prev.span) % 3 : s.input;
      const to = next ? next.position : s.output;
      for (let k = 0; k < 3; k++) {
        socket(x(i), y(k), i <= lit && k === from, k === from || k === to);
      }
    }
    box(22, 325, 596, 51, deep);
    const message = s.won ? 'ALL THREE ROUTES SENT' : ready ? 'OUT IS LIT  ·  PRESS SEND' :
      s.alert ? 'OPEN AT 0' + (lit + 1) + '  ·  TURN THIS CABLE' : 'LIGHT THE CABLES FROM IN TO OUT';
    label(message, 320, 352, 21, ready ? mint : s.alert ? coral : '#dfebd8');
    c.restore();
  }

  globalThis.Switchboard = Object.freeze({
    init, step, draw, target: TARGET, unit: 'routes',
    tip: 'Turn the selected cable until it lights up. Move right and repeat. Send when OUT lights up.'
  });
})();
