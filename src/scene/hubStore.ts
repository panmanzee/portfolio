// Shared state between the hub's plain HTML list and the 3D room (hover / keyboard focus on either highlights both).
export type Slug = 'company-network' | 'homelab' | 'delivery-platform';
export const hub = {
  active: null as Slug | null,
  px: 0,
  py: 0,
  reduced: false,
  mobile: false,
};
type Fn = () => void;
const subs = new Set<Fn>();
export const hubSubscribe = (f: Fn) => { subs.add(f); return () => { subs.delete(f); }; };
export const hubNotify = () => subs.forEach((f) => f());
export const setActive = (s: Slug | null) => { if (hub.active !== s) { hub.active = s; hubNotify(); } };
