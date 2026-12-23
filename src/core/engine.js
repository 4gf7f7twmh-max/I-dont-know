// Renderer und Nachbearbeitung.
// Ablauf: Szene (HDR) -> Umgebungsverdeckung -> Bloom-Kette -> Komposition
// (Bodenspiegelung, Tuschekontur, Stichschraffur, Farbgebung) -> Kantenglättung.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, damp } from './util.js';

const VERT = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const AO_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform highp sampler2D tDepth;
uniform mat4 uProjInv, uProj;
uniform vec2 uRes;
uniform float uRadius;
vec3 vpos(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 p = uProjInv * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
  float d = texture2D(tDepth, vUv).x;
  if (d >= 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 P = vpos(vUv);
  vec2 px = 1.0 / uRes;
  vec3 r = vpos(vUv + vec2(px.x, 0.0)), l = vpos(vUv - vec2(px.x, 0.0));
  vec3 u = vpos(vUv + vec2(0.0, px.y)), b = vpos(vUv - vec2(0.0, px.y));
  vec3 dx = abs(r.z - P.z) < abs(l.z - P.z) ? r - P : P - l;
  vec3 dy = abs(u.z - P.z) < abs(b.z - P.z) ? u - P : P - b;
  vec3 N = normalize(cross(dx, dy));
  float rot = ign(gl_FragCoord.xy) * 6.2831853;
  float scr = uRadius * uProj[1][1] * 0.5 / max(-P.z, 0.1);
  scr = min(scr, 0.25);
  float occ = 0.0;
  for (int i = 0; i < 10; i++) {
    float a = rot + float(i) * 2.3999632;
    float rr = sqrt((float(i) + 0.5) / 10.0) * scr;
    vec2 o = vec2(cos(a) * uRes.y / uRes.x, sin(a)) * rr;
    vec3 S = vpos(vUv + o) - P;
    float len = length(S);
    occ += max(0.0, dot(S, N) / (len + 1e-4) - 0.12) * smoothstep(uRadius * 1.6, uRadius * 0.2, len);
  }
  float ao = clamp(1.0 - occ * 0.24, 0.0, 1.0);
  gl_FragColor = vec4(ao, ao, ao, 1.0);
}`;

const AO_BLUR = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tAO; uniform highp sampler2D tDepth; uniform vec2 uRes; uniform float uNF;
void main(){
  vec2 px = 1.0 / uRes; float dc = 1.0 / (1.0 - texture2D(tDepth, vUv).x + 1e-7); float s = 0.0, w = 0.0;
  for (int x = -2; x <= 1; x++) for (int y = -2; y <= 1; y++) {
    vec2 o = (vec2(float(x), float(y)) + 0.5) * px;
    float dd = 1.0 / (1.0 - texture2D(tDepth, vUv + o).x + 1e-7);
    float k = 1.0 / (1.0 + abs(dd - dc) / dc * 40.0);
    s += texture2D(tAO, vUv + o).x * k; w += k;
  }
  float v = s / w; gl_FragColor = vec4(v, v, v, 1.0);
}`;

const DOWN_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uPx; uniform float uFirst;
vec3 s(vec2 o){ vec3 c = texture2D(tSrc, vUv + o * uPx).rgb; c = min(c, vec3(60.0)); return uFirst > 0.5 ? c / (1.0 + max(c.r, max(c.g, c.b)) * 0.08) : c; }
void main(){
  vec3 c = s(vec2(0.0)) * 4.0 + s(vec2(-1.0, -1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, 1.0));
  c += (s(vec2(0.0, -1.0)) + s(vec2(0.0, 1.0)) + s(vec2(-1.0, 0.0)) + s(vec2(1.0, 0.0))) * 2.0;
  c = c / 16.0;
  if (!(c.r >= 0.0 && c.g >= 0.0 && c.b >= 0.0)) c = vec3(0.0);
  gl_FragColor = vec4(c, 1.0);
}`;

const UP_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv; uniform sampler2D tSrc, tAdd; uniform vec2 uPx; uniform float uMix;
void main(){
  vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
  c += texture2D(tSrc, vUv + vec2(-uPx.x, -uPx.y)).rgb + texture2D(tSrc, vUv + vec2(uPx.x, -uPx.y)).rgb;
  c += texture2D(tSrc, vUv + vec2(-uPx.x, uPx.y)).rgb + texture2D(tSrc, vUv + vec2(uPx.x, uPx.y)).rgb;
  c += (texture2D(tSrc, vUv + vec2(0.0, uPx.y)).rgb + texture2D(tSrc, vUv - vec2(0.0, uPx.y)).rgb + texture2D(tSrc, vUv + vec2(uPx.x, 0.0)).rgb + texture2D(tSrc, vUv - vec2(uPx.x, 0.0)).rgb) * 2.0;
  gl_FragColor = vec4(mix(texture2D(tAdd, vUv).rgb, c / 16.0, uMix), 1.0);
}`;

const COMP_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor, tBloom, tBlur, tAO; uniform highp sampler2D tDepth;
uniform vec2 uRes; uniform float uTime, uPxScale;
uniform mat4 uViewInv, uProjInv, uProj, uView; uniform vec3 uCam;
uniform float uBloom, uAO, uEdge, uHatch, uExposure, uSat, uContrast, uVig, uGrain, uCA, uHurt, uTrip, uFade, uFlash, uSpeed, uGray;
uniform vec3 uTint, uShadowTint, uFadeCol, uFlashCol, uInk;
uniform vec4 uFloor;   // Höhe, Stärke, Rauheit, Aktiv
uniform float uEdgeFar, uFloorH, uHaze; uniform vec4 uLP[6]; uniform vec3 uLC[6]; uniform int uLN; uniform vec3 uDof; // Stärke, Schärfeebene, Blende in Pixeln
float unsch(float z){ return clamp((abs(z - uDof.y) / max(uDof.y, 0.4) - 0.16) * (z > uDof.y ? 1.0 : 1.7), 0.0, 1.0) * uDof.x; }
#ifndef MAX_STEPS
#define MAX_STEPS 18
#endif
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
float depthAt(vec2 uv){ return texture2D(tDepth, uv).x; }
vec3 viewPos(vec2 uv, float d){ vec4 p = uProjInv * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
float invZ(float d){ return (uProjInv[2][3] * (d * 2.0 - 1.0) + uProjInv[3][3]); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 hueRot(vec3 c, float a){ float s = sin(a), k = cos(a); vec3 w = vec3(0.57735); return c * k + cross(w, c) * s + w * dot(w, c) * (1.0 - k); }
float hatchLines(vec2 p, float dist, float ang){
  float s = sin(ang), c = cos(ang); float q = p.x * c + p.y * s;
  q += vn(p * 3.0) * 0.02;
  float l = log2(max(dist, 0.3) * 0.62); float f = fract(l); float b = exp2(-floor(l)) * 46.0;
  float fw = length(vec2(dFdx(q), dFdy(q))) * b;
  float a = abs(fract(q * b) - 0.5) * 2.0, d = abs(fract(q * b * 0.5) - 0.5) * 2.0;
  return mix(mix(a, d, smoothstep(0.35, 0.95, f)), 1.0, smoothstep(0.22, 0.46, fw));
}
void main(){
  vec2 uv = vUv; vec2 px = 1.0 / uRes;
  if (uTrip > 0.001) {
    vec2 c = uv - 0.5; float r = length(c);
    float a = sin(r * 9.0 - uTime * 1.7) * 0.10 * uTrip + sin(uTime * 0.7) * 0.05 * uTrip;
    c = mat2(cos(a), -sin(a), sin(a), cos(a)) * c;
    c += vec2(sin(uv.y * 14.0 + uTime * 2.1), cos(uv.x * 12.0 - uTime * 1.8)) * 0.006 * uTrip;
    c *= 1.0 - 0.05 * uTrip * (1.0 + sin(uTime * 1.3));
    uv = c + 0.5;
  }
  float d = depthAt(uv);
  vec3 col;
  if (uCA > 0.0001) {
    vec2 o = (uv - 0.5) * uCA * dot(uv - 0.5, uv - 0.5) * 4.0;
    col = vec3(texture2D(tColor, uv + o).r, texture2D(tColor, uv).g, texture2D(tColor, uv - o).b);
  } else col = texture2D(tColor, uv).rgb;
  if (uSpeed > 0.001) {
    vec2 dir = (vec2(0.5, 0.46) - uv) * uSpeed * 0.06; vec3 a = col;
    a += texture2D(tColor, uv + dir).rgb + texture2D(tColor, uv + dir * 2.0).rgb + texture2D(tColor, uv + dir * 3.0).rgb;
    col = mix(col, a * 0.25, smoothstep(0.12, 0.6, length(uv - 0.5)));
  }
  // Tiefenschärfe in Gesprächen: Scheibe aus zwölf Proben, scharfe Figuren laufen nicht in den Hintergrund aus
  float weich = 0.0;
  if (uDof.x > 0.02) {
    float z0 = -viewPos(uv, d).z, k0 = unsch(z0); weich = k0;
    if (k0 > 0.03) { vec3 s = col; float w = 1.0, dr = hash(gl_FragCoord.xy) * 6.283; for (int i = 0; i < 12; i++) { float r = sqrt((float(i) + 0.6) / 12.0), a = float(i) * 2.39996 + dr; vec2 q = uv + vec2(cos(a), sin(a)) * r * k0 * uDof.z * px; float zi = -viewPos(q, depthAt(q)).z, g = zi < z0 - 0.35 ? unsch(zi) : 1.0; vec3 c = min(texture2D(tColor, q).rgb, vec3(14.0)); g *= 1.0 + 0.6 * smoothstep(0.8, 4.0, max(c.r, max(c.g, c.b))); s += c * g; w += g; } col = mix(s / w, texture2D(tBlur, uv).rgb, smoothstep(0.7, 1.0, k0) * 0.45); }
  }
  bool sky = d >= 0.99999;
  vec3 V = viewPos(uv, d); vec3 W = (uViewInv * vec4(V, 1.0)).xyz;
  float dist = -V.z;
  float ao = 1.0;
#ifdef USE_AO
  if (!sky) { ao = mix(1.0, texture2D(tAO, uv).x, uAO); col *= ao; }
#endif
  // Glänzender Boden: Strahl in den Tiefenpuffer verfolgen, Treffer unscharf aus der Bloom-Kette lesen.
#ifdef USE_SSR
  if (!sky && uFloor.w > 0.5 && abs(W.y - uFloor.x) < 0.035 && uCam.y > uFloor.x) {
    vec3 I = normalize(W - uCam);
    vec3 R = vec3(I.x, -I.y, I.z);
    vec3 Rv = (uView * vec4(R, 0.0)).xyz;
    // Bis zur Lampenhöhe wird nach Hindernissen gesucht, dort liegt eine gedachte Ebene. So bleiben Lampen im Spiegel lückenlos.
    float jit = hash(gl_FragCoord.xy + fract(uTime) * 61.0), tMax = uFloorH / max(R.y, 0.015);
    float stepL = 0.10 + dist * 0.024, t = stepL * (0.35 + 0.65 * jit); vec2 hit = vec2(-1.0); float th = 0.0;
    for (int i = 0; i < MAX_STEPS; i++) {
      bool last = t >= tMax; if (last) t = tMax;
      vec3 S = V + Rv * t; vec4 q = uProj * vec4(S, 1.0); vec2 suv = q.xy / q.w * 0.5 + 0.5;
      if (q.w <= 0.0 || suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) break;
      if (last) { hit = suv; th = t; break; }
      float sd = depthAt(suv); float z = -viewPos(suv, sd).z; float dz = -S.z - z;
      if (dz > 0.0 && dz < stepL * 2.0 + 0.22) {
        float lo = max(0.0, t - stepL), hi = t;
        for (int j = 0; j < 5; j++) { float m = (lo + hi) * 0.5; vec3 M = V + Rv * m; vec4 mq = uProj * vec4(M, 1.0); vec2 muv = mq.xy / mq.w * 0.5 + 0.5; if (-M.z > -viewPos(muv, depthAt(muv)).z) { hi = m; suv = muv; } else lo = m; }
        hit = suv; th = hi; break;
      }
      hit = suv; th = t; t += stepL; stepL *= 1.20;
    }
    float fres = 0.10 + 0.90 * pow(1.0 - clamp(-I.y, 0.0, 1.0), 3.0);
    float tile = 0.75 + 0.25 * vn(W.xz * 1.7) - 0.18 * vn(W.xz * 9.0) * uFloor.z;
    vec3 rc = vec3(0.0); float ra = 0.0;
    if (hit.x >= 0.0) {
      vec2 e = smoothstep(vec2(0.0), vec2(0.09), hit) * smoothstep(vec2(0.0), vec2(0.09), 1.0 - hit);
      float blur = clamp(th * uFloor.z * 0.5 + uFloor.z * 0.45, 0.0, 1.0);
      vec2 wob = (vec2(vn(W.xz * 7.0), vn(W.xz * 7.0 + 9.0)) - 0.5) * 0.012 * uFloor.z;
      rc = mix(texture2D(tColor, hit + wob).rgb, texture2D(tBlur, hit + wob).rgb, blur); ra = e.x * e.y;
    }
    rc = min(rc, vec3(12.0));
    col = mix(col, col * 0.55 + rc, clamp(fres * uFloor.y * tile, 0.0, 1.0) * ra);
  }
#endif
  // Tuschekontur: 1/z ist auf Ebenen linear, die zweite Ableitung zeigt also genau Kanten und Knicke.
  float edge = 0.0;
  if (uEdge > 0.0) {
    float th = uPxScale; vec2 o = px * th;
    float c0 = invZ(d);
    float l = invZ(depthAt(uv - vec2(o.x, 0.0))), r = invZ(depthAt(uv + vec2(o.x, 0.0)));
    float u = invZ(depthAt(uv + vec2(0.0, o.y))), b = invZ(depthAt(uv - vec2(0.0, o.y)));
    float lapH = abs(l + r - 2.0 * c0), lapV = abs(u + b - 2.0 * c0);
    float k = uProj[1][1] * uRes.y * 0.5 / th;
    float ref = max(abs(c0), 1e-5);
    float e = max(lapH, lapV) / ref * k;
    edge = smoothstep(0.55, 2.4, e) * uEdge;
    float dn = 1.0 / max(max(max(abs(l), abs(r)), max(abs(u), abs(b))), 1e-6);
    edge *= 1.0 - smoothstep(uEdgeFar * 0.35, uEdgeFar, min(dn, sky ? 1e9 : dist));
  }
  edge *= 1.0 - weich * 0.92; // unscharfe Dinge bekommen keine scharfe Kontur
  vec3 bloom = texture2D(tBloom, uv).rgb;
  // Stichschraffur wie auf alten Geldscheinen, nur in dunklen Flächen, fest an der Welt verankert.
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722)) * uExposure;
  if (!sky && uHatch > 0.0) {
    vec3 dx = dFdx(W), dy = dFdy(W); vec3 n = abs(normalize(cross(dx, dy) + 1e-9));
    vec2 p = n.y > n.x && n.y > n.z ? W.xz : (n.x > n.z ? W.zy : W.xy);
    float s = pow(clamp(lum, 0.0, 1.0), 0.4545);
    float h1 = 1.0 - smoothstep(0.0, 0.34, hatchLines(p, dist, 0.72) - (0.52 - s) * 1.1);
    float h2 = 1.0 - smoothstep(0.0, 0.34, hatchLines(p, dist, -0.86) - (0.30 - s) * 1.4);
    float h = max(h1 * smoothstep(0.62, 0.36, s), h2 * smoothstep(0.36, 0.16, s));
    h *= uHatch * (1.0 - weich) * (1.0 - smoothstep(12.0, 30.0, dist)) * (1.0 - edge) * (n.y > 0.8 ? 0.30 : 1.0);
    col *= 1.0 - h * 0.42;
    col += h * 0.012 * uShadowTint;
  }
  col = mix(col, col * uInk, edge * 0.94);
  // Dunst, der das Licht der Umgebung fängt: trennt Vorder- und Hintergrund
  if (!sky) col = mix(col, bloom * 1.12 + uShadowTint * 0.012, (1.0 - exp(-max(0.0, dist - 1.5) * 0.045)) * uHaze);
  // Leuchtender Dunst um die Lampen: das Streulicht entlang des Sehstrahls hat eine geschlossene Lösung, es braucht keine Schrittfolge
  if (uLN > 0) { vec3 rd = W - uCam; float tm = sky ? 40.0 : length(rd); rd = normalize(rd); vec3 gl = vec3(0.0); for (int i = 0; i < 6; i++) { if (i >= uLN) break; vec3 q = uCam - uLP[i].xyz; float b = dot(rd, q), s = inversesqrt(max(dot(q, q) - b * b, 0.05)); gl += uLC[i] * uLP[i].w * s * max(0.0, atan((tm + b) * s) - atan(b * s)); } col += max(gl - 0.012, vec3(0.0)) * (0.82 + 0.36 * vn(uv * vec2(5.0, 3.0) + uTime * 0.05)); }
  col = mix(col, bloom * vec3(1.05, 1.0, 0.97), uBloom);
  col *= uExposure;
  if (uFlash > 0.0) col = mix(col, uFlashCol, uFlash);
  col = aces(col * 0.86);
  col = pow(col, vec3(0.4545));
  float g = dot(col, vec3(0.299, 0.587, 0.114));
  // Im Zeitlupen- und Sterbemodus bleibt nur Rot farbig.
  float red = smoothstep(0.12, 0.38, col.r - max(col.g, col.b));
  col = mix(vec3(g), col, uSat * mix(1.0, red, uGray));
  col = (col - 0.5) * uContrast + 0.5;
  col = mix(uShadowTint * 0.32 * (1.0 - g) + col * (1.0 - 0.12 * (1.0 - g)), col, smoothstep(0.0, 0.55, g) * 0.75 + 0.25);
  col *= uTint;
  if (uTrip > 0.001) col = mix(col, clamp(hueRot(col, sin(uTime * 0.6 + length(uv - 0.5) * 5.0) * 1.5), 0.0, 1.0) * vec3(1.08, 1.0, 1.12), uTrip * 0.75);
  vec2 q = vUv - 0.5; float vg = dot(q, q);
  col *= 1.0 - vg * uVig * 1.6;
  if (uHurt > 0.001) {
    float n = vn(vUv * vec2(9.0, 5.0) + 3.0) * 0.6 + vn(vUv * vec2(31.0, 19.0)) * 0.4;
    float m = smoothstep(0.34 - uHurt * 0.26, 0.62, vg * 1.9 + n * 0.22 * uHurt);
    col = mix(col, vec3(0.42, 0.0, 0.015) * (0.6 + n * 0.7), m * clamp(uHurt * 1.3, 0.0, 0.9));
  }
  col += (hash(gl_FragCoord.xy + fract(uTime * 7.13) * 100.0) - 0.5) * uGrain;
  col = mix(col, uFadeCol, uFade);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const FXAA_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uPx;
float L(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
void main(){
  vec3 m = texture2D(tSrc, vUv).rgb;
  float lm = L(m), a = L(texture2D(tSrc, vUv + vec2(-1.0, -1.0) * uPx).rgb), b = L(texture2D(tSrc, vUv + vec2(1.0, -1.0) * uPx).rgb);
  float c = L(texture2D(tSrc, vUv + vec2(-1.0, 1.0) * uPx).rgb), d = L(texture2D(tSrc, vUv + vec2(1.0, 1.0) * uPx).rgb);
  float mn = min(lm, min(min(a, b), min(c, d))), mx = max(lm, max(max(a, b), max(c, d)));
  if (mx - mn < max(0.035, mx * 0.1)) { gl_FragColor = vec4(m, 1.0); return; }
  vec2 dir = vec2(-((a + b) - (c + d)), (a + c) - (b + d));
  float rd = max((a + b + c + d) * 0.03125, 0.0078125);
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + rd), -8.0, 8.0) * uPx;
  vec3 A = 0.5 * (texture2D(tSrc, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(tSrc, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
  vec3 B = A * 0.5 + 0.25 * (texture2D(tSrc, vUv - dir * 0.5).rgb + texture2D(tSrc, vUv + dir * 0.5).rgb);
  float lb = L(B);
  vec3 o = (lb < mn || lb > mx) ? A : B; vec3 m0 = texture2D(tSrc, vUv).rgb; o += (m0 - 0.25 * (texture2D(tSrc, vUv + vec2(uPx.x, 0.0)).rgb + texture2D(tSrc, vUv - vec2(uPx.x, 0.0)).rgb + texture2D(tSrc, vUv + vec2(0.0, uPx.y)).rgb + texture2D(tSrc, vUv - vec2(0.0, uPx.y)).rgb)) * 0.34 * (1.0 - smoothstep(0.08, 0.3, mx - mn)); // feine Schärfung, Kanten bleiben unberührt
  gl_FragColor = vec4(clamp(o, 0.0, 1.0), 1.0);
}`;

export const QUALITY = {
  low: { name: 'Niedrig', scale: 0.72, maxPx: 1.0e6, msaa: 0, ao: false, ssr: 0, shadow: 1024, levels: 4, lights: 4, fx: 0.55 },
  mid: { name: 'Mittel', scale: 0.9, maxPx: 1.7e6, msaa: 0, ao: true, ssr: 14, shadow: 1536, levels: 5, lights: 6, fx: 0.85 },
  high: { name: 'Hoch', scale: 1, maxPx: 2.7e6, msaa: 4, ao: true, ssr: 22, shadow: 2048, levels: 6, lights: 8, fx: 1 },
};

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.info.autoReset = false; r.setPixelRatio(1);
    this.quality = 'mid'; this.q = QUALITY.mid; this.dyn = 1; this.time = 0;
    this.camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.08, 420);
    this.tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.tri.frustumCulled = false;
    this.fsScene = new THREE.Scene(); this.fsScene.add(this.tri); this.fsScene.matrixAutoUpdate = false;
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.grade = this.defaultGrade(); this.fx = { hurt: 0, trip: 0, fade: 0, flash: 0, speed: 0, gray: 0, ca: 0, dof: 0, foc: 3 };
    this.fadeCol = new THREE.Color(0, 0, 0); this.flashCol = new THREE.Color(1, 1, 1);
    this.frameMs = 16; this.dynTimer = 0; this.dynEnabled = true;
    this._mats(); this.setQuality('mid');
  }
  defaultGrade() {
    return { exposure: 1.05, sat: 1.08, contrast: 1.06, vig: 0.85, grain: 0.035, bloom: 0.09, ao: 0.95, edge: 1, edgeFar: 60, hatch: 0.8, tint: [1, 1, 1], shadow: [0.02, 0.03, 0.09], ink: [0.05, 0.04, 0.07], floor: null };
  }
  setGrade(g) { this.grade = Object.assign(this.defaultGrade(), g || {}); }
  _sm(frag, uniforms, defines) { return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, defines: defines || {}, depthTest: false, depthWrite: false, toneMapped: false }); }
  _mats() {
    const v = (x) => ({ value: x }), V2 = () => v(new THREE.Vector2()), M4 = () => v(new THREE.Matrix4()), C = () => v(new THREE.Color());
    this.mAO = this._sm(AO_FRAG, { tDepth: v(null), uProj: M4(), uProjInv: M4(), uRes: V2(), uRadius: v(0.55) });
    this.mAOB = this._sm(AO_BLUR, { tDepth: v(null), tAO: v(null), uRes: V2(), uNF: v(0) });
    this.mDown = this._sm(DOWN_FRAG, { tSrc: v(null), uPx: V2(), uFirst: v(0) });
    this.mUp = this._sm(UP_FRAG, { tSrc: v(null), tAdd: v(null), uPx: V2(), uMix: v(0.6) });
    this.mComp = this._sm(COMP_FRAG, {
      tColor: v(null), tBloom: v(null), tBlur: v(null), tAO: v(null), tDepth: v(null), uRes: V2(), uTime: v(0), uPxScale: v(1),
      uViewInv: M4(), uProjInv: M4(), uProj: M4(), uView: M4(), uCam: v(new THREE.Vector3()),
      uBloom: v(0), uAO: v(1), uEdge: v(1), uHatch: v(1), uExposure: v(1), uSat: v(1), uContrast: v(1), uVig: v(1), uGrain: v(0), uCA: v(0), uHurt: v(0), uTrip: v(0), uFade: v(0), uFlash: v(0), uSpeed: v(0), uGray: v(0),
      uTint: C(), uShadowTint: C(), uFadeCol: C(), uFlashCol: C(), uInk: C(), uFloor: v(new THREE.Vector4()), uFloorH: v(3.4), uEdgeFar: v(60), uHaze: v(0.3), uLP: v(Array.from({ length: 6 }, () => new THREE.Vector4())), uLC: v(Array.from({ length: 6 }, () => new THREE.Color())), uLN: v(0), uDof: v(new THREE.Vector3(0, 3, 11)),
    });
    this.mFxaa = this._sm(FXAA_FRAG, { tSrc: v(null), uPx: V2() });
  }
  setQuality(name) {
    this.quality = QUALITY[name] ? name : 'mid'; this.q = QUALITY[this.quality]; this.dyn = 1;
    this.mComp.defines = {}; if (this.q.ao) this.mComp.defines.USE_AO = 1; if (this.q.ssr) { this.mComp.defines.USE_SSR = 1; this.mComp.defines.MAX_STEPS = this.q.ssr; }
    this.mComp.needsUpdate = true; this.w = 0; this.resize(true);
  }
  resize(force) {
    const cw = this.canvas.clientWidth || innerWidth, ch = this.canvas.clientHeight || innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    let s = dpr * this.q.scale * this.dyn; const px = cw * ch * s * s, cap = this.q.maxPx * this.dyn;
    if (px > cap) s *= Math.sqrt(cap / px);
    const w = Math.max(320, Math.round(cw * s)), h = Math.max(180, Math.round(ch * s));
    if (!force && w === this.w && h === this.h) return;
    this.w = w; this.h = h; this.cssH = ch;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = cw / Math.max(1, ch); this.camera.updateProjectionMatrix();
    this._targets();
  }
  _targets() {
    const { w, h, q } = this; for (const t of this.all || []) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); } this.all = [];
    const mk = (W, H, o) => { const t = new THREE.WebGLRenderTarget(Math.max(1, W | 0), Math.max(1, H | 0), Object.assign({ depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }, o)); this.all.push(t); return t; };
    const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.rtScene = mk(w, h, { depthBuffer: true, depthTexture: dt, samples: q.msaa });
    if (q.ao) { this.rtAO = mk(w / 2, h / 2, { type: THREE.UnsignedByteType }); this.rtAO2 = mk(w / 2, h / 2, { type: THREE.UnsignedByteType }); }
    this.down = []; this.up = []; let W = w / 2, H = h / 2;
    for (let i = 0; i < q.levels; i++) { this.down.push(mk(W, H)); if (i < q.levels - 1) this.up.push(mk(W, H)); W /= 2; H /= 2; }
    this.rtLdr = mk(w, h, { type: THREE.UnsignedByteType });
  }
  // Die stärksten Lampen der Umgebung leuchten im Dunst
  dunst(rig) { const u = this.mComp.uniforms, L = this._dl || (this._dl = []); L.length = 0; if (rig && this.q.ao) for (const A of [rig.slots, rig.flashes]) for (const q of A) if (q.p.intensity > 0.05) L.push(q.p); L.sort((a, b) => b.intensity - a.intensity); const n = u.uLN.value = Math.min(6, L.length); for (let i = 0; i < n; i++) { const p = L[i]; u.uLP.value[i].set(p.position.x, p.position.y, p.position.z, Math.min(40, p.intensity) * 0.0023); u.uLC.value[i].copy(p.color); } }
  _pass(mat, target) { this.tri.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.fsScene, this.fsCam); }
  render(scene, camera = this.camera, dt = 0.016) {
    const r = this.renderer, g = this.grade, fx = this.fx; this.time += dt; r.info.reset();
    camera.updateMatrixWorld();
    r.setRenderTarget(this.rtScene); r.autoClear = true; r.render(scene, camera); r.autoClear = false;
    this.drawCalls = r.info.render.calls; this.tris = r.info.render.triangles;
    const depth = this.rtScene.depthTexture, color = this.rtScene.texture;
    if (this.q.ao) {
      let u = this.mAO.uniforms; u.tDepth.value = depth; u.uProj.value.copy(camera.projectionMatrix); u.uProjInv.value.copy(camera.projectionMatrixInverse); u.uRes.value.set(this.rtAO.width, this.rtAO.height); this._pass(this.mAO, this.rtAO);
      u = this.mAOB.uniforms; u.tDepth.value = depth; u.tAO.value = this.rtAO.texture; u.uRes.value.set(this.rtAO.width, this.rtAO.height); this._pass(this.mAOB, this.rtAO2);
    }
    let src = color, sw = this.w, sh = this.h; const du = this.mDown.uniforms;
    for (let i = 0; i < this.down.length; i++) { const t = this.down[i]; du.tSrc.value = src; du.uPx.value.set(1 / sw, 1 / sh); du.uFirst.value = i ? 0 : 1; this._pass(this.mDown, t); src = t.texture; sw = t.width; sh = t.height; }
    const uu = this.mUp.uniforms; let cur = this.down[this.down.length - 1];
    for (let i = this.up.length - 1; i >= 0; i--) { uu.tSrc.value = cur.texture; uu.tAdd.value = this.down[i].texture; uu.uPx.value.set(1 / cur.width, 1 / cur.height); uu.uMix.value = 0.62; this._pass(this.mUp, this.up[i]); cur = this.up[i]; }
    const u = this.mComp.uniforms;
    u.tColor.value = color; u.tBloom.value = cur.texture; u.tBlur.value = this.down[Math.min(1, this.down.length - 1)].texture; u.tDepth.value = depth; u.tAO.value = this.q.ao ? this.rtAO2.texture : null;
    u.uRes.value.set(this.w, this.h); u.uTime.value = this.time % 1000; u.uPxScale.value = Math.max(0.75, this.h / 1000);
    u.uViewInv.value.copy(camera.matrixWorld); u.uView.value.copy(camera.matrixWorldInverse); u.uProj.value.copy(camera.projectionMatrix); u.uProjInv.value.copy(camera.projectionMatrixInverse); u.uCam.value.setFromMatrixPosition(camera.matrixWorld);
    u.uBloom.value = g.bloom; u.uAO.value = g.ao; u.uEdge.value = g.edge; u.uEdgeFar.value = g.edgeFar; u.uHatch.value = g.hatch; u.uExposure.value = g.exposure; u.uSat.value = g.sat; u.uContrast.value = g.contrast; u.uVig.value = g.vig; u.uGrain.value = g.grain;
    u.uCA.value = 0.0035 + fx.ca * 0.05; u.uHurt.value = fx.hurt; u.uTrip.value = fx.trip; u.uFade.value = fx.fade; u.uFlash.value = fx.flash; u.uSpeed.value = fx.speed; u.uGray.value = fx.gray;
    u.uHaze.value = g.haze === undefined ? 0.3 : g.haze; u.uDof.value.set(this.q.ao ? fx.dof || 0 : 0, fx.foc || 3, 11 * Math.max(0.75, this.h / 1000)); u.uTint.value.setRGB(...g.tint); u.uShadowTint.value.setRGB(...g.shadow); u.uInk.value.setRGB(...g.ink); u.uFadeCol.value.copy(this.fadeCol); u.uFlashCol.value.copy(this.flashCol);
    const f = g.floor; u.uFloorH.value = (f && f.h) || 3.4; u.uFloor.value.set(f ? f.y || 0 : 0, f ? f.k : 0, f ? f.rough : 0, f ? 1 : 0);
    this._pass(this.mComp, this.rtLdr);
    const xu = this.mFxaa.uniforms; xu.tSrc.value = this.rtLdr.texture; xu.uPx.value.set(1 / this.w, 1 / this.h); this._pass(this.mFxaa, null);
  }
  // Passt die Auflösung an, wenn der Rechner nicht hinterherkommt.
  adapt(ms) {
    this.frameMs = damp(this.frameMs, clamp(ms, 1, 200), 2.5, Math.min(ms, 100) / 1000); if (!this.dynEnabled) return;
    this.dynTimer += ms; if (this.dynTimer < 1500) return; this.dynTimer = 0;
    const old = this.dyn;
    if (this.frameMs > 22) this.dyn = Math.max(0.5, this.dyn - (this.frameMs > 34 ? 0.15 : 0.07));
    else if (this.frameMs < 17.2 && this.dyn < 1) { this.good = (this.good || 0) + 1; if (this.good > 4) { this.dyn = Math.min(1, this.dyn + 0.05); this.good = 0; } } else this.good = 0;
    if (old !== this.dyn) this.resize();
  }
}
export { THREE };
