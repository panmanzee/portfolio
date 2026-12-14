import { createRoot } from 'react-dom/client';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import DeskRoom from './DeskRoom';
import { hub } from './hubStore';

export function mountHub(el: HTMLElement) {
  const mobile = hub.mobile;
  const root = createRoot(el);
  root.render(
    <Canvas
      dpr={[1, mobile ? 1.5 : 2]}
      frameloop={hub.reduced ? 'never' : 'always'}
      gl={{ antialias: !mobile, powerPreference: 'high-performance' }}
      camera={{ fov: mobile ? 46 : 40, position: [4.4, 3.2, 3.4], near: 0.05, far: 60 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.08;
        requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('is-3d')));
      }}
    >
      <DeskRoom mobile={mobile} />
    </Canvas>,
  );
  return () => root.unmount();
}
