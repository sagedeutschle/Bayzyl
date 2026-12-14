// The thumbnail links open the original artwork even without JavaScript.
(() => {
  const strip = document.querySelector('.filmstrip');
  const choices = [...strip.querySelectorAll('a')];
  const full = document.querySelector('.full-image');
  const enlarge = document.querySelector('.enlarge');
  const caption = document.querySelector('.caption');

  function select(link) {
    if (link.hasAttribute('aria-current')) return;
    const image = link.querySelector('img');
    if (image.complete && !image.naturalWidth) return;
    full.replaceChildren(image.cloneNode());
    full.href = enlarge.href = link.href;
    caption.textContent = image.alt;
    for (const choice of choices) {
      if (choice === link) choice.setAttribute('aria-current', 'true');
      else choice.removeAttribute('aria-current');
    }
  }

  choices.forEach((link, index) => {
    link.addEventListener('click', event => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      select(link);
    });
    link.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const step = event.key === 'ArrowRight' ? 1 : -1;
      const next = choices[(index + step + choices.length) % choices.length];
      next.focus();
      select(next);
    });
  });
  strip.classList.add('is-ready');
})();
