import { sharedEffects } from './shared-effects.js?v=b72ab3b61249';
const surface = document.querySelector('.workspace-surface');
// The live profile preview has its own canvas, pointer coordinates and colors.
surface.querySelector('#theme-preview')?.addEventListener('pointermove', event => {
  event.stopPropagation();
  surface.removeAttribute('data-profile-pointer');
}, { passive: true });

sharedEffects(surface,false);
