const dialog = document.querySelector('#preview');
if (dialog && typeof dialog.showModal === 'function') {
  const photo = dialog.querySelector('img');
  const caption = dialog.querySelector('figcaption');
  const count = dialog.querySelector('#frame-number');
  let frames = [];
  let current = 0;
  let trigger;

  function showFrame(index) {
    current = (index + frames.length) % frames.length;
    const frame = frames[current];
    photo.src = frame.href;
    photo.alt = frame.textContent;
    caption.textContent = frame.textContent;
    count.textContent = `${current + 1} of ${frames.length}`;
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-preview]');
    if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const card = link.closest('article');
    frames = Array.from(card.querySelector('template').content.querySelectorAll('a'));
    if (!frames.length) return;
    event.preventDefault();
    trigger = link;
    dialog.querySelector('h2').textContent = card.querySelector('h3').textContent;
    showFrame(0);
    dialog.showModal();
  });
  for (const button of dialog.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => showFrame(current + Number(button.dataset.step)));
  }
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showFrame(current + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  dialog.addEventListener('close', () => {
    photo.removeAttribute('src');
    if (trigger?.isConnected) trigger.focus({preventScroll:true});
  });
}
