// Real diamond sparkle for the collection (owner, 21 Dec 2026: "the diamonds read grey"): the same light path the Chat's
// floating diamond uses, the engine's convex facet volume (ames-engine materials/GemstoneFacetMaterial and
// convexGemVolume, the house's own code, here in plain three.js and taught pavé): each ray enters the stone, bounces
// between its own facets and leaves where the cut lets it, lit by a small jeweller's studio, so a stone shows bright
// fire and dark facets as a cut stone does and never the velvet through it. No BVH: a stone is a handful of planes, and
// a pavé of hundreds of stones shares one stone's planes. A shape that is not a simple cut stone gets no sparkle (null).
import { BufferGeometry, Color, CubeTexture, Matrix4, ShaderMaterial, SRGBColorSpace, Vector3, Vector4 } from 'three';

export interface FacetVolume { planes: Vector4[]; diameter: number }

/** Facet half-spaces in the stone's own coordinates (the engine's convexGemVolume); null for a shape that is not convex. */
export function facetVolume(geometry: BufferGeometry): FacetVolume | null {
  const position = geometry.getAttribute('position'), index = geometry.index;
  if (!position || position.count < 4 || position.count > 4000) return null;
  const points = Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i));
  const center = points.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(points.length);
  geometry.computeBoundingBox();
  const diameter = geometry.boundingBox!.getSize(new Vector3()).length();
  if (!Number.isFinite(diameter) || diameter < 1e-8) return null;
  const tolerance = diameter * 2e-5, planes: Vector4[] = [];
  const edges = new Map<string, number>();
  const key = (p: Vector3) => [p.x, p.y, p.z].map(v => Math.round(v / (diameter * 1e-6))).join(',');
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    const [a, b, c] = [0, 1, 2].map(o => points[index ? index.getX(i + o) : i + o]);
    if (!a || !b || !c) return null;
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    if (normal.lengthSq() < tolerance ** 4) continue;
    for (const [s, e] of [[a, b], [b, c], [c, a]]) { const edge = [key(s), key(e)].sort().join('|'); edges.set(edge, (edges.get(edge) ?? 0) + 1); }
    normal.normalize();
    if (normal.dot(a.clone().sub(center)) < 0) normal.negate();
    const distance = normal.dot(a);
    if (planes.some(p => normal.x * p.x + normal.y * p.y + normal.z * p.z > 1 - 1e-6 && Math.abs(p.w - distance) < tolerance)) continue;
    if (points.some(point => normal.dot(point) > distance + tolerance)) return null;
    planes.push(new Vector4(normal.x, normal.y, normal.z, distance));
    if (planes.length > 144) return null;
  }
  if ([...edges.values()].some(count => count !== 2)) return null;   // not one closed stone
  return planes.length >= 4 ? { planes, diameter } : null;
}

const volumes = new WeakMap<BufferGeometry, FacetVolume | null>();
const volumeOf = (g: BufferGeometry) => { if (!volumes.has(g)) volumes.set(g, facetVolume(g)); return volumes.get(g)!; };

/** A small jeweller's studio as a cube map, after the engine's gemstone-studio room and cards: soft white softboxes
 *  with a few crisp strips, so a facet is either bright or dark, as a cut stone under a lamp. */
export function sparkleStudio(): CubeTexture {
  const size = 256, s = size / 512;
  const cards: [number, number, number, number, number, string, number][] = [   // face, x, y, w, h, colour, blur
    [0, 34, 30, 156, 410, '#f8fbff', 14], [0, 214, 90, 28, 290, '#ffffff', 3], [1, 300, 56, 100, 330, '#dfe9f2', 18],
    [2, 100, 44, 300, 105, '#ffffff', 12], [2, 220, 196, 112, 28, '#ffffff', 2], [3, 74, 270, 190, 130, '#ffe9cf', 18],
    [4, 260, 28, 160, 410, '#f5f8ff', 14], [4, 188, 148, 26, 240, '#ffffff', 3], [5, 62, 90, 115, 300, '#dceaff', 16],
  ];
  const faces = Array.from({ length: 6 }, (_, face) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, size);
    // a pale room, as a jeweller rings a stone with white cards: a diamond reads bright, its facets cut by a few dark flags
    g.addColorStop(0, '#d9dee3'); g.addColorStop(0.55, '#9ba5ae'); g.addColorStop(1, '#5d6871');
    x.fillStyle = g; x.fillRect(0, 0, size, size);
    // dark flags (the photographer's black cards): a cut stone shows them as its dark facets
    x.save(); x.filter = `blur(${10 * s}px)`; x.fillStyle = '#14181c'; x.fillRect((face % 2 ? 300 : 40) * s, 60 * s, 120 * s, 360 * s); x.fillRect((face % 2 ? 60 : 330) * s, 300 * s, 90 * s, 160 * s); x.restore();
    for (const [f, cx, cy, w, h, colour, blur] of cards) if (f === face) {
      x.save(); x.filter = `blur(${blur * s}px)`; x.fillStyle = colour; x.fillRect(cx * s, cy * s, w * s, h * s); x.restore();
    }
    return c;
  });
  const t = new CubeTexture(faces); t.colorSpace = SRGBColorSpace; t.needsUpdate = true;
  return t;
}

export type Sparkle = ShaderMaterial & { color: Color };

/** A stone's sparkling material, or null when its shape is not a simple cut stone. colour: its own (white for a
 *  diamond); a pavé stone (instanced) is traced with fewer bounces. */
