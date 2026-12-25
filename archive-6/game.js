"use strict";
const stamps = [];
const receipt = document.querySelector('#receipt');
const ways = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }, exits = { 1: [6, 4], 2: [-10, 8], 3: [4, 2] };
let floor = 1, x = 0, y = 0, steps = 0;
const hash = (a, b, c) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) & 255; };
const open = (a, b) => b === 0 || (exits[floor] && a === exits[floor][0]) || (!(a % 2 && b % 2) && (!(a % 2 || b % 2) || hash(floor, a, b) < 170));
const draw = note => {
  let map = "";
  for (let b = y - 3; b <= y + 3; b++) { for (let a = x - 3; a <= x + 3; a++) map += (a === x && b === y ? "@" : exits[floor] && exits[floor][0] === a && exits[floor][1] === b ? ">" : open(a, b) ? "." : "#") + " "; map += "\n"; }
  document.querySelector("pre").textContent = map;
  document.querySelector("#note").textContent = "Floor " + floor + " of 3. Steps: " + steps + ". " + (note || "");
};
for (const button of document.querySelectorAll("button")) button.addEventListener("click", () => {
  const [a, b] = ways[button.textContent];
  if (!open(x + a, y + b)) return draw("A wall.");
  x += a; y += b; steps += 1;
  if (exits[floor][0] === x && exits[floor][1] === y) {
    stamps.push(document.querySelector('[data-floor="' + floor + '"]').content.textContent.trim());
    if (floor === 3) {
      draw("End of shift. Receipt issued.");
      receipt.textContent = stamps.join("");
      receipt.hidden = false;
      for (const control of document.querySelectorAll("button")) control.disabled = true;
      return;
    }
    floor += 1; x = y = steps = 0; return draw("You take the stairs down.");
  }
  draw();
});
draw();
