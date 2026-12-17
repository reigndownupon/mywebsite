"use strict";
const form = document.querySelector("#release-form");
const output = document.querySelector("#release-result");
const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
let revision = 0;

form.addEventListener("input", () => { revision++; output.replaceChildren(); });
form.addEventListener("submit", async event => {
  event.preventDefault();
  const request = ++revision;
  const words = form.elements.phrase.value.trim().toLowerCase().split(/[\s_,]+/).filter(Boolean);
  if (words.length !== 4 || words.some(word => !/^[a-z]{1,10}$/.test(word))) {
    output.textContent = "Enter four words, in order.";
    return;
  }
  if (!globalThis.crypto?.subtle) {
    output.textContent = "The release desk needs a secure (https) page. Your organizer can also check the words.";
    return;
  }
  output.textContent = "Checking\u2026";
  try {
    const { salt, rounds, slips } = JSON.parse(form.dataset.records);
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(words.join(" ")), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: decode(salt), iterations: rounds },
      base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    for (const [iv, box] of slips) {
      let plain;
      try {
        plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: decode(iv) }, key, decode(box));
      } catch (err) {
        if (err.name === "OperationError") continue;
        throw err;
      }
      if (request !== revision) return;
      const mark = document.createElement("code");
      mark.textContent = new TextDecoder().decode(plain);
      output.replaceChildren("Your release flag: ", mark);
      return;
    }
    if (request === revision) output.textContent = "No slip matches those four words. Check the recording and the order.";
  } catch {
    if (request === revision) output.textContent = "The release desk could not read this record. Ask the organizer.";
  }
});
