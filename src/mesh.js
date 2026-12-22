(function (HZ) {
'use strict';

// Echte 3D-Körper für den Tisch: Flasche, Bierkrug, Würfel, Becher, Kartoffel, Lampe, Pokal.
// Alle Formen entstehen aus Formeln, es wird kein Modell geladen. Maß: Tischkoordinaten u (rechts), v (weg), h (hoch).

const G = HZ.Gfx;
const PI = Math.PI;

const VS = `attribute vec3 a_p;attribute vec3 a_n;attribute vec2 a_t;uniform mat4 u_m;uniform vec4 u_cam,u_view;
varying vec3 v_l,v_n,v_w,v_ln;varying vec2 v_t;
void main(){vec3 w=(u_m*vec4(a_p,1.)).xyz;v_w=w;v_l=a_p;v_ln=a_n;v_t=a_t;v_n=(u_m*vec4(a_n,0.)).xyz;
 float k=(u_cam.z-w.z)/u_cam.z;float X=u_cam.x+u_view.z*k,Y=u_cam.y+u_view.w*k;
 gl_Position=vec4((w.x-X+X*k)/(u_view.x*.5)-k,-((w.y-Y+Y*k)/(u_view.y*.5)-k),1.0513*k-.41,k);}`;

// Stoffe: 0 Lack und Keramik, 1 Würfel, 2 Glas, 3 Bier, 4 Schaum, 5 Kartoffel, 6 Bild (Etikett, Deckel), 7 Leder, 8 Metall, 9 Lampenschirm, 10 Holz, 11 Leuchten
const FS = `precision highp float;varying vec3 v_l,v_n,v_w,v_ln;varying vec2 v_t;
uniform float u_k,u_a,u_t,u_unit,u_flick,u_side;uniform vec3 u_col,u_col2,u_lamp,u_eye,u_neon,u_warm,u_up,u_felt;uniform vec4 u_par;uniform vec3 u_pl;uniform sampler2D u_skin;
float hash(vec3 p){p=fract(p*vec3(123.34,456.21,345.67));p+=dot(p,p.yzx+45.32);return fract(p.x*p.y*p.z*13.7);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 env(vec3 d){float up=dot(d,u_up);vec3 c=mix(vec3(.055,.036,.03),vec3(.13,.09,.075),smoothstep(-.1,.9,up));
 c=mix(c,u_felt*.42*u_warm,smoothstep(.05,-.4,up));
 float q=max(dot(d,normalize(u_lamp-v_w)),0.);c+=u_warm*(pow(q,24.)*.5+smoothstep(.975,.99,q)*3.4);
 float back=smoothstep(-.2,.7,-d.y+.2);float band=exp(-pow((up-.30)*7.,2.));c+=u_neon*u_flick*band*back*.55;
 float sp=smoothstep(.86,.95,vn(d*7.+3.))*smoothstep(.0,.3,up)*(1.-smoothstep(.5,.8,up));c+=vec3(1.,.66,.32)*sp*.5;
 return c;}
float pip(vec2 p,float n,float r){float d=9.;
 if(mod(n,2.)>.5)d=length(p);
 if(n>1.5)d=min(d,min(length(p-vec2(-.5,.5)),length(p-vec2(.5,-.5))));
 if(n>3.5)d=min(d,min(length(p-vec2(.5,.5)),length(p-vec2(-.5,-.5))));
 if(n>5.5)d=min(d,min(length(p-vec2(-.5,0.)),length(p-vec2(.5,0.))));
 return d-r;}
void main(){
 vec3 n=normalize(v_n)*u_side,e=normalize(u_eye-v_w),l=normalize(u_lamp-v_w);
 float far=distance(u_lamp,v_w)/u_unit,fall=1./(1.+pow(far*.00105,4.));
 float ht=((u_pl.x-v_w.y)*u_pl.y+v_w.z*u_pl.z)/u_unit;float ao=mix(.5,1.,smoothstep(-1.,16.,ht));
 float gv=dot(n,e),ed=clamp(gv/(fwidth(gv)+.0002)*.85,0.,1.);
 vec3 c=u_col;float gloss=u_par.x,metal=u_par.y,a=u_a*ed;vec3 add=vec3(0.);float soft=0.;
 if(u_k<.5){float g=fbm(v_l*u_par.z);c=mix(u_col,u_col2,smoothstep(.35,.7,g)*u_par.w);}
 else if(u_k<1.5){
  vec3 q=v_l,m=abs(v_ln);vec2 p;float f;
  if(m.x>m.y&&m.x>m.z){p=q.yz;f=v_ln.x>0.?3.:4.;}else if(m.y>m.z){p=q.xz;f=v_ln.y>0.?1.:6.;}else{p=q.xy;f=v_ln.z>0.?2.:5.;}
  float d=pip(p*1.08,f,f<1.5?.23:.165);float w=fwidth(d)+.001;float k=smoothstep(w,-w,d);
  c=mix(c*(.93+.09*vn(q*3.)),u_col2,k);gloss*=1.-.35*k;soft=.35;
  float rim=smoothstep(.05,0.,abs(d))*(1.-k);c*=1.-.18*rim;}
 else if(u_k<2.5){
  float nv=max(dot(n,e),0.);vec3 fw=fwidth(n);float fl=1./(1.+9.*dot(fw,fw));float fr=pow(1.-nv,3.)*fl;vec3 r=reflect(-e,n);vec3 en=env(r);float sp=pow(max(dot(n,normalize(l+e)),0.),220.);
  float thick=pow(1.-nv,1.4);vec3 body=u_col*(.10+.9*thick)*(.35+.9*fall*u_warm);
  // Licht, das durch das Glas fällt, hellt die lampenferne Seite auf
  float tr=pow(max(dot(-n,l),0.),1.5);body+=u_col2*tr*fall*.55*u_warm;
  body+=u_warm*(1.-fl)*.30*(.4+.6*fall);sp*=fl;
  float al=clamp(u_a*(.35+.75*thick)+fr*.4,0.,.96);if(u_side<0.){gl_FragColor=vec4(body*.8*al,al*.8)*ed;return;}
  gl_FragColor=vec4(body*al+min(en,vec3(1.5))*(.10+.75*fr)+u_warm*sp*2.2,al)*ed;return;}
 else if(u_k<3.5){
  float up=clamp(v_l.y/u_par.x,0.,1.);float edge=pow(1.-max(dot(n,e),0.),2.);float bub=smoothstep(.80,.9,vn(vec3(v_l.xz*34.,v_l.y*26.-u_t*1.3)));
  c=mix(vec3(.62,.24,.03),vec3(1.,.66,.14),up*.75+.25);c*=.42+.85*fall;c+=vec3(1.,.72,.22)*pow(max(dot(-n,l),0.),2.)*.35;c=mix(c,vec3(.42,.15,.02),edge*.65);c+=vec3(1.,.85,.5)*bub*.35;c*=u_warm;
  gl_FragColor=vec4(c*mix(.75,1.,ao),1.)*ed;return;}
 else if(u_k<4.5){float g=vn(v_l*46.)*.6+vn(v_l*95.)*.4;c=mix(vec3(.93,.86,.70),vec3(1.1,1.07,1.),g);n=normalize(n+vec3(vn(v_l*60.)-.5,vn(v_l*60.+9.)-.5,0.)*.35);gloss=.05;soft=.5;
  float fy=v_l.y+.035*vn(v_l*17.);c=mix(vec3(1.,.76,.42),c,smoothstep(-.10,.07,fy));add=vec3(.20,.13,.055)*fall*u_warm*smoothstep(.16,-.05,v_l.y);a*=smoothstep(-.118,-.045,fy);}
 else if(u_k<5.5){
  float g=fbm(v_l*2.6),s=fbm(v_l*9.+4.);c=mix(vec3(.46,.29,.14),vec3(.74,.54,.29),g*1.1);c*=.72+.5*s;float eye=smoothstep(.66,.74,vn(v_l*3.1+11.));c*=1.-.55*eye;float spk=smoothstep(.75,.82,vn(v_l*22.));c*=1.-.25*spk;
  n=normalize(n+(vec3(vn(v_l*12.),vn(v_l*12.+5.),vn(v_l*12.+9.))-.5)*.42);gloss=.10;
  float ht2=u_par.w;float cr=smoothstep(.50,.42,abs(fbm(v_l*3.4+u_t*.05)-.5)*8.);add=vec3(1.,.33,.05)*cr*ht2*(1.1+.5*sin(u_t*9.))+vec3(1.,.12,.02)*ht2*pow(1.-max(dot(n,e),0.),1.6)*.9;}
 else if(u_k<6.5){vec4 t=texture2D(u_skin,v_t);c=t.rgb;if(t.a<.02)discard;a*=t.a;gloss*=u_par.z>0.?1.:1.;soft=.2;}
 else if(u_k<7.5){float g=fbm(v_l*vec3(9.,9.,9.)),s=vn(v_l*42.);c=mix(u_col*.62,u_col*1.25,g)*(.82+.3*s);float y=v_l.y;
  for(int i=0;i<2;i++){float yy=i==0?u_par.z:u_par.w;float b=smoothstep(.022,.014,abs(y-yy));float an=atan(v_l.z,v_l.x);float st=step(.42,fract(an*9.5));float line=smoothstep(.008,.004,abs(y-yy));c=mix(c,c*.6,b*.6);c=mix(c,vec3(.93,.80,.52),line*st);}
  n=normalize(n+(vec3(s,vn(v_l*42.+7.),g)-.5)*.22);}
 else if(u_k<8.5){vec3 r=reflect(-e,n);float br=vn(vec3(v_l.y*90.,atan(v_l.z,v_l.x)*3.,1.));vec3 en=env(normalize(r+(br-.5)*.05));float fr=pow(1.-max(dot(n,e),0.),4.);
  vec3 eg=mix(vec3(dot(en,vec3(.35,.5,.15)))*1.2,en,.38);float sb=smoothstep(.80,.93,sin(atan(r.x,-r.z)*2.+.9))*smoothstep(-.35,.15,r.y);vec3 m=u_col*(eg*2.2+(.17+sb*.55)*u_warm+max(dot(n,l),0.)*fall*.5*u_warm);m+=u_warm*pow(max(dot(n,normalize(l+e)),0.),70.)*1.2*u_col+en*fr*.6;gl_FragColor=vec4(m*ao*a,a);return;}
 else if(u_k<9.5){float y=v_l.y;vec3 r=reflect(-e,n);float fr=.05+.6*pow(1.-max(dot(n,e),0.),3.);vec3 en=env(r);
  if(u_side<0.){gl_FragColor=vec4(vec3(1.,.86,.60)*1.5*u_warm,1.);return;}
  c=y>u_par.z?vec3(.80,.56,.22):u_col;float rim=smoothstep(.035,.02,y);c=mix(c,vec3(.95,.9,.8),rim);
  // Der Schirm hängt über der Lampe und bekommt nur Licht vom Raum und vom Tisch zurück
  vec3 k=c*(vec3(.17,.16,.18)+u_warm*.20*(1.-smoothstep(0.,.8,y))+u_neon*u_flick*.10*max(0.,-n.y))+en*fr*.8;k+=vec3(1.,.8,.5)*rim*.55*u_warm;gl_FragColor=vec4(k,1.)*ed;return;}
 else if(u_k<10.5){float g=fbm(vec3(v_l.x*2.,v_l.y*14.+fbm(v_l*3.)*2.,v_l.z*2.));c=mix(u_col*.55,u_col*1.35,g);}
 else{gl_FragColor=vec4(u_col*u_a*(.7+.5*pow(max(dot(n,e),0.),2.)),u_par.x);return;}
 float dif=dot(n,l);dif=mix(max(dif,0.),max(dif*.5+.5,0.)*.8,soft);
 vec3 h=normalize(l+e);float sp=pow(max(dot(n,h),0.),mix(18.,160.,gloss))*gloss*fall;float fr=(.04+.5*pow(1.-max(dot(n,e),0.),5.))*gloss;
 float bounce=max(-dot(n,u_up),0.);
 vec3 o=c*(vec3(.20,.18,.215)+u_warm*dif*fall*1.02+u_felt*u_warm*bounce*.35)*ao+u_warm*sp*1.3+env(reflect(-e,n))*fr+add;
 gl_FragColor=vec4(o*a,a);}`;

// ---------- Formen ----------
const meshes = {};
// Punkte, Normalen, Bildmaß und Dreiecke sammeln
class Shape {
  constructor() { this.v = []; this.i = []; this.n = 0; }
  add(p, n, t) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], t ? t[0] : 0, t ? t[1] : 0); return this.n++; }
  quad(a, b, c, d) { this.i.push(a, b, c, c, b, d); }
  grid(rows, cols, at) {
    const o = this.n;
    for (let r = 0; r <= rows; r++) for (let k = 0; k <= cols; k++) { const q = at(r / rows, k / cols, r, k); this.add(q[0], q[1], q[2]); }
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) { const a = o + r * (cols + 1) + k; this.quad(a, a + 1, a + cols + 1, a + cols + 2); }
  }
}
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
// Drehkörper: prof = [[Radius, Höhe], ...]. Doppelte Punkte ergeben eine scharfe Kante. fr(a, y) verformt den Radius.
function lathe(prof, seg, fr, uv) {
  const s = new Shape(), n = prof.length;
  const tan = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l]; };
  const nr = prof.map((p, k) => {
    let a = k > 0 ? prof[k - 1] : null, b = k < n - 1 ? prof[k + 1] : null;
    const same = (x, y) => x && Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) < 1e-6;
    if (same(a, p)) a = null;
    if (same(b, p)) b = null;
    const u = a ? tan(a, p) : null, w = b ? tan(p, b) : null, q = u && w ? [u[0] + w[0], u[1] + w[1]] : u || w || [1, 0], l = Math.hypot(q[0], q[1]) || 1;
    return [q[0] / l, q[1] / l];
  });
  s.grid(n - 1, seg, (r, c, i) => {
    const a = c * 2 * PI, ca = Math.cos(a), sa = Math.sin(a), [R, y] = prof[i], m = fr ? fr(a, y, R) : 1;
    return [[ca * R * m, y, sa * R * m], [nr[i][0] * ca, nr[i][1], nr[i][0] * sa], uv ? uv(c, y, i / (n - 1)) : [c, y]];
  });
  return s;
}
function tube(pts, r, seg, s) {
  s = s || new Shape();
  const n = pts.length, T = pts.map((p, k) => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)]; return norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); });
  let N = Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const fr = T.map(t => { const b = norm(cross(t, N)); N = cross(b, t); return [N, b]; });
  s.grid(n - 1, seg, (a, c, i) => { const w = -c * 2 * PI, [u, v] = fr[i], q = [0, 1, 2].map(k => u[k] * Math.cos(w) + v[k] * Math.sin(w)), R = typeof r === 'function' ? r(a) : r; return [[0, 1, 2].map(k => pts[i][k] + q[k] * R), q, [a, c]]; });
  return s;
}
// Würfel mit runden Ecken, Kantenlänge 2
function roundbox(r, n) {
  const s = new Shape(), F = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
  const ts = [-1]; for (let k = 1; k <= n; k++) ts.push(-1 + r * k / n); const m = ts.length; for (let k = n; k >= 0; k--) ts.push(1 - r * k / n); void m;
  for (const [f, a, b] of F) s.grid(ts.length - 1, ts.length - 1, (_, __, i, j) => {
    const p = [0, 1, 2].map(k => f[k] + a[k] * ts[i] + b[k] * ts[j]), c = p.map(x => Math.max(-1 + r, Math.min(1 - r, x))), d = norm(p.map((x, k) => x - c[k]));
    return [c.map((x, k) => x + d[k] * r), d, [0, 0]];
  });
  return s;
}
function blob(seg, f) {
  const s = new Shape(), at = (a, b) => { const y = -Math.cos(a), r = Math.sin(a), d = [Math.cos(b) * r, y, Math.sin(b) * r], m = f(d); return d.map((x, k) => x * m[k]); };
  s.grid(seg, seg * 2, (r, c) => { const a = 0.0001 + r * (PI - 0.0002), b = c * 2 * PI, h = 0.02, p = at(a, b), u = at(a + h, b), v = at(a, b + h), x = u.map((q, k) => q - p[k]), y = v.map((q, k) => q - p[k]); let n = norm([x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]); if (n[0] * p[0] + n[1] * p[1] + n[2] * p[2] < 0) n = n.map(q => -q); return [p, n, [c, r]]; });
  return s;
}
// Kopie einer Form gedreht, skaliert und verschoben anhängen
function merge(s, o, m, k, at) { const b = s.n; for (let q = 0; q < o.n; q++) { const j = q * 8, p = R.at(m, [o.v[j], o.v[j + 1], o.v[j + 2]]), n = R.at(m, [o.v[j + 3], o.v[j + 4], o.v[j + 5]]); s.add([p[0] * k + at[0], p[1] * k + at[1], p[2] * k + at[2]], n, [o.v[j + 6], o.v[j + 7]]); } for (const i of o.i) s.i.push(b + i); }
const arc = (n, f) => Array.from({ length: n + 1 }, (_, k) => f(k / n));
// Fläche in Richtung der Normalen ausrichten, damit Vorder- und Rückseite stimmen
function orient(s) {
  const V = s.v, I = s.i;
  for (let k = 0; k < I.length; k += 3) {
    const [a, b, c] = [I[k] * 8, I[k + 1] * 8, I[k + 2] * 8], u = [0, 1, 2].map(j => V[b + j] - V[a + j]), w = [0, 1, 2].map(j => V[c + j] - V[a + j]);
    const x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], n = [0, 1, 2].map(j => V[a + 3 + j] + V[b + 3 + j] + V[c + 3 + j]);
    if (x[0] * n[0] + x[1] * n[1] + x[2] * n[2] < 0) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; }
  }
  return s;
}

