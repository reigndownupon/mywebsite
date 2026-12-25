"use strict";
const form = document.querySelector("#release-form");
const output = document.querySelector("#release-result");
const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
let revision = 0;

async function findSlip(phrase, { salt, rounds, slips }) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(phrase), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: decode(salt), iterations: rounds },
    base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  for (const [iv, box] of slips) {
    try {
      return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: decode(iv) }, key, decode(box))).trim();
    } catch (err) {
      if (err.name !== "OperationError") throw err;
    }
  }
  return "";
}

form.addEventListener("input", () => { revision++; output.replaceChildren(); });
form.elements.phrase.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.isComposing) { event.preventDefault(); form.requestSubmit(); }
});
form.addEventListener("submit", async event => {
  event.preventDefault();
  const request = ++revision;
  const words = form.elements.phrase.value.toLowerCase().match(/[a-z]+/g) || [];
  if (!words.length) {
    output.textContent = "Type the words from the recording, in order.";
    return;
  }
  if (!globalThis.crypto?.subtle) {
    output.textContent = "The release desk needs a secure (https) page. Your organizer can also check the words.";
    return;
  }
  output.textContent = "Checking\u2026";
  try {
    const flag = await findSlip(words.join(" "), JSON.parse(form.dataset.records));
    if (request !== revision) return;
    if (!flag) {
      output.textContent = "No slip matches those words. Check the recording, the spelling and the order.";
      return;
    }
    const mark = document.createElement("code");
    mark.textContent = flag;
    output.replaceChildren("Your release flag: ", mark);
  } catch {
    if (request === revision) output.textContent = "The release desk could not read this record. Ask the organizer.";
  }
});
