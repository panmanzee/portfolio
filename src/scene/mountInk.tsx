import { createRoot } from 'react-dom/client';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import InkScene, { CAM } from './InkScene';
import { view } from './store';

export function mountInk(el: HTMLElement) {
  const root = createRoot(el);
  const mobile = view.mobile;
  root.render(
    <Canvas
      dpr={[1, mobile ? 1.25 : 1.75]}
      flat
      frameloop={view.reduced ? 'never' : 'always'}
      gl={{ antialias: !mobile, alpha: false, powerPreference: 'high-performance' }}
      camera={{ fov: CAM.FOV, position: [0, CAM.CAMY, CAM.CAMZ], near: 0.1, far: 200 }}
      onCreated={({ gl }) => {
        gl.outputColorSpace = THREE.SRGBColorSpace;
        requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('is-3d')));
      }}
    >
      <InkScene />
    </Canvas>,
  );
  return () => root.unmount();
}