export function sparkleMaterial(geometry: BufferGeometry, studio: CubeTexture, colour: Color, pave: boolean): Sparkle | null {
  const volume = volumeOf(geometry); if (!volume) return null;
  const bounces = pave ? 3 : 5;
  const m = new ShaderMaterial({
    defines: { FACET_COUNT: volume.planes.length, BOUNCE_COUNT: bounces },
    uniforms: {
      envMap: { value: studio }, colorDepth: { value: 0.9 }, bodyFill: { value: 0.012 }, bodyColor: { value: colour.clone() }, ior: { value: 2.417 },
      facets: { value: volume.planes }, diameter: { value: volume.diameter }, traceBounces: { value: bounces },
      worldToLocal: { value: new Matrix4() }, localToWorld: { value: new Matrix4() },
    },
    vertexShader: `
      uniform mat4 worldToLocal;
      uniform mat4 localToWorld;
      varying vec3 localPosition;
      varying vec3 localNormal;
      varying vec3 localCamera;
      varying mat3 toWorld;
      void main() {
        localPosition = position;
        localNormal = normal;
        #ifdef USE_INSTANCING
          mat4 stoneToWorld = localToWorld * instanceMatrix;   // each pavé stone in its own frame
          localCamera = (inverse(stoneToWorld) * vec4(cameraPosition, 1.0)).xyz;
          toWorld = mat3(stoneToWorld);
          gl_Position = projectionMatrix * viewMatrix * stoneToWorld * vec4(position, 1.0);
        #else
          localCamera = (worldToLocal * vec4(cameraPosition, 1.0)).xyz;
          toWorld = mat3(localToWorld);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #endif
      }`,
    fragmentShader: `
      uniform samplerCube envMap;
      uniform float colorDepth;
      uniform float bodyFill;
      uniform vec3 bodyColor;
      uniform float ior;
      uniform vec4 facets[FACET_COUNT];
      uniform float diameter;
      uniform int traceBounces;
      varying vec3 localPosition;
      varying vec3 localNormal;
      varying vec3 localCamera;
      varying mat3 toWorld;
      vec3 environmentDx;
      vec3 environmentDy;
      vec3 environment(vec3 direction) {
        vec3 light = textureCubeGradEXT(envMap, normalize(toWorld * direction), environmentDx, environmentDy).rgb;
        float luminance = dot(light, vec3(0.2126, 0.7152, 0.0722));
        return light * (1.0 + 8.0 * pow(luminance, 8.0));   // softboxes brighter than the room, as the engine does
      }
      void main() {
        vec3 cameraRay = normalize(toWorld * (localPosition - localCamera));
        environmentDx = dFdx(cameraRay) * 1.25;
        environmentDy = dFdy(cameraRay) * 1.25;
        vec3 normal = normalize(floor(normalize(localNormal) * 100000.0 + 0.5) / 100000.0);
        vec3 incident = normalize(localPosition - localCamera);
        vec3 surface = environment(reflect(incident, normal));
        vec3 ray = refract(incident, normal, 1.0 / ior);
        float epsilon = diameter * 0.00003;
        vec3 origin = localPosition + ray * epsilon;
        vec3 throughput = vec3(1.0);
        vec3 interior = vec3(0.0);
        float f0 = pow((ior - 1.0) / (ior + 1.0), 2.0);
        for (int bounce = 0; bounce < BOUNCE_COUNT; bounce++) {
          if (bounce >= traceBounces) break;
          float nearest = diameter * 100.0;
          vec3 exitNormal = normal;
          bool hit = false;
          for (int facet = 0; facet < FACET_COUNT; facet++) {
            vec3 n = facets[facet].xyz;
            float denominator = dot(n, ray);
            if (denominator > 0.000001) {
              float d = (facets[facet].w - dot(n, origin)) / denominator;
              if (d > epsilon * 0.1 && d < nearest) { nearest = d; exitNormal = n; hit = true; }
            }
          }
          if (!hit) { interior += throughput * environment(ray); throughput = vec3(0.0); break; }
          throughput *= pow(max(bodyColor, vec3(0.002)), vec3(nearest / diameter * colorDepth));
          vec3 boundary = origin + ray * nearest;
          vec3 transmitted = refract(ray, -exitNormal, ior);
          if (dot(transmitted, transmitted) > 0.00001) {
            float f = f0 + (1.0 - f0) * pow(1.0 - clamp(dot(ray, exitNormal), 0.0, 1.0), 5.0);
            interior += throughput * (1.0 - f) * environment(transmitted);
            throughput *= f;
          }
          ray = reflect(ray, exitNormal);
          origin = boundary + ray * epsilon;
        }
        interior += throughput * environment(ray) * 0.25 + bodyColor * bodyFill;
        float fresnel = f0 + (1.0 - f0) * pow(1.0 - clamp(dot(-incident, normal), 0.0, 1.0), 5.0);
        gl_FragColor = vec4(mix(interior, surface, fresnel), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    toneMapped: true,
  }) as Sparkle;
  m.name = 'AMES sparkle (convex facet volume)';
  Object.defineProperty(m, 'color', { get: () => m.uniforms.bodyColor.value as Color });   // recoloured like any stone
  m.onBeforeRender = (_r, _s, _c, _g, object) => {
    m.uniforms.localToWorld.value.copy(object.matrixWorld);
    m.uniforms.worldToLocal.value.copy(object.matrixWorld).invert();
    m.uniformsNeedUpdate = true;
  };
  return m;
}

/** Fewer bounces inside every stone (a slow phone). */
export function easeSparkle(materials: Iterable<Sparkle>, bounces: number) {
  for (const m of materials) m.uniforms.traceBounces.value = Math.min(bounces, Number(m.defines.BOUNCE_COUNT));
}
