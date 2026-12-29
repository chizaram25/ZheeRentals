let found: boolean | undefined;

/** True when WebGL is drawn by the processor, where the glass would stall the page. */
export function softwareGl(): boolean {
  if (found !== undefined) return found;
  const gl = document.createElement('canvas').getContext('webgl');
  if (!gl) {
    found = true;
    return found;
  }
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  found = /swiftshader|llvmpipe|softpipe|basic render/i.test(name);
  return found;
}
