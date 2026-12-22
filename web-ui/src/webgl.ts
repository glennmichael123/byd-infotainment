/**
 * Whether this browser can draw the 3D car. three.js needs WebGL 2, which an old
 * car WebView may lack, so check before starting the 3D and show a plain message
 * instead of crashing. The rest of the screen never depends on the answer.
 */
export function hasWebGL2(doc?: Pick<Document, 'createElement'>): boolean {
  try {
    // Inside the try, so a page with no document (tests, a server) answers false.
    const canvas = (doc ?? document).createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return false;
    // Give the context back straight away; the 3D view makes its own.
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}
