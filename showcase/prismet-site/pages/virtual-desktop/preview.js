const controls = document.querySelector('#controls');
const shot = document.querySelector('#shot');
const descriptions = {
  overview: shot.alt,
  detail: 'Zoomed view of the same sample desktop at twice the magnification.'
};
controls.hidden = false;
for (const button of controls.querySelectorAll('button')) {
  button.addEventListener('click', () => {
    const view = button.dataset.view;
    shot.src = '/virtual-desktop/' + view + '.webp';
    shot.alt = descriptions[view];
    for (const choice of controls.querySelectorAll('button')) {
      choice.setAttribute('aria-pressed', String(choice === button));
    }
  });
}