const MAKE = {
  // Höhe 1, steht auf dem Boden
  bottle: () => lathe([[0.001, 0.012], [0.095, 0.012], [0.118, 0.0], [0.132, 0.016], [0.136, 0.05], [0.136, 0.30], [0.136, 0.55], [0.133, 0.61], [0.121, 0.67], [0.099, 0.74], [0.077, 0.80], [0.063, 0.86], [0.057, 0.91], [0.055, 0.952], [0.055, 0.952], [0.066, 0.955], [0.069, 0.970], [0.066, 0.984], [0.060, 0.990], [0.060, 0.996], [0.050, 1.0], [0.040, 0.996], [0.038, 0.95]], 40),
  label: () => lathe([[0.1375, 0.15], [0.1375, 0.31], [0.1375, 0.47]], 40, null, (c, y) => [0.002 + c * 0.996, 0.004 + (1 - (y - 0.15) / 0.32) * 0.24]),
  neck: () => lathe([[0.0655, 0.857], [0.0585, 0.915]], 32, null, (c, y) => [0.002 + c * 0.996, 0.254 + (1 - (y - 0.857) / 0.058) * 0.05]),
  mug: () => lathe([[0.001, 0.02], [0.32, 0.02], [0.36, 0.0], [0.385, 0.03], [0.375, 0.10], [0.365, 0.5], [0.375, 0.9], [0.39, 0.97], [0.385, 1.0], [0.355, 1.0], [0.345, 0.96]], 40, (a, y) => (y > 0.08 && y < 0.8 ? 1 + 0.022 * Math.cos(a * 10) * Math.min(1, (y - 0.08) * 9) * Math.min(1, (0.8 - y) * 9) : 1)),
  handle: () => tube(arc(16, t => { const a = -PI / 2 + t * PI, x = 0.36 + Math.cos(a) * 0.27, y = 0.50 + Math.sin(a) * 0.29; return [x, y, 0]; }), (t) => 0.052 + 0.02 * Math.abs(t - 0.5), 12),
  beer: () => lathe([[0.001, 0.06], [0.33, 0.06], [0.345, 0.10], [0.337, 0.5], [0.337, 0.999], [0.337, 1.0], [0.001, 1.0]], 32),
  foam: () => lathe([[0.347, -0.13], [0.347, 0.0], [0.372, 0.05], [0.385, 0.10], [0.36, 0.17], [0.27, 0.215], [0.13, 0.225], [0.001, 0.22]], 36, (a, y) => (y > 0.02 ? 1 + 0.035 * Math.sin(a * 3 + 1) + 0.025 * Math.sin(a * 5) : 1)),
  die: () => roundbox(0.30, 5),
  block: () => roundbox(0.09, 3),
  cup: () => lathe([[0.40, 0.0], [0.46, 0.0], [0.475, 0.02], [0.47, 0.06], [0.44, 0.10], [0.40, 0.90], [0.395, 0.96], [0.375, 0.99], [0.34, 1.0], [0.30, 0.985], [0.001, 0.985]], 44),
  cupin: () => lathe([[0.001, 0.93], [0.36, 0.93], [0.36, 0.93], [0.415, 0.02], [0.40, 0.0]], 36),
  potato: () => { const w = [0.7, 1.9, 0.4, 2.7]; return blob(26, (d) => { const b = 1 + 0.10 * Math.sin(d[0] * 2.6 + w[0]) + 0.09 * Math.sin(d[1] * 3.1 + w[1]) + 0.08 * Math.sin(d[2] * 3.7 + w[2]) + 0.05 * Math.sin((d[0] + d[2]) * 6 + w[3]); return [1.32 * b, 0.86 * b, 0.95 * b]; }); },
  shade: () => lathe([[1.0, 0.0], [1.012, 0.012], [1.0, 0.03], [0.93, 0.07], [0.72, 0.18], [0.50, 0.30], [0.33, 0.41], [0.235, 0.52], [0.205, 0.60], [0.205, 0.60], [0.225, 0.61], [0.225, 0.66], [0.20, 0.68], [0.13, 0.70], [0.12, 0.80], [0.06, 0.84], [0.028, 0.86]], 48),
  cord: () => tube([[0, 0, 0], [0, 0.5, 0], [0, 1, 0]], 1, 8),
  disc: () => { const s = lathe([[0.001, 0.0], [0.97, 0.0], [1.0, 0.004], [1.0, 0.036], [0.985, 0.04], [0.985, 0.04], [0.001, 0.04]], 40, null, (c, y) => [0, 0]); for (let k = 0; k < s.n; k++) { const o = k * 8, x = s.v[o], z = s.v[o + 2]; s.v[o + 6] = 0.125 + x * 0.1235; s.v[o + 7] = 0.75 - z * 0.1235 * 2; } return s; },
  // Pokal: Fuß, Schaft, Kelch und zwei Henkel
  trophy: () => { const s = lathe([[0.001, 0.10], [0.24, 0.10], [0.25, 0.13], [0.20, 0.17], [0.09, 0.22], [0.055, 0.29], [0.075, 0.32], [0.055, 0.35], [0.06, 0.39], [0.15, 0.43], [0.27, 0.52], [0.335, 0.66], [0.355, 0.82], [0.36, 0.94], [0.38, 0.97], [0.375, 1.0], [0.345, 1.0], [0.33, 0.94], [0.30, 0.66], [0.001, 0.50]], 48); for (const g of [-1, 1]) tube(arc(14, t => { const a = -0.55 * PI + t * 1.16 * PI; return [g * (0.33 + Math.cos(a) * 0.20), 0.735 + Math.sin(a) * 0.175, 0]; }), (t) => 0.026 + 0.012 * Math.sin(t * PI), 10, s); return s; },
  plinth: () => lathe([[0.001, 0.0], [0.30, 0.0], [0.30, 0.0], [0.30, 0.10], [0.285, 0.115], [0.001, 0.115]], 4, null, (c, y) => [c, y]),
  // Kronkorken: gewölbt, mit 21 Zacken
  cap: () => lathe([[0.001, 0.36], [0.55, 0.355], [0.78, 0.33], [0.88, 0.27], [0.93, 0.16], [1.0, 0.0], [1.0, 0.0], [0.94, 0.02], [0.86, 0.2], [0.001, 0.26]], 84, (a, y, r) => (r > 0.85 && y < 0.22 ? 1 + 0.055 * Math.cos(a * 21) * (0.24 - y) / 0.24 : 1)),
  ball: () => blob(14, () => [1, 1, 1]),
  // Kochtopf, Deckel und Kochlöffel
  topf: () => lathe([[0.001, 0.0], [0.42, 0.0], [0.47, 0.03], [0.485, 0.08], [0.485, 0.60], [0.515, 0.625], [0.515, 0.66], [0.465, 0.665], [0.455, 0.12], [0.001, 0.10]], 44),
  topfd: () => lathe([[0.525, 0.0], [0.535, 0.02], [0.52, 0.04], [0.33, 0.13], [0.09, 0.175], [0.06, 0.20], [0.105, 0.26], [0.085, 0.315], [0.001, 0.33]], 44),
  loeffel: () => lathe([[0.001, 0.0], [0.09, 0.02], [0.15, 0.11], [0.165, 0.22], [0.13, 0.36], [0.065, 0.48], [0.044, 0.62], [0.046, 1.6], [0.036, 1.66], [0.001, 1.67]], 22),
  // Teekessel: Bauch mit Tülle, Deckel, Bügel
  kessel: () => { const s = lathe([[0.001, 0.02], [0.36, 0.02], [0.43, 0.05], [0.485, 0.15], [0.49, 0.28], [0.45, 0.42], [0.36, 0.53], [0.27, 0.585], [0.27, 0.61], [0.24, 0.62], [0.001, 0.62]], 44); tube(arc(14, t => [0.40 + 0.40 * t, 0.20 + 0.46 * (t * t * 0.55 + t * 0.45), 0]), (t) => 0.115 - 0.055 * t, 16, s); return s; },
  kdeckel: () => lathe([[0.265, 0.0], [0.27, 0.02], [0.22, 0.07], [0.11, 0.105], [0.035, 0.115], [0.03, 0.14], [0.07, 0.17], [0.07, 0.205], [0.035, 0.235], [0.001, 0.24]], 36),
  kgriff: () => tube(arc(24, t => { const a = Math.PI * (1.06 - 1.12 * t); return [Math.cos(a) * 0.37, 0.50 + Math.sin(a) * 0.60, 0]; }), (t) => (t > 0.3 && t < 0.7 ? 0.052 : 0.026), 12),
  // Teelicht: dickes Glas, Wachs darin
  glas: () => lathe([[0.001, 0.07], [0.33, 0.07], [0.33, 0.07], [0.35, 0.0], [0.385, 0.02], [0.40, 0.08], [0.43, 0.6], [0.45, 0.96], [0.44, 1.0], [0.415, 0.985], [0.405, 0.94]], 32),
  wachs: () => lathe([[0.001, 0.0], [0.375, 0.0], [0.375, 0.0], [0.392, 0.93], [0.392, 1.0], [0.36, 0.95], [0.20, 0.90], [0.001, 0.89]], 28),
  schale: () => lathe([[0.001, 0.04], [0.30, 0.04], [0.31, 0.0], [0.37, 0.0], [0.40, 0.05], [0.63, 0.17], [0.86, 0.36], [0.98, 0.52], [1.0, 0.58], [0.975, 0.60], [0.93, 0.57], [0.80, 0.38], [0.56, 0.21], [0.30, 0.12], [0.001, 0.10]], 40),
  // Erdnüsse als ein Haufen, damit es ein einziger Zeichenbefehl bleibt
  nuesse: () => {
    const s = new Shape(), rnd = HZ.seeded(5), one = blob(6, (d) => { const w = 1 - 0.30 * Math.exp(-d[0] * d[0] * 11); return [1.62, w * 0.78, w * 0.78]; });
    for (let k = 0; k < 30; k++) { const a = k * 2.4, q = Math.sqrt((k + 0.4) / 30) * 0.70, top = 0.30 + (1 - q * q) * 0.24; merge(s, one, R.mul(R.y(rnd() * 6.3), R.z((rnd() - 0.5) * 0.9)), 0.118 + rnd() * 0.022, [Math.cos(a) * q, top + (rnd() - 0.5) * 0.07 + (k < 5 ? 0.06 : 0), Math.sin(a) * q]); }
    return s;
  },
  // Einzelne Nüsse daneben
  nuss: () => blob(8, (d) => { const w = 1 - 0.30 * Math.exp(-d[0] * d[0] * 11); return [1.62, w * 0.78, w * 0.78]; }),
  stangen: () => { const s = new Shape(), rnd = HZ.seeded(9); for (let k = 0; k < 13; k++) { const a = k * 2.4 + rnd(), q = 0.10 + 0.20 * Math.sqrt(k / 13), b = a + (rnd() - 0.5) * 1.6, o = 0.26 + rnd() * 0.16, H = 1.5 + rnd() * 0.42, p0 = [Math.cos(a + PI) * q * 0.7, 0.10, Math.sin(a + PI) * q * 0.7], p1 = [Math.cos(b) * o * 1.35, H, Math.sin(b) * o * 1.35]; tube([p0, [0, 1, 2].map(j => (p0[j] + p1[j]) / 2), p1, [0, 1, 2].map(j => p1[j] + (p1[j] - p0[j]) * 0.012)], (t) => (t > 0.98 ? 0.012 : 0.050), 7, s); } return s; },
  // Streichholzschachtel und Zettel: Flächen mit Bild
  kiste: () => { const s = new Shape(), w = 1, h = 0.30, d = 0.62, U = [0.2676, 0.4570, 0.334, 0.562], S = [0.2676, 0.4570, 0.590, 0.645], f = (a, b, c, e, n, t) => { const o = [a, b, c, e].map((p, k) => s.add(p, n, [t[k % 2 ? 1 : 0], t[k > 1 ? 3 : 2]])); s.quad(o[0], o[1], o[2], o[3]); };
    f([-w, h, d], [w, h, d], [-w, h, -d], [w, h, -d], [0, 1, 0], U); f([-w, h, -d], [w, h, -d], [-w, -h, -d], [w, -h, -d], [0, 0, -1], S); f([w, h, d], [-w, h, d], [w, -h, d], [-w, -h, d], [0, 0, 1], S); f([w, h, -d], [w, h, d], [w, -h, -d], [w, -h, d], [1, 0, 0], S); f([-w, h, d], [-w, h, -d], [-w, -h, d], [-w, -h, -d], [-1, 0, 0], S); return s; },
  zettel: () => { const s = new Shape(); s.grid(10, 2, (r, c) => { const y = 0.02 + 0.16 * Math.pow(Math.max(0, r - 0.62) / 0.38, 2) + 0.05 * Math.pow(Math.max(0, 0.25 - r) / 0.25, 2), g = r > 0.62 ? 0.36 * (r - 0.62) / 0.38 : r < 0.25 ? -0.2 * (0.25 - r) / 0.25 : 0; return [[(c - 0.5) * 1.44, y, (0.5 - r) * 2], norm([0, 1, g]), [0.4805 + c * 0.1953, 0.334 + r * 0.566]]; }); return s; },
  stift: () => lathe([[0.001, 0.0], [0.055, 0.0], [0.055, 0.0], [0.055, 1.62]], 6),
  spitze: () => lathe([[0.055, 1.62], [0.016, 1.80]], 6),
  mine: () => lathe([[0.017, 1.797], [0.001, 1.85]], 6),
  // Hocker: drei Beine mit Ring, rundes Polster
  beine: () => { const s = new Shape(); for (let k = 0; k < 3; k++) { const a = k / 3 * 2 * PI + 0.5; tube([[Math.cos(a) * 0.60, 0, Math.sin(a) * 0.60], [Math.cos(a) * 0.50, 0.45, Math.sin(a) * 0.50], [Math.cos(a) * 0.40, 0.90, Math.sin(a) * 0.40]], 0.062, 8, s); } tube(arc(24, t => [Math.cos(t * 2 * PI) * 0.52, 0.34, Math.sin(t * 2 * PI) * 0.52]), 0.034, 6, s); return s; },
  polster: () => lathe([[0.001, 0.86], [0.50, 0.86], [0.57, 0.89], [0.60, 0.96], [0.585, 1.02], [0.50, 1.07], [0.30, 1.10], [0.001, 1.11]], 32),
};

