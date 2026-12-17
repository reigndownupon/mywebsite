"use strict";

const desk = document.querySelector("#desk");
const result = document.querySelector("#result");
const button = desk.querySelector("button");
let revision = 0;

desk.addEventListener("change", () => {
  revision += 1;
  button.disabled = false;
  result.replaceChildren();
});

desk.addEventListener("submit", async (event) => {
  event.preventDefault();
  const current = ++revision;
  const selection = new FormData(desk);
  const key = selection.get("receipt") + "/" + selection.get("stamp");
  button.disabled = true;
  result.textContent = "Reading the register…";
  try {
    const response = await fetch("impressions.json");
    if (!response.ok) throw new Error("Register unavailable");
    const register = await response.json();
    if (current !== revision) return;
    const entry = register.impressions[key];
    if (!entry) {
      result.textContent = "No final release carries that pair. Check the delivery and the signed correction.";
      return;
    }
    const flag = document.createElement("code");
    flag.textContent = "RDU{" + entry.map(index => register.type[index]).join("") + "}";
    result.replaceChildren("Final release · " + key.replace("/", " / "), flag);
  } catch {
    if (current === revision) result.textContent = "The register could not be read. Try again.";
  } finally {
    if (current === revision) button.disabled = false;
  }
});
