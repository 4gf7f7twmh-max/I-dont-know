// Darstellung des Wissensuniversums: WebGL2 mit Instancing und additivem Mischen (weicher Lichthof als
// Bloom-Annäherung); Rückfall auf Canvas-2D, wenn WebGL2 fehlt oder localStorage['myzel-netz-renderer'] = 'klassisch'.
// Ohne Imports. Braucht hslZuRgb aus universum-logik.js (wird davor eingesetzt). Nur lesend.

const VS = `#version 300 es
layout(location=0) in vec2 ecke;
layout(location=1) in vec2 lage;
layout(location=2) in float radius;
layout(location=3) in vec4 farbe;
uniform vec2 kamera; uniform float skala; uniform vec2 bild;
out vec2 v_ecke; out vec4 v_farbe;
void main() {
  float r = max(radius * skala, 1.5) * 3.0;
  vec2 p = (lage - kamera) * skala + ecke * r;
  gl_Position = vec4(p.x / bild.x * 2.0, -p.y / bild.y * 2.0, 0.0, 1.0);
  v_ecke = ecke * 3.0; v_farbe = farbe;
}`;
const FS = `#version 300 es
precision mediump float;
in vec2 v_ecke; in vec4 v_farbe; out vec4 aus;
void main() {
  float d = length(v_ecke);
  float kern = smoothstep(1.0, 0.8, d);
  float hof = exp(-d * d * 0.9) * 0.55;
  float a = (kern + hof) * v_farbe.a;
  if (a < 0.004) discard;
  aus = vec4(v_farbe.rgb * a, a);
}`;
const LVS = `#version 300 es
layout(location=0) in vec2 p; layout(location=1) in float a;
uniform vec2 kamera; uniform float skala; uniform vec2 bild; out float v_a;
void main() { vec2 q = (p - kamera) * skala; gl_Position = vec4(q.x / bild.x * 2.0, -q.y / bild.y * 2.0, 0.0, 1.0); v_a = a; }`;
const LFS = `#version 300 es
precision mediump float; in float v_a; uniform vec3 farbe; out vec4 aus;
void main() { aus = vec4(farbe * v_a, v_a); }`;

function programm(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [typ, quelle] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(typ);
    gl.shaderSource(s, quelle); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}

export class UniversumGL {
  static moeglich(canvas) {
    try { if (globalThis.localStorage?.getItem('myzel-netz-renderer') === 'klassisch') return false; } catch { /* egal */ }
    return !!canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: true });
  }

  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: true });
    this.gl = gl;
    this.punktProg = programm(gl, VS, FS);
    this.linienProg = programm(gl, LVS, LFS);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const ecke = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, ecke);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.inst = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    const schritt = 7 * 4;
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, schritt, 0); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, schritt, 8); gl.vertexAttribDivisor(2, 1);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, schritt, 12); gl.vertexAttribDivisor(3, 1);
    gl.bindVertexArray(null);
    this.lvao = gl.createVertexArray();
    gl.bindVertexArray(this.lvao);
    this.lbuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lbuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 12, 8);
    gl.bindVertexArray(null);
  }

  zeichne({ punkte, linien, kamera, breite, hoehe, dunkel = true, auswahl = null }) {
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    const hg = dunkel ? [0.03, 0.035, 0.06] : [0.97, 0.97, 0.985];
    gl.clearColor(hg[0], hg[1], hg[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, dunkel ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); // additiv im Dunkeln
    const uniform = (p) => {
      gl.useProgram(p);
      gl.uniform2f(gl.getUniformLocation(p, 'kamera'), kamera.x, kamera.y);
      gl.uniform1f(gl.getUniformLocation(p, 'skala'), kamera.skala);
      gl.uniform2f(gl.getUniformLocation(p, 'bild'), breite, hoehe);
    };
    if (linien.length) {
      const d = new Float32Array(linien.length * 6);
      linien.forEach((l, i) => { const a = l.staerke * (dunkel ? 0.35 : 0.5); d.set([l.x1, l.y1, a, l.x2, l.y2, a], i * 6); });
      uniform(this.linienProg);
      gl.uniform3fv(gl.getUniformLocation(this.linienProg, 'farbe'), dunkel ? [0.55, 0.65, 0.95] : [0.2, 0.25, 0.45]);
      gl.bindVertexArray(this.lvao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.lbuf);
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.LINES, 0, linien.length * 2);
    }
    const d = new Float32Array(punkte.length * 7);
    punkte.forEach((p, i) => {
      const [r, g, b] = hslZuRgb(p.farbton, 0.7, dunkel ? 0.62 : 0.45);
      const hell = p.id === auswahl ? 1 : p.hell;
      d.set([p.x, p.y, p.r, r, g, b, hell], i * 7);
    });
    uniform(this.punktProg);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, punkte.length);
    gl.bindVertexArray(null);
  }
}

/** Rückfall ohne WebGL2. */
export class Universum2D {
  constructor(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); }
  zeichne({ punkte, linien, kamera, breite, hoehe, dunkel = true, auswahl = null }) {
    const c = this.ctx, dpr = this.canvas.width / breite;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = dunkel ? '#080910' : '#f7f7fb';
    c.fillRect(0, 0, breite, hoehe);
    const bx = (x) => (x - kamera.x) * kamera.skala + breite / 2, by = (y) => (y - kamera.y) * kamera.skala + hoehe / 2;
    for (const l of linien) {
      c.strokeStyle = dunkel ? `rgba(140,165,240,${l.staerke * 0.35})` : `rgba(50,60,110,${l.staerke * 0.45})`;
      c.setLineDash(l.gestrichelt ? [3, 3] : []);
      c.beginPath(); c.moveTo(bx(l.x1), by(l.y1)); c.lineTo(bx(l.x2), by(l.y2)); c.stroke();
    }
    c.setLineDash([]);
    c.globalCompositeOperation = dunkel ? 'lighter' : 'source-over';
    for (const p of punkte) {
      const x = bx(p.x), y = by(p.y), r = Math.max(1.5, p.r * kamera.skala);
      if (x < -r * 3 || y < -r * 3 || x > breite + r * 3 || y > hoehe + r * 3) continue;
      const farbe = `hsla(${p.farbton},70%,${dunkel ? 62 : 45}%,`;
      const hof = c.createRadialGradient(x, y, 0, x, y, r * 3);
      hof.addColorStop(0, `${farbe}${(p.id === auswahl ? 1 : p.hell) * 0.5})`); hof.addColorStop(1, `${farbe}0)`);
      c.fillStyle = hof; c.beginPath(); c.arc(x, y, r * 3, 0, Math.PI * 2); c.fill();
      c.fillStyle = `${farbe}${p.id === auswahl ? 1 : p.hell})`; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  }
}