let gl, prog, skin = null, bound = null;
G.solidInit = function (ctx, make) {
  gl = ctx;
  prog = make(VS, FS);
  for (const k in meshes) delete meshes[k];
  skin = null;
};
function mesh(name) {
  let m = meshes[name];
  if (m) return m;
  const s = orient(MAKE[name]());
  m = meshes[name] = { n: s.i.length, v: gl.createBuffer(), i: gl.createBuffer() };
  gl.bindBuffer(gl.ARRAY_BUFFER, m.v);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.v), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(s.i), gl.STATIC_DRAW);
  return m;
}
// Ein Bild für alles Gedruckte: oben das Flaschenetikett, unten links der Bierdeckel
function paintSkin() {
  const c = document.createElement('canvas'), Art = HZ.Art;
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 512);
  // Etikett 1024 x 128: zweimal dasselbe Motiv rund um den Bauch
  g.fillStyle = '#f7ebcd'; g.fillRect(0, 0, 1024, 126);
  g.fillStyle = '#b3202b'; g.fillRect(0, 8, 1024, 15); g.fillRect(0, 103, 1024, 15);
  g.fillStyle = '#d9a338'; for (const y of [5, 23, 100, 118]) g.fillRect(0, y, 1024, 3);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const x of [256, 768]) {
    g.fillStyle = '#191d2e'; g.font = '700 62px "Grenze Gotisch"'; g.fillText('Hinterzimmer', x, 61);
    g.font = '700 15px "Barlow SC"'; g.fillStyle = '#7c4a12'; g.fillText('HELL · GUT GEKÜHLT · 0,5 L', x, 92);
    for (const q of [-206, 206]) { g.save(); g.translate(x + q, 62); g.scale(0.30, 0.30); g.fillStyle = q < 0 ? '#191d2e' : '#b3202b'; g.fill(new Path2D(Art.SUIT[q < 0 ? 'S' : 'H'])); g.restore(); }
  }
  // Halsbanderole
  g.fillStyle = '#b3202b'; g.fillRect(0, 129, 1024, 30); g.fillStyle = '#d9a338'; g.fillRect(0, 129, 1024, 4); g.fillRect(0, 155, 1024, 4);
  // Bierdeckel 256 x 256
  g.save();
  g.translate(128, 384);
  g.beginPath(); g.arc(0, 0, 127, 0, 7); g.fillStyle = '#efe0bd'; g.fill();
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${k % 2 ? '120,80,30' : '255,250,235'},${0.05 + (k % 7) * 0.012})`; g.fillRect(((k * 73) % 251) - 125, ((k * 149) % 247) - 123, 3, 2); }
  g.lineWidth = 9; g.strokeStyle = '#b3202b'; g.beginPath(); g.arc(0, 0, 116, 0, 7); g.stroke();
  g.lineWidth = 2; g.strokeStyle = '#d9a338'; g.beginPath(); g.arc(0, 0, 105, 0, 7); g.stroke();
  g.fillStyle = '#191d2e'; g.font = '700 27px "Grenze Gotisch"';
  const txt = [...'HINTERZIMMER · PROST · '.toLowerCase()].map(x => x);
  txt.forEach((ch, k) => { g.save(); g.rotate(k / txt.length * 2 * PI); g.translate(0, -88); g.fillText(ch, 0, 0); g.restore(); });
  g.globalAlpha = 0.9; g.save(); g.scale(0.92, 0.92); g.fillStyle = '#b3202b'; g.fill(new Path2D(Art.SUIT.H)); g.restore();
  g.restore();
  // Streichholzschachtel: Deckel 194 x 117, darunter die Reibfläche
  g.fillStyle = '#c3281f'; g.fillRect(270, 168, 204, 126); g.strokeStyle = '#f4d48a'; g.lineWidth = 3; g.strokeRect(281, 178, 182, 104);
  g.fillStyle = '#f7ebcd'; g.font = '700 31px "Grenze Gotisch"'; g.fillText('Zündhölzer', 372, 204); g.font = '700 13px "Barlow SC"'; g.fillText('40 STÜCK, HINTERZIMMER', 372, 269);
  g.fillStyle = '#ffc23a'; g.beginPath(); g.moveTo(372, 217); g.bezierCurveTo(392, 236, 390, 256, 372, 257); g.bezierCurveTo(354, 256, 356, 240, 366, 232); g.bezierCurveTo(368, 240, 373, 236, 372, 217); g.fill();
  g.fillStyle = '#3d2417'; g.fillRect(270, 296, 204, 40); for (let k = 0; k < 420; k++) { g.fillStyle = k % 2 ? 'rgba(255,190,140,.16)' : 'rgba(0,0,0,.3)'; g.fillRect(270 + (k * 37) % 202, 297 + (k * 17) % 37, 2, 2); }
  // Zechzettel 200 x 290
  g.fillStyle = '#f3e7c8'; g.fillRect(490, 168, 206, 296); g.fillStyle = 'rgba(120,80,30,.10)'; for (let k = 0; k < 9; k++) g.fillRect(490, 214 + k * 26, 206, 1.5);
  g.save(); g.fillStyle = '#23305e'; g.font = '700 33px "Grenze Gotisch"'; g.fillText('Zeche', 592, 194); g.textAlign = 'left'; g.font = '600 19px "Barlow SC"';
  [['Radler', 4], ['Brause', 7], ['Brezeln', 3], ['Durst', 12]].forEach(([n, z], k) => { const y = 228 + k * 40; g.fillText(n, 504, y); g.strokeStyle = '#23305e'; g.lineWidth = 2.2; for (let q = 0; q < z; q++) { const x = 578 + Math.floor(q / 5) * 40 + (q % 5) * 6; g.beginPath(); if (q % 5 === 4) { g.moveTo(x - 29, y + 7); g.lineTo(x - 3, y - 8); } else { g.moveTo(x + 1, y - 9); g.lineTo(x - 1, y + 8); } g.stroke(); } });
  g.fillText('macht: morgen', 540, 398); g.strokeStyle = 'rgba(120,70,20,.35)'; g.lineWidth = 5; g.beginPath(); g.arc(650, 440, 34, 2.6, 5.9); g.stroke(); g.restore();
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return t;
}

// ---------- Drehungen in Tischkoordinaten (Spalten sind die Bilder der eigenen Achsen x, y, z) ----------
const R = G.rot = {
  id: () => [1, 0, 0, 0, 1, 0, 0, 0, 1],
  // Matrizen als 3x3, zeilenweise, auf Vektoren (x, y, z) mit y nach oben
  mul: (a, b) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]; return o; },
  x: (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; },
  y: (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; },
  z: (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; },
  quat: (q) => { const [w, x, y, z] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]; },
  at: (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]],
};
const M4 = new Float32Array(16);
// o: { u, v, h, s (Größe), sy (Höhe extra), r (Drehung), mat, col, col2, a, par, both, depth }
G.drawSolid = function (o, frame) {
  if (!skin) skin = paintSkin();
  gl.useProgram(prog.p);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, skin);
  if (bound !== frame) {
    bound = frame;
    const u = prog.u, c = G.cam, L = G.lamp;
    gl.uniform4f(u.u_cam, c.cx, c.cy, c.P, 0);
    gl.uniform4f(u.u_view, G.W, G.H, G.sx, G.sy);
    gl.uniform3f(u.u_lamp, L.x, L.y, L.z);
    gl.uniform3f(u.u_eye, c.cx, c.cy, c.P);
    gl.uniform3f(u.u_up, 0, -c.s, c.c);
    gl.uniform3f(u.u_pl, c.y0, c.s, c.c);
    gl.uniform3fv(u.u_neon, G.neon);
    gl.uniform3f(u.u_warm, 1.0 * G.dim * G.tint[0], 0.94 * G.dim * G.tint[1], 0.82 * G.dim * G.tint[2]);
    gl.uniform3fv(u.u_felt, G.mode === 'table' ? G.feltA || [0.3, 0.05, 0.1] : [0.20, 0.10, 0.06]);
    gl.uniform1f(u.u_t, G.time);
    gl.uniform1f(u.u_unit, G.unit);
    gl.uniform1f(u.u_flick, G.flick);
    gl.uniform1i(u.u_skin, 0);
  }
  const m = mesh(o.mesh), u = prog.u, c = G.cam, r = o.r || R.id(), s = o.s || 1, sy = s * (o.sy || 1);
  // Tischkoordinaten: x -> u, y -> h, z -> v
  const w = G.world(o.u, o.v, o.h || 0);
  for (let k = 0; k < 3; k++) {
    const f = k === 1 ? sy : s, U = r[k] * f, H = r[3 + k] * f, V = r[6 + k] * f;
    M4[k * 4] = U; M4[k * 4 + 1] = -V * c.c - H * c.s; M4[k * 4 + 2] = -V * c.s + H * c.c; M4[k * 4 + 3] = 0;
  }
  M4[12] = w[0]; M4[13] = w[1]; M4[14] = w[2]; M4[15] = 1;
  gl.uniformMatrix4fv(u.u_m, false, M4);
  gl.uniform1f(u.u_k, o.mat || 0);
  gl.uniform1f(u.u_a, o.a === undefined ? 1 : o.a);
  const col = o.col || [1, 1, 1], col2 = o.col2 || col, p = o.par || [0.4, 0, 3, 0];
  gl.uniform3f(u.u_col, col[0], col[1], col[2]);
  gl.uniform3f(u.u_col2, col2[0], col2[1], col2[2]);
  gl.uniform4f(u.u_par, p[0], p[1], p[2], p[3]);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.v);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
  for (const [nm, n, off] of [['a_p', 3, 0], ['a_n', 3, 3], ['a_t', 2, 6]]) { const loc = gl.getAttribLocation(prog.p, nm); if (loc >= 0) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 32, off * 4); } }
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.frontFace(gl.CW);
  const clear = o.mat === 2;
  gl.depthMask(!clear && (o.a === undefined || o.a >= 1));
  if (clear || o.both) { gl.cullFace(gl.FRONT); gl.uniform1f(u.u_side, -1); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); }
  gl.cullFace(gl.BACK);
  gl.uniform1f(u.u_side, 1);
  gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.DEPTH_TEST);
  gl.depthMask(true);
};

// ---------- Fertige Gegenstände ----------
const K = [0, 0, 0];
const Thing = G.Thing = {};
// Weicher Schatten, vom Licht weggezogen
Thing.shade = function (u, v, r, h, a, rot, r2) {
  const L = G.lamp, f = h / Math.max(200, L.h - h) * 0.5, du = (u - L.u) * f, dv = (v - L.v) * f;
  G.decal(u + du, v + dv, 0.2, r, K, a, 10, 1, undefined, rot || 0, r2 || r);
};
Thing.mug = function (u, v, s, o) {
  o = o || {};
  const h = o.h || 0, a = o.a === undefined ? 1 : o.a, lv = o.level === undefined ? 0.8 : o.level, r = o.r || R.y(o.turn || 0), top = 0.06 + lv * 0.72;
  Thing.shade(u, v, s * 0.86, s, 0.62 * a); Thing.shade(u, v, s * 0.52, 0, 0.6 * a);
  if (lv > 0.03) G.decal(u - (G.lamp.u - u) * 0.10, v - (G.lamp.v - v) * 0.10, 0.3, s * 0.62, [1, 0.55, 0.12], 0.20 * a * lv, 3, 0);
  if (lv > 0.03) {
    G.solid({ mesh: 'beer', mat: 3, u, v, h, s, sy: top, r, par: [1, 0, 0, 0] });
    if (lv > 0.12) { const q = R.at(r, [0, top * s, 0]); G.solid({ mesh: 'foam', mat: 4, u: u + q[0], v: v + q[2], h: h + q[1], s, sy: 0.55 + 0.45 * lv, r, col: [1, 0.97, 0.9] }); }
  }
  G.solid({ mesh: 'handle', mat: 2, u, v, h, s, r, col: [0.55, 0.62, 0.62], col2: [0.9, 0.9, 0.85], a: 0.34 });
  G.solid({ mesh: 'mug', mat: 2, u, v, h, s, r, col: [0.50, 0.58, 0.58], col2: [0.9, 0.85, 0.7], a: 0.20 });
};
Thing.coaster = function (u, v, s, turn, n) {
  Thing.shade(u, v, s * 1.12, 2, 0.5);
  G.solid({ mesh: 'disc', mat: 6, u, v, h: 0.2, s, r: R.y(turn || 0), par: [0.06, 0, 0, 0] });
  void n;
};
Thing.bottle = function (u, v, s, r, h) {
  G.solid({ mesh: 'bottle', mat: 2, u, v, h, s, r, col: [0.05, 0.30, 0.12], col2: [0.30, 0.95, 0.35], a: 0.72 });
  G.solid({ mesh: 'label', mat: 6, u, v, h, s, r, par: [0.25, 0, 0, 0] });
  G.solid({ mesh: 'neck', mat: 6, u, v, h, s, r, par: [0.25, 0, 0, 0] });
  // Glanz noch einmal über das Etikett ziehen
  G.solid({ mesh: 'bottle', mat: 2, u, v, h, s: s, r, col: [0.03, 0.14, 0.06], col2: [0.1, 0.3, 0.1], a: 0.06 });
};
Thing.die = function (u, v, h, s, r, col, col2) { G.solid({ mesh: 'die', mat: 1, u, v, h, s, r, col: col || [0.96, 0.92, 0.82], col2: col2 || [0.10, 0.08, 0.10], par: [0.62, 0, 0, 0] }); };
Thing.cup = function (u, v, h, s, r) {
  G.solid({ mesh: 'cupin', mat: 0, u, v, h, s, r, col: [0.16, 0.07, 0.04], col2: [0.16, 0.07, 0.04], par: [0.1, 0, 4, 0] });
  G.solid({ mesh: 'cup', mat: 7, u, v, h, s, r, col: [0.46, 0.20, 0.09], par: [0.32, 0, 0.055, 0.90] });
};
// Kerze im Glas. an: 0 aus bis 1 brennt
Thing.kerze = function (u, v, s, an, seed, a) {
  const t = G.time, f = an * (0.86 + 0.09 * Math.sin(t * 9.1 + seed * 7) + 0.07 * Math.sin(t * 23.7 + seed * 3) * Math.sin(t * 3.3 + seed)), warm = [1, 0.52, 0.16];
  a = a === undefined ? 1 : a;
  Thing.shade(u, v, s * 0.78, s * 0.6, 0.5 * a); Thing.shade(u, v, s * 0.52, 0, 0.55 * a);
  if (f > 0.02) G.decal(u, v, 0.4, s * 2.5, warm, 0.30 * f * a, 3, 0);
  G.solid({ mesh: 'wachs', mat: 0, u, v, h: s * 0.07, s, sy: 0.50, col: [0.98, 0.90 - 0.04 * an, 0.74 - 0.14 * an], col2: [1, 0.86, 0.62], par: [0.25, 0, 4, 0.5], a });
  G.solid({ mesh: 'cord', mat: 0, u, v, h: s * 0.50, s: s * 0.022, sy: 6.5, col: [0.08, 0.06, 0.05], par: [0.1, 0, 1, 0], a });
  G.solid({ mesh: 'glas', mat: 2, u, v, h: 0, s, col: [0.62 + 0.25 * f, 0.14 + 0.13 * f, 0.07], col2: [1, 0.35, 0.10], a: 0.42 * a });
  if (f > 0.02) { const [x, y, z] = G.world(u, v, s * 0.86), k = s * G.screen(x, y, z)[2]; void k; G.spot(x, y, z, s * 1.55, warm, 0.34 * f * a, 3, 0); G.spot(x, y - s * 0.06, z + 1, s * 0.27, [1, 1, 1], Math.min(1, f * 1.15) * a, 13, seed, undefined, 0, s * 0.40 * (0.8 + 0.25 * f)); }
};
Thing.schale = function (u, v, s, turn, a) {
  a = a === undefined ? 1 : a;
  Thing.shade(u, v, s * 1.35, s * 0.5, 0.6 * a); Thing.shade(u, v, s * 0.9, 0, 0.55 * a);
  const r = R.y(turn || 0);
  G.solid({ mesh: 'schale', mat: 0, u, v, h: 0, s, r, col: [0.36, 0.17, 0.075], col2: [0.55, 0.29, 0.13], par: [0.72, 0, 5, 1], both: true, a });
  G.solid({ mesh: 'nuesse', mat: 0, u, v, h: 0, s, r, col: [0.80, 0.56, 0.28], col2: [0.62, 0.38, 0.16], par: [0.10, 0, 11, 0.75], a });
  [[1.32, 0.35, 0.9], [1.18, -0.55, 2.2], [-1.2, -0.72, 0.4]].forEach(([x, z, w], k) => { const nu = u + x * s, nv = v + z * s; if (k === 2 && !turn) return; Thing.shade(nu, nv, s * 0.24, 2, 0.5 * a); G.solid({ mesh: 'nuss', mat: 0, u: nu, v: nv, h: s * 0.10, s: s * 0.13, r: R.y(w), col: [0.82, 0.58, 0.30], col2: [0.62, 0.38, 0.16], par: [0.10, 0, 2.2, 0.8], a }); });
};
Thing.stangen = function (u, v, s, turn, a) {
  a = a === undefined ? 1 : a;
  Thing.shade(u, v, s * 0.95, s * 1.1, 0.5 * a); Thing.shade(u, v, s * 0.55, 0, 0.55 * a);
  const r = R.y(turn || 0);
  G.solid({ mesh: 'stangen', mat: 0, u, v, h: 0, s, r, col: [0.60, 0.29, 0.10], col2: [0.95, 0.84, 0.66], par: [0.45, 0, 19, 0.55], a });
  G.solid({ mesh: 'glas', mat: 2, u, v, h: 0, s, r, col: [0.52, 0.60, 0.62], col2: [0.9, 0.86, 0.75], a: 0.22 * a });
};
Thing.kiste = function (u, v, s, turn, a) { Thing.shade(u, v, s * 1.25, s * 0.4, 0.6 * (a === undefined ? 1 : a), -turn || 0, s * 0.9); G.solid({ mesh: 'kiste', mat: 6, u, v, h: s * 0.31, s, r: R.y(turn || 0), par: [0.18, 0, 0, 0], a }); };
Thing.zettel = function (u, v, s, turn, a) {
  const al = a === undefined ? 1 : a, r = R.y(turn || 0);
  Thing.shade(u, v, s * 0.98, 4, 0.55 * al, -turn || 0, s * 1.25);
  G.solid({ mesh: 'zettel', mat: 6, u, v, h: 0.3, s, r, par: [0.04, 0, 0, 0], both: true, a });
  const q = R.mul(R.y((turn || 0) + 0.5), R.z(-PI / 2)), o = R.at(q, [0, -0.9 * s, 0]), pu = u + o[0] + s * 0.25, pv = v + o[2] - s * 0.2, h = s * 0.12;
  G.solid({ mesh: 'stift', mat: 0, u: pu, v: pv, h, s, r: q, col: [0.92, 0.66, 0.10], col2: [0.92, 0.66, 0.10], par: [0.7, 0, 1, 0], a });
  G.solid({ mesh: 'spitze', mat: 0, u: pu, v: pv, h, s, r: q, col: [0.86, 0.66, 0.42], par: [0.1, 0, 1, 0], a });
  G.solid({ mesh: 'mine', mat: 0, u: pu, v: pv, h, s, r: q, col: [0.10, 0.10, 0.14], par: [0.5, 0, 1, 0], a });
};
Thing.stapel = function (u, v, s, turn, a) { Thing.shade(u, v, s * 1.2, s * 0.3, 0.6); for (let k = 0; k < 5; k++) G.solid({ mesh: 'disc', mat: 6, u: u + Math.sin(k * 2.1 + turn) * s * 0.05, v: v + Math.cos(k * 1.7 + turn) * s * 0.05, h: 0.2 + k * s * 0.042, s, r: R.y(turn + k * 0.9), par: [0.06, 0, 0, 0], a }); };
Thing.hocker = function (u, v, s, col, h, r) {
  h = h || 0; r = r || R.id();
  Thing.shade(u, v, s * 0.95, s * 0.5 + h, 0.62);
  G.solid({ mesh: 'beine', mat: 10, u, v, h, s, r, col: [0.42, 0.25, 0.12], par: [0.35, 0, 0, 0] });
  G.solid({ mesh: 'polster', mat: 7, u, v, h, s, r, col, par: [0.3, 0, 0.93, 0.93] });
};
Thing.topf = function (u, v, s, offen, a) {
  const o = offen || 0, cu = [0.95, 0.50, 0.28], r = R.y(0.5);
  Thing.shade(u, v, s * 0.86, s * 0.35, 0.7); Thing.shade(u, v, s * 0.6, 0, 0.6);
  for (const k of [-1, 1]) { const q = R.at(R.y(0.35), [k * 0.55 * s, 0, 0]); G.solid({ mesh: 'ball', mat: 8, u: u + q[0], v: v + q[2], h: s * 0.50, s: s * 0.105, r, col: [0.86, 0.66, 0.32], par: [0.9, 1, 0, 0], a }); }
  G.solid({ mesh: 'topf', mat: 8, u, v, h: 0, s, r, col: cu, par: [0.9, 1, 0, 0], both: true, a });
  G.solid({ mesh: 'topfd', mat: 8, u: u + o * s * 0.34, v: v - o * s * 0.10, h: s * (0.655 + o * 0.62), s, r: R.mul(R.z(-o * 0.75), r), col: cu, par: [0.9, 1, 0, 0], both: true, a });
};
// Gibt die Stelle zurück, an der der Dampf austritt
Thing.kessel = function (u, v, s, turn, col, hub) {
  const r = R.y(turn), gl = [0.95, 0, 1, 0];
  Thing.shade(u, v, s * 0.92, s * 0.4, 0.7); Thing.shade(u, v, s * 0.58, 0, 0.6);
  G.solid({ mesh: 'kessel', mat: 0, u, v, h: 0, s, r, col, col2: col, par: gl });
  G.solid({ mesh: 'kdeckel', mat: 0, u, v, h: s * (0.615 + hub), s, r: R.mul(R.z(hub * 1.6), r), col, col2: col, par: gl, both: true });
  G.solid({ mesh: 'kgriff', mat: 8, u, v, h: 0, s, r, col: [0.92, 0.80, 0.56], par: [0.9, 1, 0, 0] });
  const q = R.at(r, [0.84 * s, 0.70 * s, 0]);
  return [u + q[0], v + q[2], q[1]];
};
Thing.loeffel = function (u, v, h, s, r) { Thing.shade(u, v, s * 0.24, h, 0.55 / (1 + h / s)); G.solid({ mesh: 'loeffel', mat: 10, u, v, h, s, r, col: [0.74, 0.50, 0.27], par: [0.35, 0, 0, 0] }); };
Thing.potato = function (u, v, h, s, r, heat) { G.solid({ mesh: 'potato', mat: 5, u, v, h, s, r, par: [0.1, 0, 0, heat || 0] }); };
Thing.lamp = function (u, v, h, s, tilt) {
  const r = R.z(tilt || 0), top = R.at(r, [0, 0.85 * s, 0]);
  G.solid({ mesh: 'cord', mat: 0, u: u + top[0], v: v + top[2], h: h + top[1], s: 2.2 * G.unit, sy: 420, r, col: [0.10, 0.08, 0.07], par: [0.1, 0, 1, 0] });
  G.solid({ mesh: 'shade', mat: 9, u, v, h, s, r, col: G.shadeCol || [0.05, 0.22, 0.14], par: [0.5, 0, 0.60, 0], both: true });
};
Thing.cap = function (u, v, h, s, r, col) { const c = col || [0.78, 0.09, 0.07]; r = r || R.id(); G.solid({ mesh: 'cap', mat: 0, u, v, h, s, r, col: c, col2: c, par: [0.85, 0, 1, 0], both: true }); G.solid({ mesh: 'cap', mat: 0, u, v, h: h + s * 0.14, s: s * 0.52, sy: 1.25, r, col: [0.86, 0.58, 0.20], col2: [0.86, 0.58, 0.20], par: [0.9, 0, 1, 0] }); };
Thing.trophy = function (u, v, h, s, turn, col) {
  const r = R.y(turn || 0);
  if (h < s * 0.2) { Thing.shade(u, v, s * 0.62, s * 0.5, 0.55); Thing.shade(u, v, s * 0.42, 0, 0.6); }
  G.solid({ mesh: 'plinth', mat: 0, u, v, h, s, r: R.y((turn || 0) + PI / 4), col: [0.42, 0.19, 0.08], col2: [0.52, 0.26, 0.11], par: [0.6, 0, 6, 1] });
  G.solid({ mesh: 'trophy', mat: 8, u, v, h, s, r, col: col || [1, 0.74, 0.30], par: [0.9, 1, 0, 0], both: false });
};
})(globalThis.HZ);
