// Eine Galerie pro Apartmentseite. Bilder in Originalgröße laden erst beim Öffnen.
import './apartment-shell';

const photos = [...document.querySelectorAll<HTMLElement>('[data-photo-entry]')];
const thumbnails = [...document.querySelectorAll<HTMLButtonElement>('[data-photo]')];
const mainImage = document.querySelector<HTMLImageElement>('#gallery-photo')!;
const viewerImage = document.querySelector<HTMLImageElement>('#viewer-image')!;
const viewer = document.querySelector<HTMLDialogElement>('#photo-viewer')!;
const opener = document.querySelector<HTMLButtonElement>('[data-gallery-open]')!;
const allPhotos = document.querySelector<HTMLButtonElement>('[data-gallery-all]')!;
const simulation = !!document.querySelector('[data-server-simulation]');
let current = 0;
let returnFocus: HTMLElement = opener;

function setImage(img: HTMLImageElement, large = false) {
  const { src, small, width, height, alt } = photos[current].dataset;
  // Im geschützten Pilot bleibt das freigegebene WebP-Format unabhängig vom Original erhalten.
  const path = large && !simulation ? src : small || src;
  if (img.getAttribute('src') !== path) img.src = path!;
  img.alt = alt!;
  img.width = Number(width);
  img.height = Number(height);
}
function showPhoto(index: number) {
  current = (index + photos.length) % photos.length;
  setImage(mainImage);
  if (viewer.open) setImage(viewerImage, true);
  thumbnails.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.photo) === current)));
  document.querySelectorAll('[data-photo-count]').forEach(el => { el.textContent = `${current + 1} / ${photos.length}`; });
  document.querySelectorAll('[data-photo-description]').forEach(el => { el.textContent = photos[current].dataset.alt!; });
}
function openViewer(button: HTMLElement) {
  returnFocus = button;
  setImage(viewerImage, true);
  viewer.showModal();
  document.body.style.overflow = 'hidden';
}
thumbnails.forEach(button => button.addEventListener('click', () => { showPhoto(Number(button.dataset.photo)); openViewer(button); }));
document.querySelectorAll('.gallery-prev').forEach(button => button.addEventListener('click', () => showPhoto(current - 1)));
document.querySelectorAll('.gallery-next').forEach(button => button.addEventListener('click', () => showPhoto(current + 1)));
opener.addEventListener('click', () => openViewer(opener));
allPhotos.addEventListener('click', () => openViewer(allPhotos));
viewer.addEventListener('close', () => { document.body.style.overflow = ''; returnFocus.focus({ preventScroll: true }); });
for (const area of [document.querySelector<HTMLElement>('.gallery')!, viewer]) area.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); showPhoto(current + (e.key === 'ArrowRight' ? 1 : -1)); }
});

// Horizontales Wischen wechselt das Foto. Vertikales Scrollen und Pinch-Zoom bleiben nativ.
for (const area of [opener, viewerImage]) {
  let start: Touch | undefined;
  area.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : undefined;
  }, { passive: true });
  area.addEventListener('touchcancel', () => { start = undefined; });
  area.addEventListener('touchend', event => {
    const last = event.changedTouches[0];
    const first = start;
    start = undefined;
    if (!first || !last || event.touches.length || first.identifier !== last.identifier) return;
    const dx = last.clientX - first.clientX, dy = last.clientY - first.clientY;
    if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy) * 1.5) return;
    if (event.cancelable) event.preventDefault();
    showPhoto(current + (dx < 0 ? 1 : -1));
  }, { passive: false });
}
