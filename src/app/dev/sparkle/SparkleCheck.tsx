'use client';
import { useEffect, useRef } from 'react';
import { Box3, Color, Mesh, PerspectiveCamera, Scene, SRGBColorSpace, ACESFilmicToneMapping, Vector3, WebGLRenderer, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { sparkleMaterial, sparkleStudio } from '../../../lib/diamond-sparkle';

export default function SparkleCheck() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!; const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(220, 220, false); renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = ACESFilmicToneMapping;
    const scene = new Scene(); scene.background = new Color('#04241a');
    const camera = new PerspectiveCamera(30, 1, 0.1, 100);
    const studio = sparkleStudio();
    const w = window as unknown as { __sparkle: string };
    w.__sparkle = 'loading';
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/ames-engine/gallery-cuts/Round/stone-diamond.glb').then(async g => {
      g.scene.traverse((o: Object3D) => { const m = o as Mesh; if (m.isMesh) { const s = sparkleMaterial(m.geometry, studio, new Color('#ffffff'), false); if (s) m.material = s; else w.__sparkle = 'not convex'; } });
      scene.add(g.scene);
      const box = new Box3().setFromObject(g.scene), c = box.getCenter(new Vector3()), r = box.getSize(new Vector3()).length();
      camera.position.set(c.x, c.y + r * 1.1, c.z + r * 1.6); camera.lookAt(c); camera.near = r / 50; camera.far = r * 20; camera.updateProjectionMatrix();
      w.__sparkle = 'compiling'; await renderer.compileAsync(scene, camera); w.__sparkle = 'drawing';
      renderer.render(scene, camera);
      if (w.__sparkle === 'drawing') w.__sparkle = 'done';
    }).catch(e => { w.__sparkle = 'error ' + e; });
    return () => renderer.dispose();
  }, []);
  return <canvas ref={ref} width={220} height={220} data-sparkle-check style={{ width: 220, height: 220 }} />;
}
