// Page behaviour: scroll reveal and the lazily loaded 3D topology (SVG fallback stays otherwise).
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduce && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.remove('is-pending');
      io.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  // only hide what is still below the fold, so nothing visible ever blinks
  for (const el of document.querySelectorAll('.reveal')) {
    if (el.getBoundingClientRect().top > innerHeight) {
      el.classList.add('is-pending');
      io.observe(el);
    }
  }
}

function hasWebGL2() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return true;
  } catch {
    return false;
  }
}

const stage = document.getElementById('stage');
if (stage && !reduce && hasWebGL2()) {
  const load = () => import('./scene.js')
    .then((m) => m.start(stage))
    .catch((e) => console.warn('3D view unavailable, showing the diagram', e));
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
  const later = () => idle(load, { timeout: 1500 });
  if (document.readyState === 'complete') later();
  else addEventListener('load', later, { once: true });
}
