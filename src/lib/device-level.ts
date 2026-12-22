// The phones HOUSEofAMES supports, and what each gets (owner, 22 Dec 2026: "be specific as to which phones are compatible
// and stick to it"). The list people read is docs/supported-phones.md; this is the same list as the browser can see it.
// A website is never told a phone's model, only its graphics chip (Android) or its iOS version (iPhone), so the line is
// drawn on those. Change the two together: scripts/test-device-level.mjs holds the named phones to their levels.
import { useSyncExternalStore } from 'react';

/** Since 22 Dec 2026 the shop opens on 'full' only (components/PhoneGate); the two lighter levels remain for the pages
 *  that open on any phone. full: everything. standard: live 3D at a lighter setting, no light-traced Photograph. photos: pictures and the
 *  single-piece viewer; a whole collection is shown as pictures, not live 3D. */
export type DeviceLevel = 'full' | 'standard' | 'photos';

export function levelOf(gpu: string, ua: string): DeviceLevel {
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return 'photos';
  const ios = /iPhone|iPad|iPod/.test(ua);
  if (ios) {   // "Version/26" on Safari; an in-app browser (WhatsApp, Instagram) gives only the system version
    const v = Number(/Version\/(\d+)/.exec(ua)?.[1] ?? /OS (\d+)_/.exec(ua)?.[1] ?? 0);
    return v >= 17 ? 'full' : 'standard';   // iOS 17 needs an iPhone XS or XR at least; older ones stop at 16
  }
  if (!/Android|Mobile|HarmonyOS/i.test(ua)) return 'full';   // computers
  if (/xclipse|immortalis/i.test(gpu)) return 'full';
  const adreno = Number(/adreno[^\d]*(\d{3})/i.exec(gpu)?.[1] ?? 0);
  if (adreno) return [640, 650, 660, 680, 690, 725, 730, 732, 735, 740, 750].includes(adreno) || adreno >= 825 ? 'full' : adreno >= 620 ? 'standard' : 'photos';
  const mali = Number(/mali-g(\d{2,3})/i.exec(gpu)?.[1] ?? 0);
  if (mali) return [76, 77, 78, 610, 710, 715, 720, 725, 925].includes(mali) ? 'full' : [68, 72, 615].includes(mali) ? 'standard' : 'photos';
  if (/mali-|powervr/i.test(gpu)) return 'photos';
  return 'full';   // a chip we do not know is most likely newer than this list: never turn a new flagship away
}

let level: DeviceLevel | null = null;
/** This device's level, read once. */
export function deviceLevel(): DeviceLevel {
  if (level) return level;
  if (process.env.NODE_ENV === 'development') { try { const q = localStorage.getItem('ames-qa-device-level'); return level = (q as DeviceLevel) || 'full'; } catch { return level = 'full'; } }
  let gpu = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl2'), info = gl?.getExtension('WEBGL_debug_renderer_info');
    if (!gl) return level = 'photos';
    gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { /* unknown chip */ }
  return level = levelOf(gpu, navigator.userAgent);
}
const never = () => () => {};
/** null while the page is still being served. */
export function useDeviceLevel(): DeviceLevel | null { return useSyncExternalStore<DeviceLevel | null>(never, deviceLevel, () => null); }
