// Shared state between the DOM slide controller and the 3D scene (no framework needed).
export const view = {
  /** continuous slide position: 0 = first slide, N-1 = last */
  p: 0,
  slides: 8,
  reduced: false,
  mobile: false,
};

type Fn = () => void;
const subs = new Set<Fn>();
export const subscribe = (fn: Fn) => { subs.add(fn); return () => { subs.delete(fn); }; };
export const notify = () => subs.forEach((f) => f());
