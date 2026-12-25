'use strict';
// Load only the selected clip. Remounting the GIF restarts it at frame one.
const players = Array.from(document.querySelectorAll('.reel'));
for (const panel of players) {
  const button = panel.querySelector('button');
  const windowEl = panel.querySelector('.window');
  let replay = 0;
  const restart = () => {
    const movie = new Image();
    movie.alt = panel.dataset.title + ' · four numbered words in motion';
    movie.width = 640;
    movie.height = 390;
    windowEl.replaceChildren(movie);
    movie.onerror = () => {
      if (movie.parentElement === windowEl) {
        windowEl.textContent = 'This recording could not load. Try Replay or ask the organizer for the still version.';
      }
    };
    movie.src = panel.dataset.src + '&replay=' + (++replay);
  };
  panel.addEventListener('toggle', () => {
    if (!panel.open) {
      windowEl.replaceChildren();
      return;
    }
    for (const other of players) if (other !== panel) other.open = false;
    restart();
  });
  button.addEventListener('click', restart);
  panel.querySelector('.close').addEventListener('click', () => {
    panel.open = false;
    panel.querySelector('summary').focus();
  });
}
