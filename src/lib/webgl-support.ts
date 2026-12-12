/** Whether this browser can draw 3D, asked once per page and the test context released at once.
 *  (Dec 2026: the design page asked on every render, each time opening a WebGL context that stayed alive; with the
 *  browser's cap on live contexts the piece's own 3D was lost, fell back to its still, and the next Make it yours
 *  choice rebuilt the whole scene: the freeze customers saw.) */
let answer: boolean | undefined;

export function canRun3D(): boolean {
  if (answer !== undefined) return answer;
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') || canvas.getContext('webgl')) as WebGLRenderingContext | null;
    answer = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { answer = false; }
  return answer;
}
