// The GPU ground's WebGL 2 (docs/specs/008-canvas/3d-view.md "The tab's floor is drawn, not painted"; blueprint:
// 3d-view.md): one quad, its pattern tile a mipmapped texture repeated in canvas px, projected by the same clip matrix
// the 3D scene draws through. No three.js: a quad needs none, and it keeps this off the scene's chunk.

const VERTEX = `#version 300 es
in vec3 a_pos;
uniform mat4 u_clip;
uniform vec2 u_tile;
out vec2 v_uv;
void main() {
  v_uv = a_pos.xy / u_tile;
  vec4 p = u_clip * vec4(a_pos, 1.0);
  // Depth 0 inside the frustum: the floor is never cut by the depth range, only by the GPU's clip at the horizon.
  gl_Position = vec4(p.xy, 0.0, p.w);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_tex;
out vec4 colour;
void main() {
  colour = texture(u_tex, v_uv);
}`;

export type FloorGround = {
  /** The pattern tile: an image of the tile, and the tile's size in canvas px. */
  setTile(image: TexImageSource, tile: { width: number; height: number }): void;
  /** Draws the quad (x y z per corner, a strip) through `clip` into a buffer of `width` by `height` device px. */
  draw(clip: Float64Array, quad: Float32Array, width: number, height: number): void;
  dispose(): void;
};

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

/** The ground on `canvas`, or null where WebGL 2 is missing (the page floor then shows). */
export function createFloorGround(canvas: HTMLCanvasElement): FloorGround | null {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
  });
  if (!gl) return null;
  const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  const buffer = gl.createBuffer();
  const texture = gl.createTexture();
  const vao = gl.createVertexArray();
  if (!buffer || !texture || !vao) return null;
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const aPos = gl.getAttribLocation(program, 'a_pos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
  const uClip = gl.getUniformLocation(program, 'u_clip');
  const uTile = gl.getUniformLocation(program, 'u_tile');
  const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic');
  let tile = { width: 1, height: 1 };
  let hasTile = false;

  return {
    setTile(image, size) {
      tile = size;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (anisotropy) {
        const max = gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number;
        gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max));
      }
      gl.generateMipmap(gl.TEXTURE_2D);
      hasTile = true;
    },
    draw(clip, quad, width, height) {
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!hasTile) return;
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, quad, gl.DYNAMIC_DRAW);
      gl.uniformMatrix4fv(uClip, false, Float32Array.from(clip));
      gl.uniform2f(uTile, tile.width, tile.height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      // The context itself stays the canvas's: a remount on the same canvas (Strict Mode, a hot reload) gets it back.
    },
  };
}
