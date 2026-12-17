const form = document.querySelector('#release-form');
const output = document.querySelector('#release-result');
const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
let revision = 0;

form.addEventListener('input', () => {
  revision++;
  output.replaceChildren();
});
form.addEventListener('submit', async event => {
  event.preventDefault();
  const request = ++revision;
  const words = form.elements.phrase.value.trim().toLowerCase().split(/[\s_]+/);
  if (words.length !== 4 || words.some(word => !/^[a-z]{1,10}$/.test(word))) {
    output.textContent = 'Enter four recording words in order.';
    return;
  }
  if (!globalThis.crypto?.subtle) {
    output.textContent = 'The release desk requires HTTPS or localhost. Your organizer can also verify the words.';
    return;
  }
  try {
    const keyBytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(words.join(' ')));
    const key = await crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['decrypt']);
    for (const [iv, box] of JSON.parse(form.dataset.records)) {
      let plain;
      try {
        plain = await crypto.subtle.decrypt({name:'AES-GCM', iv:decode(iv)}, key, decode(box));
      } catch (err) {
        if (err.name === 'OperationError') continue;
        throw err;
      }
      if (request !== revision) return;
      const mark = document.createElement('code');
      mark.textContent = new TextDecoder().decode(plain);
      output.replaceChildren('Release slip: ', mark);
      return;
    }
    if (request === revision) output.textContent = 'No slip matches those four words. Check the recording and its order.';
  } catch {
    if (request === revision) output.textContent = 'The release desk could not read this record. Ask the organizer.';
  }
});
