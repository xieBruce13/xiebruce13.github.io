(() => {
  const intro = document.getElementById('opening');
  const frame = document.getElementById('preview');
  const root = document.documentElement;
  if (!intro || (!frame && !root.classList.contains('opening-pending'))) return;

  const content = frame ? [frame] : [...document.querySelectorAll('body > .skip, body > header, body > main, body > footer')];
  const openingAssets = JSON.parse(document.getElementById('opening-frames').textContent);
  const viewport = document.getElementById('opening-window');
  const pictures = document.getElementById('opening-images');
  const wordmark = document.getElementById('opening-name');
  const [firstName, lastName] = wordmark.children;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const displayPlates = Promise.all(openingAssets.map(async ({ file, hold, src }) => {
    const image = new Image();
    image.alt = '';
    image.src = src;
    await image.decode();
    return { file, hold, image };
  })).catch(error => {
    console.error(error);
    return [];
  });
  let playing = null;

  function revealHome() {
    frame?.contentWindow?.postMessage({ type: 'opening-revealed' }, '*');
  }

  function finish(returnFocus = false) {
    playing?.abort();
    playing = null;
    for (const element of content) element.inert = false;
    intro.hidden = true;
    root.classList.remove('opening-pending', 'opening-playing');
    revealHome();
    if (returnFocus) {
      const target = frame ?? document.getElementById('main');
      target?.setAttribute('tabindex', '-1');
      target?.focus({ preventScroll: true });
    }
  }

  function pause(duration, signal) {
    return new Promise(resolve => {
      const timer = setTimeout(() => {
        signal.removeEventListener('abort', cancel);
        resolve(true);
      }, duration);
      function cancel() {
        clearTimeout(timer);
        resolve(false);
      }
      signal.addEventListener('abort', cancel, { once: true });
    });
  }

  function animate(element, frames, options, signal) {
    const animation = element.animate(frames, { fill: 'both', ...options });
    signal.addEventListener('abort', () => animation.cancel(), { once: true });
    return animation.finished.catch(() => {});
  }

  async function showPlate(plate, signal) {
    const previous = pictures.lastElementChild;
    pictures.append(plate.image);
    intro.dataset.plate = plate.file;
    if (!previous) return;
    await animate(plate.image, [{ opacity: 0 }, { opacity: 1 }],
      { duration: 145, easing: 'ease-out' }, signal);
    previous.remove();
  }

  async function start() {
    if (reduce.matches) { finish(); return; }
    playing?.abort();
    playing = new AbortController();
    const { signal } = playing;
    for (const element of content) element.inert = true;
    intro.hidden = false;
    root.classList.replace('opening-pending', 'opening-playing');
    if (frame) root.classList.add('opening-playing');
    intro.dataset.phase = 'name';
    delete intro.dataset.plate;

    const [ready] = await Promise.all([
      Promise.race([displayPlates, pause(2800, signal).then(() => [])]),
      pause(560, signal),
      document.fonts.ready,
    ]);
    if (signal.aborted) return;
    if (!ready.length) { finish(); return; }

    const first = firstName.getBoundingClientRect();
    const last = lastName.getBoundingClientRect();
    const clearance = Math.min(24, Math.max(10, first.height * .27));
    const inset = Math.min(24, innerWidth * .04);
    const widerName = Math.max(first.width, last.width);
    const square = Math.max(1, Math.min(414, innerHeight * .56, innerWidth * .43,
      innerWidth - 2 * (widerName + clearance + inset)));
    const pictureLeft = (innerWidth - square) / 2;
    const pictureRight = pictureLeft + square;
    const firstShift = pictureLeft - clearance - first.right;
    const lastShift = pictureRight + clearance - last.left;
    const translateX = distance => ({ transform: 'translateX(' + distance + 'px)' });
    // Start and end the aperture in the space between the joined words.
    const joinedGapCenter = (first.right + last.left - innerWidth) / 2;
    const closed = { clipPath: 'inset(50%)', transform: `translateX(${joinedGapCenter}px) scale(.96)` };
    const open = { clipPath: 'inset(0%)', transform: 'translateX(0px) scale(1)' };
    const openingEase = { duration: 660, easing: 'cubic-bezier(.22,.78,.24,1)' };
    viewport.style.width = viewport.style.height = square + 'px';
    await showPlate(ready[0], signal);
    intro.dataset.phase = 'opening';
    await Promise.all([
      animate(viewport, [closed, open], openingEase, signal),
      animate(firstName, [translateX(0), translateX(firstShift)], openingEase, signal),
      animate(lastName, [translateX(0), translateX(lastShift)], openingEase, signal),
    ]);
    if (signal.aborted) return;

    intro.dataset.phase = 'montage';
    if (!await pause(ready[0].hold, signal)) return;
    for (const plate of ready.slice(1)) {
      const [continueOpening] = await Promise.all([pause(plate.hold, signal), showPlate(plate, signal)]);
      if (!continueOpening) return;
    }

    intro.dataset.phase = 'closing';
    const closingEase = { duration: 630, easing: 'cubic-bezier(.5,.04,.21,1)' };
    await Promise.all([
      animate(viewport, [{ ...open, opacity: 1 }, { opacity: 1, offset: .60 }, { ...closed, opacity: 0 }], closingEase, signal),
      animate(firstName, [translateX(firstShift), translateX(0)], closingEase, signal),
      animate(lastName, [translateX(lastShift), translateX(0)], closingEase, signal),
    ]);
    if (signal.aborted) return;

    pictures.replaceChildren();
    delete intro.dataset.plate;
    intro.dataset.phase = 'name-return';
    if (!await pause(440, signal)) return;

    intro.dataset.phase = 'handoff';
    revealHome();
    const handoff = { duration: 520, easing: 'cubic-bezier(.4,0,.25,1)' };
    await Promise.all([
      animate(intro, [{ opacity: 1 }, { opacity: 0 }], handoff, signal),
      animate(wordmark, [{ transform: 'translateY(0)' }, { transform: 'translateY(-10px)' }], handoff, signal),
    ]);
    if (!signal.aborted) finish();
  }

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !intro.hidden) finish(true);
  });
  reduce.addEventListener('change', () => {
    if (reduce.matches) finish();
  });

  window.addEventListener('pagehide', () => { if (playing) finish(); });
  start().catch(error => {
    console.error(error);
    finish();
  });
})();
