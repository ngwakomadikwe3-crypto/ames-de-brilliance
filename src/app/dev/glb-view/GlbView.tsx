'use client';
import { useEffect, useRef } from 'react';
import { ACESFilmicToneMapping, Box3, Color, DirectionalLight, PerspectiveCamera, PMREMGenerator, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { dress } from '../../../lib/ar/jewel-dress';

// Views in model space with the dial facing +z (up='z') and 12 o'clock at +y.
const DIRS: Record<string, [number, number, number]> = { front: [0, 0, 1], back: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0], top: [0, 1, 0], bottom: [0, -1, 0], three: [0.55, -0.5, 0.75], threeback: [0.55, 0.5, -0.75] };
export default function GlbView({ src, view, zoom, up }: { src: string; view: string; zoom: number; up: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!; const r = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    r.setSize(canvas.clientWidth, canvas.clientHeight, false); r.outputColorSpace = SRGBColorSpace; r.toneMapping = ACESFilmicToneMapping;
    const scene = new Scene(); scene.background = new Color('#0b3b2e');
    scene.environment = new PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    const key = new DirectionalLight('#ffffff', 1.5); key.position.set(1, 2, 3); scene.add(key);
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(src, g => {
      const root = g.scene; dress(root); scene.add(root); root.updateMatrixWorld(true);
      if (new URLSearchParams(location.search).get('hide')) { const re = new RegExp(new URLSearchParams(location.search).get('hide')!, 'i'); root.traverse(o => { if (re.test(o.name)) o.visible = false; }); }
      const box = new Box3().setFromObject(root), c = box.getCenter(new Vector3()), size = box.getSize(new Vector3()).length();
      const d = new Vector3(...(DIRS[view] ?? DIRS.front)).normalize();
      if (up === 'y') d.set(d.x, d.z, -d.y);   // model with the dial facing +y
      const cam = new PerspectiveCamera(30, canvas.clientWidth / canvas.clientHeight, size / 100, size * 10);
      cam.up.set(0, up === 'y' ? 0 : 1, up === 'y' ? -1 : 0);
      if (Math.abs(d.dot(cam.up)) > 0.99) cam.up.set(0, 0, 1);
      cam.position.copy(c).addScaledVector(d, size * 1.9 / zoom); cam.lookAt(c);
      r.render(scene, cam); requestAnimationFrame(() => { r.render(scene, cam); document.body.dataset.ready = '1'; });
    });
  }, [src, view, zoom, up]);
  return <canvas ref={ref} style={{ width: '100vw', height: '100vh', display: 'block' }} />;
}
