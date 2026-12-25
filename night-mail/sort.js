/* Parcel Drop. The player and the organizer run the same fixed-step simulation. */
(() => {
  'use strict';
  const WIDTH = 6, HEIGHT = 8, FALL_TICKS = 7, TARGET = 24;
  const colors = [
    ['#79dfbf', '#3f9c89', '#bcfae1'],
    ['#fa8f70', '#b85b4a', '#ffc3a5'],
    ['#f5c659', '#c38535', '#ffe39c']
  ];

  function random(s, n) {
    s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(s.seed * n / 4294967296);
  }

  function shuffled(s, items) {
    for (let i = items.length - 1; i > 0; i--) {
      const k = random(s, i + 1);
      [items[k], items[i]] = [items[i], items[k]];
    }
    return items;
  }

  function pair(s) {
    if (!s.bag.length) s.bag = shuffled(s, [0,1,2, 0,1,2, 0,1,2, 0,1,2]);
    return [s.bag.pop(), s.bag.pop()];
  }

  function init(seed) {
    const s = {
      seed: seed >>> 0, tick: 0, score: 0, won: false, lost: false,
      x: 2, y: HEIGHT - 1, fall: 0, bag: [], last: 0, chain: 0, leftDone: false, rightDone: false
    };
    // Two staggered rows make the first delivery teach side-to-side matching.
    const [a,b,c] = shuffled(s, [0,1,2]);
    s.columns = [[a,b],[a,c],[b,c],[b,a],[c,a],[c,b]];
    s.parcels = [c,a];
    s.next = pair(s);
    return s;
  }

  // The columns run from the floor up. Entire groups leave simultaneously,
  // then the remaining parcels settle before the next matching pass.
  function collect(columns) {
    const seen = new Set(), cleared = new Set();
    for (let col = 0; col < WIDTH; col++) {
      for (let row = 0; row < columns[col].length; row++) {
        const start = row * WIDTH + col;
        if (seen.has(start)) continue;
        const color = columns[col][row], group = [start];
        seen.add(start);
        for (let i = 0; i < group.length; i++) {
          const id = group[i], x = id % WIDTH, y = Math.floor(id / WIDTH);
          for (const [a,b] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]) {
            if (a < 0 || a >= WIDTH || columns[a][b] !== color) continue;
            const next = b * WIDTH + a;
            if (!seen.has(next)) { seen.add(next); group.push(next); }
          }
        }
        if (group.length >= 3) for (const id of group) cleared.add(id);
      }
    }
    if (cleared.size) {
      for (let x = 0; x < WIDTH; x++) {
        columns[x] = columns[x].filter((_,y) => !cleared.has(y * WIDTH + x));
      }
    }
    return cleared.size;
  }

  function fits(s, x, y) {
    return x >= 0 && x + 1 < WIDTH &&
      s.columns[x].length <= y && s.columns[x+1].length <= y;
  }

  function land(s) {
    // Once released, each parcel falls to the bottom of its own chute.
    s.columns[s.x].push(s.parcels[0]);
    s.columns[s.x+1].push(s.parcels[1]);
    s.last = s.chain = 0;
    for (let count = collect(s.columns); count; count = collect(s.columns)) {
      s.last += count;
      s.chain++;
    }
    s.score += s.last;
    if(s.x===0) s.leftDone=true;
    if(s.x===WIDTH-2) s.rightDone=true;
    s.won = s.score >= TARGET && s.leftDone && s.rightDone;
    s.x = 2;
    s.y = HEIGHT - 1;
    s.fall = 0;
    s.lost = !s.won && !fits(s, s.x, s.y);
    if (!s.won && !s.lost) {
      s.parcels = s.next;
      s.next = pair(s);
    }
  }

  function step(s, action) {
    if (s.won || s.lost) return;
    s.tick++;
    if (action === 1 || action === 2) {
      const x = s.x + (action === 1 ? -1 : 1);
      if (fits(s, x, s.y)) s.x = x;
    } else if (action === 3) {
      s.parcels.reverse();
    } else if (action === 4) {
      land(s);
    } else if (++s.fall === FALL_TICKS) {
      s.fall = 0;
      if (fits(s, s.x, s.y - 1)) s.y--;
      else land(s);
    }
  }

  function draw(ctx, s) {
    const left = 27, floor = 359, dx = 60, dy = 41;
    const X = x => left + dx * x + dx / 2;
    const Y = y => floor - dy * y - dy / 2;
    ctx.save();
    ctx.clearRect(0, 0, 640, 400);
    const rect = (x,y,w,h,c) => { ctx.fillStyle = c; ctx.fillRect(x,y,w,h); };
    const line = (x1,y1,x2,y2,c,w = 1) => {
      ctx.beginPath(); ctx.strokeStyle = c; ctx.lineWidth = w;
      ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
    };
    const label = (word,x,y,size,c,mono = false) => {
      ctx.font = 'bold ' + size + 'px ' + (mono ? 'monospace' : 'Arial, sans-serif');
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = c;
      ctx.fillText(word,x,y);
    };
    function badge(type, x,y,r,ink) {
      ctx.beginPath(); ctx.fillStyle = ink;
      if (type === 0) ctx.arc(x,y,r,0,Math.PI*2);
      if (type === 1) {
        ctx.moveTo(x,y-r-1); ctx.lineTo(x+r+1,y+r); ctx.lineTo(x-r-1,y+r); ctx.closePath();
      }
      if (type === 2) ctx.rect(x-r,y-r,r*2,r*2);
      ctx.fill();
    }
    function parcel(type,x,y,ghost = false) {
      const [face,side,light] = colors[type];
      ctx.save(); ctx.translate(x,y);
      if (ghost) {
        ctx.globalAlpha = .17; rect(-26,-17,52,34,face);
        ctx.globalAlpha = .92; ctx.lineWidth = 2; ctx.strokeStyle = face;
        ctx.setLineDash([5,4]); ctx.strokeRect(-25,-16,50,32);
        badge(type,0,0,6,face);
      } else {
        rect(-27,-18,54,37,'#071f24'); rect(-26,-17,52,35,side);
        rect(-26,-17,52,30,face); rect(-26,-17,52,4,light);
        rect(-5,-17,10,35,'#fff6cf66');
        rect(-22,-7,15,2,side); rect(-22,-3,10,2,side);
        rect(-22,6,2,4,side); rect(-18,6,1,4,side); rect(-15,6,3,4,side);
        rect(3,-10,20,20,'#fff8df'); badge(type,13,0,6,'#15363a');
      }
      ctx.restore();
    }
    rect(0,0,640,400,'#102e32');
    // Cast iron sorting rack, brass fittings, enamel lane numbers.
    rect(13,19,388,355,'#416462'); rect(17,23,380,347,'#082428');
    for (let x = 0; x < WIDTH; x++) {
      const active = !s.won && !s.lost && (x === s.x || x === s.x+1);
      rect(left+x*dx,31,dx-1,328,active ? '#204748' : '#102f32');
      const edge=x===0||x===WIDTH-1, done=x===0?s.leftDone:s.rightDone;
      if(edge) rect(X(x)-26,375,52,21,done?'#80ddbb':'#f6c96b');
      label(edge?(done?'DONE':'DROP'):'0'+(x+1),X(x),385,14,edge?'#0f3435':active ? '#ffe8a2' : '#93b2ac',true);
      if (active) rect(X(x)-20,13,40,5,'#f5c659');
      for (let y=0;y<HEIGHT;y++) {
        rect(X(x)-1,Y(y)-1,2,2,'#426061');
        if (y < s.columns[x].length) parcel(s.columns[x][y],X(x),Y(y));
      }
    }
    for (const x of [20,394]) for (const y of [26,367]) {
      badge(0,x,y,3,'#b9c8ac'); line(x-2,y,x+2,y,'#253f3d');
    }
    if (!s.lost && !s.won) {
      for (let i=0;i<2;i++) {
        const lane=s.x+i;
        parcel(s.parcels[i],X(lane),Y(s.columns[lane].length),true);
        parcel(s.parcels[i],X(lane),Y(s.y));
      }
    }
    rect(419,19,204,129,'#1e4849'); rect(419,19,204,4,'#84c6b0');
    label('NEXT DELIVERY',521,49,17,'#d2efdd',true);
    for (let i=0;i<2;i++) parcel(s.next[i],491+60*i,91);
    rect(439,117,164,11,'#0c2a2d');
    for (let x=448;x<600;x+=16) badge(0,x,122.5,3.5,'#5b827c');
    rect(419,163,204,157,'#f4eaca'); rect(419,163,204,5,'#f2bf58');
    label('SORTING GUIDE',521,190,17,'#15383a',true);
    for (let i=0;i<3;i++) {
      const x=457+i*64;
      rect(x-18,211,36,29,'#366054'); rect(x-17,212,34,26,colors[i][0]);
      badge(i,x,225,7,'#123335');
    }
    label('Match 3 or more',521,266,20,'#123335');
    label('Touching sides only',521,293,16,'#395653');
    const msg = s.won ? 'DISPATCHED' : s.lost ? 'RACK FULL' :
      s.score >= TARGET ? (s.leftDone?'DROP FAR RIGHT':s.rightDone?'DROP FAR LEFT':'USE BOTH EDGES') :
      s.last ? '+'+s.last+' SENT'+(s.chain>1?' ×'+s.chain:'') : 'ON SHIFT';
    rect(419,335,204,40,'#0b2428');
    label(msg,521,356,18,s.lost?'#fa8f70':'#90e6c5',true);
    ctx.restore();
  }

  globalThis.ParcelDrop = Object.freeze({
    init, step, draw, target: TARGET, unit: 'parcels',
    tip: 'Match 3 or more of one symbol, side to side or stacked. Make at least one drop at each outer edge.'
  });
})();
