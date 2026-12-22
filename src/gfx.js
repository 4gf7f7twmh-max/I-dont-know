(function (HZ) {
'use strict';

// Grafikkern. Zeichnet Raum, Tisch, Karten, Schatten, Chips und Funken mit WebGL in einem Rutsch.
// Weltmaß sind CSS-Pixel: x nach rechts, y nach unten, z zum Betrachter. Auf z = 0 gilt 1:1.
// Der Tisch ist eine gekippte Ebene. Ein Tischpunkt hat u (rechts), v (weg vom Betrachter), h (Höhe).

const Art = HZ.Art;
const AW = 4096, AH = 2048, CW = Art.CARD_W, CH = Art.CARD_H, PER = 16;
const SHEET = 2048;

const VS = `attribute vec2 a;varying vec2 v;uniform vec2 u_size;void main(){v=vec2(a.x,1.-a.y)*u_size;gl_Position=vec4(a*2.-1.,0.,1.);}`;

const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;

// Unbewegter Hintergrund, wird nur bei Größen- oder Spielwechsel neu gerechnet
const FS_STATIC = `precision highp float;varying vec2 v;uniform vec2 u_size;uniform float u_mode,u_px;uniform vec4 u_cam;uniform vec2 u_rot;uniform vec4 u_tab;uniform float u_unit;
uniform vec3 u_felt,u_felt2,u_neon,u_eyeT,u_lampT;uniform vec4 u_sign;uniform sampler2D u_print;uniform vec4 u_pr;${NOISE}
vec2 plane(vec2 s){float c=u_rot.y,n=u_rot.x;float t=(n*(u_cam.w-u_cam.y)+c*u_cam.z)/(n*(s.y-u_cam.y)+c*u_cam.z);
 return vec2(t*(s.x-u_cam.x),(u_cam.w-(u_cam.y+t*(s.y-u_cam.y)))/c);}
float vor(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(float(x),float(y));vec2 o=vec2(hash(i+g),hash(i+g+17.))-f+g;float d=dot(o,o);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
vec4 table(vec2 s){
 vec2 q=plane(s);vec2 p=vec2(q.x,q.y-u_tab.x);vec2 hb=u_tab.yz;float r=u_tab.w;
 vec2 d=abs(p)-hb+r;float sd=length(max(d,0.))+min(max(d.x,d.y),0.)-r;
 float U=u_unit,rail=34.*U;
 vec2 ap=abs(p);float arc;if(d.y<0.)arc=ap.y;else if(d.x>0.)arc=hb.y-r+r*atan(d.y,d.x);else arc=hb.y-r+r*1.5708+(hb.x-r-ap.x);
 if(sd<0.){
  float fib=hash(floor(q*2.2/U))*.5+vn(q*vec2(1.4,.5)/U)*.5;float cloud=fbm(q*.011/U);
  vec3 c=mix(u_felt2,u_felt,.55+.5*cloud);c*=.86+.26*fib;
  vec2 pu=(q-u_pr.xy)/u_pr.zw*.5+.5;
  if(pu.x>0.&&pu.x<1.&&pu.y>0.&&pu.y<1.){float m=texture2D(u_print,vec2(pu.x,pu.y)).a;float worn=.55+.45*smoothstep(.3,.62,fbm(q*.03/U+3.));c=mix(c,c*1.7+vec3(.09,.07,.03),m*.34*worn);}
  // Feine Wollfasern, blank gewetzte Stellen und alte Glasränder
  float wool=vn(vec2(q.x*.9+vn(q*.21/U)*9.,q.y*.16)/U*2.)*.5+vn(vec2(q.x*.14,q.y*.8+vn(q*.17/U+4.)*8.)/U*2.)*.5;c*=.90+.22*wool;
  float rub=smoothstep(.56,.80,fbm(q*.0052/U+11.));c=mix(c,c*1.22+vec3(.018,.012,.01),rub*.5);
  for(int i=0;i<5;i++){float f=float(i);vec2 o=(vec2(hash(vec2(f,2.3+u_felt.r*7.)),hash(vec2(f,8.1+u_felt.g*5.)))-.5)*hb*1.62;float rr=(19.+6.*hash(vec2(f,4.)))*U;float dd=length(p-o)-rr;float ring=exp(-dd*dd/(3.4*U*U))+.35*exp(-(dd+4.*U)*(dd+4.*U)/(2.*U*U));float gap=smoothstep(.32,.6,vn(vec2(atan(p.y-o.y,p.x-o.x)*1.4+f*3.,f)));c*=1.-.15*ring*gap;}
  float st=abs(sd+15.*U);float dash=smoothstep(.35,.55,abs(fract(arc/(11.*U))-.5)*2.);
  c=mix(c,vec3(.93,.74,.42),smoothstep(1.5*U,.4*U,st)*(1.-dash)*.62);
  c*=1.-.55*smoothstep(-26.*U,0.,sd);
  return vec4(c,.05);
 }
 if(sd<rail){
  float t=sd/rail;float bev=sin(t*3.14159);
  float warp=vn(vec2(arc*.018/U,sd*.05/U))*6.;float grain=fbm(vec2(arc*.012/U,(sd+warp)*.34/U+arc*.004/U))*.62+.26*vn(vec2(arc*.09/U,sd*1.6/U))+.12*vn(vec2(arc*.5/U,sd*3.2/U));
  vec3 w=mix(vec3(.12,.040,.022),vec3(.47,.19,.080),grain);
  // Gerundete Leiste: Normale aus dem Profil, Glanz vom Licht der Lampe
  vec2 gd=d.x>0.&&d.y>0.?normalize(d):(d.x>d.y?vec2(1.,0.):vec2(0.,1.));gd*=sign(p);
  vec3 nn=normalize(vec3(-gd*cos(t*3.14159)*.95,.32+bev));vec3 pos=vec3(q,18.*U*bev);vec3 ll=normalize(u_lampT-pos),ee=normalize(u_eyeT-pos),hh=normalize(ll+ee);
  float df=max(dot(nn,ll),0.),spc=pow(max(dot(nn,hh),0.),26.);w*=.20+1.25*df;w+=vec3(1.,.78,.50)*spc*(.55+.5*grain)*.62;
  float low=smoothstep(1.,.0,bev);w*=1.-.35*low*low;
  float inlay=smoothstep(1.7*U,.6*U,abs(sd-7.5*U));w=mix(w,vec3(.86,.62,.26),inlay*.85);
  float nail=length(vec2(mod(arc,44.*U)-22.*U,sd-22.*U));w=mix(w,vec3(.95,.74,.36)*(1.15-nail/(4.4*U)*.5),smoothstep(3.9*U,2.9*U,nail));
  float edge=smoothstep(0.,2.5*U,sd)*smoothstep(rail,rail-2.5*U,sd);
  return vec4(w*edge,clamp(pow(bev,3.)*.75+inlay*.3,0.,1.));
 }
 // Gepolsterte Armlehne aus Leder, vorne breit und zu den Seiten hin schmaler
 float lw=150.*U*smoothstep(.2,-.65,p.y/hb.y);
 if(sd<rail+lw){
  float e=sd-rail,t=clamp(e/max(lw,1.),0.,1.);
  vec2 gd=d.x>0.&&d.y>0.?normalize(d):(d.x>d.y?vec2(1.,0.):vec2(0.,1.));gd*=sign(p);
  float k=min(1.,t*2.4+.10);float h=sin(k*1.5708);
  float fold=vn(vec2(arc*.022/U,e*.012/U))*.6+vn(vec2(arc*.07/U+9.,e*.03/U))*.4;
  float gr=smoothstep(.02,.30,vor(q/(3.4*U)+fold*.6));float fine=vn(q*2.4/U);
  vec3 c=mix(vec3(.115,.040,.026),vec3(.36,.150,.085),.25+.55*fold+.2*fine);c=mix(c,u_felt*.8,.16);
  c*=.62+.38*gr;
  vec3 nn=normalize(vec3(-gd*(.9*cos(k*1.5708)-.35*smoothstep(.55,1.,t)),.42+h));nn=normalize(nn+vec3((vn(q*.9/U)-.5)*.16,(vn(q*.9/U+5.)-.5)*.16,0.)*gr);
  vec3 pos=vec3(q,20.*U*h),ll=normalize(u_lampT-pos),ee=normalize(u_eyeT-pos),hh=normalize(ll+ee);
  float df=max(dot(nn,ll),0.),sp=pow(max(dot(nn,hh),0.),12.);c*=.26+1.25*df;c+=vec3(1.,.74,.48)*sp*.20*(.5+.5*gr);
  // Doppelnaht mit hellem Garn
  for(int i=0;i<2;i++){float y=e-(9.+float(i)*6.)*U;c*=1.-.5*exp(-y*y/(5.*U*U));float dash=smoothstep(.22,.32,abs(fract(arc/(8.*U)+float(i)*.5)-.5));c=mix(c,vec3(.90,.70,.42)*(.55+.6*df),smoothstep(1.15*U,.35*U,abs(y))*dash*.85);}
  c*=smoothstep(0.,5.*U,e)*.75+.25;c*=1.-.8*smoothstep(.80,1.,t);
  return vec4(c,.10+.26*h*gr);
 }
 sd-=lw;
 // Raum hinter dem Tisch: dunkle Täfelung
 float px=s.x/(62.*U),e=abs(fract(px)-.5);float pan=smoothstep(.46,.5,e);
 vec3 wall=mix(vec3(.105,.05,.035),vec3(.17,.08,.05),fbm(vec2(s.x*.05,s.y*.008)/U));
 wall*=1.-.55*pan;wall*=.5+.5*smoothstep(0.,.08,abs(fract(s.y/(120.*U)+.2)-.5));
 float sh=smoothstep(rail,rail+46.*U,sd);
 return vec4(wall*mix(.22,.75,sh),0.);
}
vec4 home(vec2 s){
 float U=u_unit,hor=u_sign.w;
 if(s.y<hor){
  vec2 b=s/vec2(58.,23.)/U;float row=floor(b.y);b.x+=mod(row,2.)*.5+hash(vec2(row,3.))*.06;vec2 id=floor(b),f=fract(b);
  vec2 ed=min(f,1.-f)*vec2(58.,23.);float jit=vn(s*.35/U)*1.6;float m=smoothstep(1.,3.1,min(ed.x,ed.y)+jit-1.);
  float tone=hash(id);vec3 br=mix(vec3(.23,.10,.075),vec3(.40,.19,.125),tone);if(hash(id+9.)>.86)br*=.6;
  float rough=fbm(s*.16/U+id*3.);br*=.62+.75*rough;
  vec3 c=mix(vec3(.075,.055,.05),br,m);
  // Relief: Kanten, die zum Schild zeigen, fangen Licht
  vec2 L=normalize(u_sign.xy-s);vec2 g=vec2(f.x<.5?1.:-1.,f.y<.5?1.:-1.);
  float lip=(1.-smoothstep(1.5,4.6,ed.x))*max(0.,-g.x*L.x*-1.)+(1.-smoothstep(1.5,4.6,ed.y))*max(0.,g.y*L.y*-1.);
  float rel=m*(.42+.62*rough)+lip*m*.8;
  return vec4(c,clamp(rel,0.,1.));
 }
 // Tresen
 float k=(s.y-hor);float z=1./(k/(150.*U)+.55);vec2 w=vec2((s.x-u_size.x*.5)*z,z*160.*U);
 float g=fbm(vec2(w.y*.03/U+fbm(w*.012/U)*2.4,w.x*.055/U));float pl=abs(fract(w.x/(120.*U)+.5)-.5);
 vec3 c=mix(vec3(.10,.038,.022),vec3(.34,.145,.065),g);c*=.8+.3*vn(vec2(w.x*.7,w.y*.05)/U);c*=1.-.65*smoothstep(.488,.497,pl);
 float lip=smoothstep(0.,2.*U,k)*(1.-smoothstep(7.*U,10.*U,k));c=mix(c,c*1.9+vec3(.07,.045,.02),lip);c*=1.-.6*(1.-smoothstep(0.,1.6*U,k));
 return vec4(c,.24+.42*g);
}
void main(){gl_FragColor=u_mode<.5?home(v):table(v);}`;

// Bewegtes Licht über dem Hintergrund
const FS_BG = `precision highp float;varying vec2 v;uniform vec2 u_size;uniform float u_mode,u_t,u_flick,u_unit,u_dim;uniform vec3 u_tint;uniform vec4 u_cam;uniform vec2 u_rot;uniform vec4 u_pool,u_sign,u_c1,u_c2;uniform vec3 u_neon;uniform sampler2D u_tex,u_smoke;
void main(){vec2 s=v;vec4 t=texture2D(u_tex,vec2(s.x/u_size.x,1.-s.y/u_size.y));vec3 c,own=vec3(0.);
 float n1=texture2D(u_smoke,s/u_size.x*vec2(.55,.42)+vec2(u_t*.006,u_t*.011)).r,n2=texture2D(u_smoke,s/u_size.x*vec2(.9,.6)+vec2(-u_t*.009,u_t*.005)).r;float smoke=n1*n2*2.2;
 if(u_mode<.5){
  vec2 d=s-u_sign.xy;float dd=dot(d/vec2(1.55,1.),d/vec2(1.55,1.));float U=u_unit;
  float f=1./(1.+dd/(9000.*U*U));float wide=1./(1.+dd/(90000.*U*U));
  float warm=exp(-dot((s-u_pool.xy)/u_pool.zw,(s-u_pool.xy)/u_pool.zw));
  if(s.y<u_sign.w){c=t.rgb*(vec3(.13,.11,.13)+vec3(1.,.72,.42)*warm*.55);c+=(t.rgb*1.55+.02)*u_neon*(t.a*f*2.2+wide*wide*.36)*u_flick;}
  else{float r=(s.y-u_sign.w)/(260.*U);float x=(s.x-u_sign.x)/(150.*U*(1.+r));
   c=t.rgb*(vec3(.26,.22,.23)+vec3(1.,.72,.42)*warm*.75);c+=u_neon*u_flick*t.a*exp(-x*x)*exp(-r*2.1)*.34;c+=vec3(1.,.78,.5)*t.a*warm*.07;}
  c+=(u_neon*wide*.10*u_flick+vec3(1.,.8,.55)*warm*.07)*smoke;
 }else{
  float cc=u_rot.y,sn=u_rot.x;float k=(sn*(u_cam.w-u_cam.y)+cc*u_cam.z)/(sn*(s.y-u_cam.y)+cc*u_cam.z);
  vec2 q=vec2(k*(s.x-u_cam.x),(u_cam.w-(u_cam.y+k*(s.y-u_cam.y)))/cc);
  vec2 d=(q-u_pool.xy)/u_pool.zw;float r2=dot(d,d);float L=1./(1.+r2*r2*.9+r2*.45);
  c=t.rgb*(vec3(.115,.10,.135)+vec3(1.52,1.26,.94)*L);
  float sp=exp(-r2*.9);c+=t.a*vec3(1.,.8,.52)*sp*.42*step(.06,t.a);
  float top=1.-smoothstep(0.,u_size.y*.3,s.y);c+=u_neon*top*(.045+.09*t.a)*u_flick;
  c+=vec3(1.,.84,.6)*smoke*(.022+.075*L);
  // Kerzen: warmer Schein auf Tuch und Holz
  vec2 k1=(q-u_c1.xy)/u_c1.w,k2=(q-u_c2.xy)/u_c2.w;float g1=u_c1.z/pow(1.+dot(k1,k1),1.4),g2=u_c2.z/pow(1.+dot(k2,k2),1.4);
  own=(t.rgb*vec3(2.1,1.08,.42)+t.a*vec3(1.,.56,.22)*.22)*(g1+g2);
  // Kegel der Lampe im Dunst
  float wy=(46.+s.y/u_unit*.40)*u_unit,cx=abs(s.x-u_cam.x-u_pool.x*s.y/u_size.y*.7)/wy;c+=vec3(1.,.80,.52)*smoothstep(1.,.1,cx)*exp(-s.y/(u_size.y*.42))*(.035+.16*smoke);
  // Unscharfe Lichter der Kneipe hinter dem Tisch
  float wall=1.-smoothstep(.0,.03,t.a);if(wall>0.&&s.y<u_size.y*.42){float U=u_unit;vec3 bk=vec3(0.);for(int i=0;i<11;i++){float f=float(i);float h1=fract(sin(f*91.7+3.1)*4375.5),h2=fract(sin(f*47.3+1.7)*2934.7),h3=fract(sin(f*13.9+5.3)*7311.9);
   vec2 o=vec2(h1*u_size.x,(-6.+h2*112.)*U);float rr=(7.+h3*17.)*U;float dd=length(s-o)/rr;float disc=smoothstep(1.,.86,dd)*(.62+.38*smoothstep(.4,.95,dd));vec3 k=h3>.68?u_neon*u_flick:h3>.34?vec3(1.,.62,.28):vec3(1.,.40,.18);bk+=k*disc*(.05+.11*h1)*(.8+.2*sin(u_t*(.3+h2)+f*2.));}c+=bk*wall;}
 }
 vec2 vg=s/u_size-.5;c*=1.-dot(vg,vg)*(u_mode<.5?.95:.62);c=c*u_dim*u_tint+own*u_dim;
 c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
 gl_FragColor=vec4(c,1.);}`;

// Alles Bewegliche. k = Art: 0 Karte, 1 Schatten, 2 Leuchtrand, 3 Lichtpunkt, 4 Ring, 5 Papierschnipsel,
// 6 Plakat, 7 Zeichen aus dem Bogen, 8 Chip, 9 Neonschild, 10 Rauchwolke, 11 Funke
const VS_S = `attribute vec4 a_p;attribute vec4 a_uv;attribute vec3 a_n;attribute vec3 a_w;attribute vec4 a_c;attribute vec4 a_m;
varying vec2 v_uv,v_q;varying vec3 v_n,v_w;varying vec4 v_c,v_m;void main(){v_uv=a_uv.xy;v_q=a_uv.zw;v_n=a_n;v_w=a_w;v_c=a_c;v_m=a_m;gl_Position=a_p;}`;
const FS_S = `precision highp float;varying vec2 v_uv,v_q;varying vec3 v_n,v_w;varying vec4 v_c,v_m;
uniform sampler2D u_atlas,u_post,u_neonT;uniform vec3 u_lamp,u_eye,u_neon,u_warm;uniform float u_t,u_flick,u_unit;
float box(vec2 q,vec2 b,float r){vec2 d=abs(q)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
void main(){float k=v_m.x;vec4 o;
 if(k<.5||(k>5.5&&k<6.5)){
  vec2 b=v_m.yz;float r=min(b.x*.115,b.y*.1);if(k>1.)r=b.x*.05;float sd=box(v_q,b,r);float aa=fwidth(sd)+.0001;float a=smoothstep(aa*.55,-aa*.55,sd);if(a<.004)discard;
  vec4 t=k<.5?texture2D(u_atlas,v_uv):texture2D(u_post,v_uv);float foil=1.-t.a;vec3 c=t.rgb;
  vec3 n=normalize(v_n),l=normalize(u_lamp-v_w),e=normalize(u_eye-v_w),h=normalize(l+e);
  float dif=max(dot(n,l),0.);float far=distance(u_lamp,v_w)/u_unit;float lit=v_c.y;
  float fall=1./(1.+pow(far*.00105,4.));
  vec3 light=mix(vec3(.24,.215,.26)+u_warm*dif*fall*.86,vec3(.50,.49,.50)+u_warm*(.40+.14*dif),lit);
  float sp=pow(max(dot(n,h),0.),46.);
  float band=.5+.5*sin(v_q.x*.055+v_q.y*.028+n.x*17.+n.y*13.+u_t*.35);
  vec3 g=c*(.72+.75*band)+vec3(1.,.83,.45)*pow(band,10.)*.5;
  c=mix(c,g,foil*.92);c*=light;c+=vec3(1.,.9,.72)*sp*(.10+foil*.75);
  float rim=smoothstep(-2.6,-.4,sd);c=mix(c,c*.74,rim*.75);
  c=mix(vec3(dot(c,vec3(.3,.55,.15)))*.55,c,1.-v_c.x*.62);c*=1.-v_c.x*.42;
  c+=u_neon*v_c.w*(.06+.5*smoothstep(-7.,0.,sd));
  a*=v_c.z;o=vec4(c*a,a);
 }else if(k<1.5){float sd=box(v_q,v_m.yz,v_m.w*.8+2.);float a=smoothstep(v_m.w,-v_m.w,sd);o=vec4(0.,0.,0.,a*a*v_c.z);
 }else if(k<2.5){float sd=box(v_q,v_m.yz,9.);float g=exp(-max(sd,0.)/v_m.w)*v_c.w*(1.-smoothstep(v_m.w*2.4,v_m.w*3.2,sd));o=vec4(v_c.rgb*g,g*.18);
 }else if(k<3.5){float d=dot(v_q,v_q);float g=max(0.,1.-d);g=g*g*(.55+.45*g);o=vec4(v_c.rgb*g*v_c.w,g*v_c.w*v_m.y);
 }else if(k<4.5){float d=length(v_q);float g=smoothstep(1.,1.-v_m.y,d)*smoothstep(1.-v_m.y*2.2,1.-v_m.y,d);o=vec4(v_c.rgb*g*v_c.w,0.);
 }else if(k<5.5){vec3 n=normalize(v_n);float l=.62+.5*abs(dot(n,normalize(u_lamp-v_w)));l+=pow(abs(n.z),12.)*.35;o=vec4(v_c.rgb*l*v_c.w,v_c.w);
 }else if(k<7.5){float a=1.-texture2D(u_atlas,v_uv).a;a*=v_c.w;o=vec4(v_c.rgb*a,a*v_m.y);
 }else if(k<8.5){float r=length(v_q);float aa=fwidth(r);float a=smoothstep(1.+aa*.5,1.-aa*.5,r);if(a<.004)discard;vec4 t=texture2D(u_atlas,v_uv);
  vec3 c=t.rgb;vec3 n=normalize(v_n),l=normalize(u_lamp-v_w),e=normalize(u_eye-v_w);float far=distance(u_lamp,v_w)/u_unit;
  c*=vec3(.30,.28,.32)+u_warm*max(dot(n,l),0.)/(1.+pow(far*.00105,4.))*.82;c+=pow(max(dot(n,normalize(l+e)),0.),90.)*.10;c*=v_c.x;a*=v_c.z;o=vec4(c*a,a);
 }else if(k<9.5){vec4 t=texture2D(u_neonT,v_uv);vec3 c=u_neon*(t.g*.95+t.r*.5)+vec3(1.,.93,.86)*t.r*1.05;float off=t.b*.20;o=vec4(c*u_flick*v_c.w+vec3(.35,.3,.3)*off*(1.-u_flick)*v_c.w,clamp(t.b*.55,0.,1.)*v_c.w);
 }else if(k<10.5){float d=length(v_q);float g=max(0.,1.-d);g=g*g*v_c.w;o=vec4(v_c.rgb*g,g*v_m.y);
 }else if(k>12.5){float y=(1.-v_q.y)*.5,x=v_q.x+(sin(u_t*7.3+y*5.+v_m.y*9.)*.16+sin(u_t*17.1+y*9.+v_m.y*5.)*.07)*y*y;float w=.62*sqrt(max(y,0.))*pow(max(1.-y,0.),.72)*1.9+.001;float d=abs(x)/w;float a=smoothstep(1.,.45,d)*smoothstep(0.,.10,y)*smoothstep(1.,.80,y);float core=smoothstep(.85,.0,d)*smoothstep(.04,.30,y)*smoothstep(.95,.35,y);
  vec3 c=mix(vec3(1.,.36,.05),vec3(1.,.93,.62),core)*1.35;c=mix(c,vec3(.18,.34,1.),smoothstep(.24,.04,y)*.75);o=vec4(c*a*v_c.w,a*.35*v_c.w);
 }else if(k>11.5){float a=(1.-smoothstep(.55,1.,abs(v_q.y)))*(1.-smoothstep(.86,1.,abs(v_q.x)))*v_c.w;o=vec4(v_c.rgb*a,a);
 }else{float a=max(0.,1.-abs(v_q.x));float w=max(0.,1.-abs(v_q.y));float g=a*a*w*w;o=vec4((v_c.rgb+vec3(.6)*g)*g*v_c.w*1.5,0.);}
 gl_FragColor=o;}`;

const STRIDE = 22;
const MAXQ = 9000;

const G = HZ.Gfx = {
  ok: false, W: 0, H: 0, dpr: 1, unit: 1, mode: 'home', cam: { cx: 0, cy: 0, P: 1100, y0: 0, s: 0, c: 1 },
  neon: [1, 0.3, 0.2], neonTo: [1, 0.3, 0.2], flick: 1, dim: 1, dimTo: 1, shake: 0, sx: 0, sy: 0,
  lamp: { x: 0, y: 0, z: 0, a: 0, w: 0 }, tint: [1, 1, 1], tintTo: [1, 1, 1], time: 0, parts: [], candles: [[0, 0, 0, 1], [0, 0, 0, 1]], ready: { atlas: 0, posters: 0 }, quality: 1, lite: false,
};
let gl, two, progS, progB, progI, quad, vbo, ibo, data, count = 0, fbo, tex = {}, aniso, derivs = true, canvas;

function shader(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, (/fwidth/.test(fs) ? (two ? '' : '#extension GL_OES_standard_derivatives : enable\n') : '') + fs]]) {
    const o = gl.createShader(t);
    let src = s;
    if (two) {
      // In WebGL 2 dieselben Schader als Fassung 3.00, damit fwidth ohne Erweiterung geht
      src = '#version 300 es\n' + (t === gl.VERTEX_SHADER ? s.replace(/attribute/g, 'in').replace(/varying/g, 'out')
        : s.replace(/varying/g, 'in').replace(/texture2D/g, 'texture').replace(/gl_FragColor/g, 'outC').replace('precision highp float;', 'precision highp float;out vec4 outC;'));
    }
    gl.shaderSource(o, src);
    gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error('Schader: ' + gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Schader: ' + gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let k = 0; k < n; k++) { const a = gl.getActiveUniform(p, k); u[a.name] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}
function texture(w, h, src, o) {
  o = o || {};
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const wrap = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (o.mip && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  if (o.mip && src) gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}
const hex = (h) => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16) / 255);
G.hex = hex;

// ---------- Start ----------
G.init = function (cv) {
  canvas = cv;
  const o = { alpha: false, antialias: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false };
  try { gl = cv.getContext('webgl2', o); two = !!gl; if (!gl) { gl = cv.getContext('webgl', o); derivs = gl && gl.getExtension('OES_standard_derivatives'); } } catch (e) { gl = null; }
  if (!gl || !derivs) return false;
  try { start(); } catch (e) { console.error(e); return false; }
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); G.ok = false; });
  cv.addEventListener('webglcontextrestored', () => { try { start(); G.resize(true); if (G.onrestore) G.onrestore(); } catch (e) { console.error(e); } });
  return true;
};
function start() {
  aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  progI = shader(VS, FS_STATIC);
  progB = shader(VS, FS_BG);
  progS = shader(VS_S, FS_S);
  if (G.solidInit) G.solidInit(gl, shader);
  quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  data = new Float32Array(MAXQ * 4 * STRIDE);
  vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  const ix = new Uint16Array(MAXQ * 6);
  for (let k = 0; k < MAXQ; k++) ix.set([k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 2, k * 4 + 1, k * 4 + 3], k * 6);
  ibo = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  tex.white = texture(1, 1, null);
  G.half = gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096 ? 0.5 : 1;
  tex.atlas = texture(AW * G.half, AH * G.half, null, { mip: true });
  tex.posters = texture(SHEET, SHEET, null, { mip: true });
  tex.print = texture(4, 4, null);
  tex.neon = texture(4, 4, null);
  // Kachelbares Rauschen für Rauch und Dunst
  const n = 128, px = new Uint8Array(n * n * 4), rnd = HZ.seeded(7);
  const layer = (f) => { const g = Array.from({ length: f * f }, rnd); return (x, y) => { const X = x / n * f, Y = y / n * f, i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j, sm = t => t * t * (3 - 2 * t), q = (u, w) => g[((w % f) * f) + (u % f)]; return (q(i, j) * (1 - sm(a)) + q(i + 1, j) * sm(a)) * (1 - sm(b)) + (q(i, j + 1) * (1 - sm(a)) + q(i + 1, j + 1) * sm(a)) * sm(b); }; };
  const ls = [layer(4), layer(8), layer(16), layer(32)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const s = ls.reduce((a, f, k) => a + f(x, y) * [0.5, 0.27, 0.15, 0.08][k], 0), t = Math.max(0, Math.min(255, (s - 0.25) * 1.9 * 255)); px.set([t, t, t, 255], (y * n + x) * 4); }
  tex.smoke = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex.smoke);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  fbo = null;
  G.ok = true;
}

// ---------- Kartenbogen ----------
// Zellen: 0-51 Karten, 52-58 Rückseiten, 59-65 Zeichen und Chips
const CELL = G.CELL = { back: 52, suit: 59, chip: 63 };
const GAMES = ['durak', 'maumau', 'praesident', 'schwimmen', 'luegen', 'poker', 'blackjack'];
G.cellOf = (card) => HZ.SUITS.indexOf(card[0]) * 13 + HZ.rank(card) - 2;
G.backOf = (id) => CELL.back + Math.max(0, GAMES.indexOf(id));

function scratch(w, h) {
  const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };
  return [mk(), mk()];
}
// Farbe und Folie in ein Bild packen: Alpha = 1 minus Goldanteil
function pack(a, f, w, h) {
  const A = a.getImageData(0, 0, w, h), F = f.getImageData(0, 0, w, h), x = A.data, y = F.data;
  for (let k = 0; k < x.length; k += 4) x[k + 3] = 255 - y[k];
  return A;
}
let sheet = null;
// Zeichnet das Blatt in Häppchen, damit die Oberfläche dabei flüssig bleibt
G.paint = function* (four) {
  const s = G.half, w = CW * s, h = CH * s;
  sheet = sheet || scratch(w, h);
  const [a, f] = sheet;
  const put = (cell, draw) => {
    for (const x of [a, f]) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h); x.setTransform(s, 0, 0, s, 0, 0); }
    draw(a, f);
    const img = pack(a, f, w, h);
    gl.bindTexture(gl.TEXTURE_2D, tex.atlas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, (cell % PER) * w, Math.floor(cell / PER) * h, gl.RGBA, gl.UNSIGNED_BYTE, img);
  };
  const mip = () => { gl.bindTexture(gl.TEXTURE_2D, tex.atlas); gl.generateMipmap(gl.TEXTURE_2D); };
  for (let k = 0; k < 7; k++) { put(CELL.back + k, (g, q) => Art.back(g, q, GAMES[k])); yield; }
  for (let r = 14; r >= 2; r--) for (const su of HZ.SUITS) { const c = HZ.card(su, r, 0); put(G.cellOf(c), (g, q) => Art.face(g, q, c, four)); if (r > 10 || su === 'C') yield; }
  // Farbzeichen als Maske: im Folienbild weiß
  HZ.SUITS.forEach((su, k) => put(CELL.suit + k, (g, q) => { g.fillStyle = '#fff'; g.fillRect(0, 0, CW, CH); q.fillStyle = '#000'; q.fillRect(0, 0, CW, CH); q.fillStyle = '#fff'; q.translate(CW / 2, CH / 2); q.scale(2.3, 2.3); q.fill(new Path2D(Art.SUIT[su])); }));
  const CH_COL = ['#c8322b', '#2566b8', '#17784f', '#23252f', '#d9a02f'];
  CH_COL.forEach((col, k) => put(CELL.chip + k, (g, q) => {
    q.fillStyle = '#000'; q.fillRect(0, 0, CW, CH);
    g.translate(CW / 2, CW / 2);
    const R = CW / 2 - 2;
    g.fillStyle = col; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
    g.fillStyle = '#fbf3e0';
    for (let i = 0; i < 6; i++) { g.save(); g.rotate(i / 6 * 6.283); g.beginPath(); g.moveTo(-17, -R); g.lineTo(17, -R); g.lineTo(13, -R + 33); g.lineTo(-13, -R + 33); g.fill(); g.restore(); }
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R - 1.5, 0, 7); g.stroke();
    g.fillStyle = '#fbf3e0'; g.beginPath(); g.arc(0, 0, 80, 0, 7); g.fill();
    g.fillStyle = col; g.beginPath(); g.arc(0, 0, 73, 0, 7); g.fill();
    g.strokeStyle = q.strokeStyle = '#dfa53a'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 62, 0, 7); g.stroke();
    g.fillStyle = '#fbf3e0'; g.scale(0.92, 0.92); g.fill(new Path2D(Art.SUIT[HZ.SUITS[k % 4]]));
  }));
  mip();
  G.ready.atlas++;
};
// Der Bogen fasst acht Plakate. Gemalt wird, was gleich zu sehen ist, das älteste muss weichen.
const shown = [];            // [{ id, cell, at }]
let stampNo = 0;
G.posterCell = function (id) { const x = shown.find(q => q.id === id); if (!x) return -1; x.at = ++stampNo; return x.cell; };
G.paintPoster = function (id, name, keep) {
  let x = shown.find(q => q.id === id);
  if (!x) {
    if (shown.length < 8) { x = { cell: shown.length }; shown.push(x); } else { const free = shown.filter(q => !keep || !keep.includes(q.id)); if (!free.length) return false; x = free.reduce((a, b) => (b.at < a.at ? b : a)); }
    x.id = id;
  }
  x.at = ++stampNo;
  const [a, f] = posterPad = posterPad || scratch(Art.PW, Art.PH);
  for (const g of [a, f]) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, Art.PW, Art.PH); }
  Art.poster(a, f, id, name);
  gl.bindTexture(gl.TEXTURE_2D, tex.posters);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, (x.cell % 4) * Art.PW, Math.floor(x.cell / 4) * Art.PH, gl.RGBA, gl.UNSIGNED_BYTE, pack(a, f, Art.PW, Art.PH));
  gl.generateMipmap(gl.TEXTURE_2D);
  G.ready.posters++;
  return true;
};
G.dropPosters = () => { shown.length = 0; };
let posterPad = null;
// Neonschild: Rot = Röhre, Grün = Schein, Blau = Glas im ausgeschalteten Zustand
G.sign = function (text) {
  const w = 1024, h = 320, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  let size = 220;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  do { g.font = `300 ${size}px "Grenze Gotisch"`; size -= 4; } while (g.measureText(text).width > w - 110);
  const y = h * 0.62;
  g.globalCompositeOperation = 'lighter';
  g.shadowColor = '#00ff00';
  for (const [b, o] of [[70, 0.55], [34, 0.5], [14, 0.7]]) { g.shadowBlur = b; g.fillStyle = `rgba(0,${Math.round(255 * o)},0,${o})`; g.fillText(text, w / 2, y); }
  g.shadowBlur = 0;
  g.lineJoin = 'round';
  g.strokeStyle = '#0000ff'; g.lineWidth = 6; g.strokeText(text, w / 2, y);
  g.fillStyle = 'rgba(0,255,0,1)'; g.fillText(text, w / 2, y);
  // Weißer Kern: Buchstaben, deren Rand wieder abgezogen wird
  const k = document.createElement('canvas');
  k.width = w; k.height = h;
  const q = k.getContext('2d');
  q.font = g.font; q.textAlign = 'center'; q.lineJoin = 'round';
  q.fillStyle = '#f00'; q.fillText(text, w / 2, y);
  q.globalCompositeOperation = 'destination-out'; q.lineWidth = 4.5; q.strokeText(text, w / 2, y);
  g.filter = 'blur(1px)'; g.drawImage(k, 0, 0); g.filter = 'none'; g.drawImage(k, 0, 0);
  if (tex.neon) gl.deleteTexture(tex.neon);
  tex.neon = texture(w, h, c);
  G.signAspect = h / w;
};
let printFor = '';
G.print = function (id, name) {
  if (printFor === id) return;
  printFor = id;
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  Art.print(c.getContext('2d'), id, name);
  gl.deleteTexture(tex.print);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  tex.print = texture(1024, 1024, c, { mip: true });
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  G.dirty = true;
};
G.theme = function (id) { const T = Art.THEME[id]; G.neonTo = hex(T.neon); G.feltA = hex(T.felt); G.feltB = hex(T.felt2); G.dirty = true; };

// ---------- Kamera ----------
G.setCam = function (o) { Object.assign(G.cam, o); if (o.tilt !== undefined) { G.cam.s = Math.sin(o.tilt); G.cam.c = Math.cos(o.tilt); } G.dirty = true; };
// Bildschirmpunkt auf die Tischebene, und zurück
G.toTable = function (x, y) {
  const { cx, cy, P, y0, s, c } = G.cam, t = (s * (y0 - cy) + c * P) / (s * (y - cy) + c * P);
  return [t * (x - cx), (y0 - (cy + t * (y - cy))) / c];
};
G.world = (u, v, h) => { const { cx, y0, s, c } = G.cam; return [cx + u, y0 - v * c - h * s, -v * s + h * c]; };
G.fromTable = (u, v, h) => { const p = G.world(u, v, h || 0); return G.screen(p[0], p[1], p[2]); };
G.screen = (x, y, z) => { const { cx, cy, P } = G.cam, k = P / (P - z); return [cx + (x - cx) * k, cy + (y - cy) * k, k]; };

G.resize = function (force) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, G.lite ? 1.25 : 2.5) * G.quality;
  if (!force && w === G.W && h === G.H && dpr === G.dpr) return false;
  G.W = w; G.H = h; G.dpr = dpr;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  G.dirty = true;
  return true;
};

function full(prog) {
  gl.useProgram(prog.p);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  for (let k = 0; k < 6; k++) if (k) gl.disableVertexAttribArray(k);
  const a = gl.getAttribLocation(prog.p, 'a');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
}
function bind(u, unit, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, unit); }

function renderStatic() {
  const k = Math.min(G.dpr, 2), w = Math.max(2, Math.round(G.W * k)), h = Math.max(2, Math.round(G.H * k));
  if (!fbo || fbo.w !== w || fbo.h !== h) {
    if (fbo) { gl.deleteTexture(fbo.t); gl.deleteFramebuffer(fbo.f); }
    fbo = { w, h, t: texture(w, h, null), f: gl.createFramebuffer() };
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fbo.t, 0);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.f);
  gl.viewport(0, 0, w, h);
  gl.disable(gl.BLEND);
  full(progI);
  const u = progI.u, c = G.cam;
  gl.uniform2f(u.u_size, G.W, G.H);
  gl.uniform1f(u.u_mode, G.mode === 'home' ? 0 : 1);
  gl.uniform1f(u.u_px, k);
  gl.uniform1f(u.u_unit, G.unit);
  gl.uniform4f(u.u_cam, c.cx, c.cy, c.P, c.y0);
  gl.uniform2f(u.u_rot, c.s, c.c);
  const t = G.table || [0, 1, 1, 1];
  gl.uniform4f(u.u_tab, t[0], t[1], t[2], t[3]);
  gl.uniform3fv(u.u_felt, G.feltA || [0.3, 0.05, 0.1]);
  gl.uniform3fv(u.u_felt2, G.feltB || [0.15, 0.02, 0.05]);
  gl.uniform3fv(u.u_neon, G.neonTo);
  { const Y = c.y0 - c.cy; gl.uniform3f(u.u_eyeT, 0, Y * c.c - c.P * c.s, Y * c.s + c.P * c.c); gl.uniform3f(u.u_lampT, 0, G.lamp.v0 || 0, 620 * G.unit); }
  const q = G.signAt || [0, 0, 1, 0];
  gl.uniform4f(u.u_sign, q[0], q[1], q[2], q[3]);
  const p = G.printAt || [0, 0, 1, 1];
  gl.uniform4f(u.u_pr, p[0], p[1], p[2], p[3]);
  bind(u.u_print, 0, tex.print);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  G.dirty = false;
}

// ---------- Stapel aller Vierecke ----------
const V = [0, 0, 0];
function vert(o, x, y, z, u, v, qx, qy, n, r, g, b, a, k, m1, m2, m3) {
  const { cx, cy, P } = G.cam, w = (P - z) / P;
  const X = cx + G.sx * w, Y = cy + G.sy * w;
  data[o] = (x - X + (X) * w) / (G.W / 2) - w;
  data[o + 1] = -((y - Y + (Y) * w) / (G.H / 2) - w);
  data[o + 2] = 0; data[o + 3] = w;
  data[o + 4] = u; data[o + 5] = v; data[o + 6] = qx; data[o + 7] = qy;
  data[o + 8] = n[0]; data[o + 9] = n[1]; data[o + 10] = n[2];
  data[o + 11] = x; data[o + 12] = y; data[o + 13] = z;
  data[o + 14] = r; data[o + 15] = g; data[o + 16] = b; data[o + 17] = a;
  data[o + 18] = k; data[o + 19] = m1; data[o + 20] = m2; data[o + 21] = m3;
}
const FRONT = [0, 0, 1];

// Lage einer Karte: Mittelpunkt x,y,z, Neigung p (0 = zum Betrachter, 1 = flach auf dem Tisch), Drehung r, Wendung f (0 offen, PI verdeckt)
let ux = 1, uy = 0, uz = 0, vx = 0, vy = 1, vz = 0, nx = 0, ny = 0, nz = 1;
function axes(e) {
  const cf = Math.cos(e.f || 0), sf = Math.sin(e.f || 0), cr = Math.cos(e.r || 0), sr = Math.sin(e.r || 0);
  // Karte wenden (um die Längsachse), dann in der Ebene drehen
  ux = cf * cr; uy = cf * sr; uz = -sf; vx = -sr; vy = cr; vz = 0; nx = sf * cr; ny = sf * sr; nz = cf;
  if (e.tx || e.ty) {                                       // kleines Kippen beim Halten
    const c1 = Math.cos(e.tx || 0), s1 = Math.sin(e.tx || 0), c2 = Math.cos(e.ty || 0), s2 = Math.sin(e.ty || 0);
    let x = ux * c2 + uz * s2, z = -ux * s2 + uz * c2, y = uy; ux = x; uy = y * c1 - z * s1; uz = y * s1 + z * c1;
    x = vx * c2 + vz * s2; z = -vx * s2 + vz * c2; y = vy; vx = x; vy = y * c1 - z * s1; vz = y * s1 + z * c1;
    x = nx * c2 + nz * s2; z = -nx * s2 + nz * c2; y = ny; nx = x; ny = y * c1 - z * s1; nz = y * s1 + z * c1;
  }
  if (e.p) {
    const th = e.p * G.cam.tilt, c = Math.cos(th), s = Math.sin(th);
    let y = uy, z = uz; uy = y * c - z * s; uz = y * s + z * c;
    y = vy; z = vz; vy = y * c - z * s; vz = y * s + z * c;
    y = ny; z = nz; ny = y * c - z * s; nz = y * s + z * c;
  }
}

const SX = [-1, 1, -1, 1], SY = [-1, -1, 1, 1];
const TN = [0, 0, 1];                         // Normale der Tischplatte
// e: { x,y,z,p,r,f,w, bend, dim, lit, a, glow }, cell: Zelle der Vorderseite, back: Zelle der Rückseite
G.card = function (e, cell, back) {
  axes(e);
  const w = e.w, h = e.w * CH / CW, { cx, cy, P } = G.cam;
  const open = nx * (cx - e.x) + ny * (cy - e.y) + nz * (P - e.z) > 0;
  const c = open ? cell : back, s = 1 / PER, t = CH / AH, u0 = (c % PER) * s, v0 = Math.floor(c / PER) * t, sg = open ? 1 : -1;
  const Nx = nx * sg, Ny = ny * sg, Nz = nz * sg;
  const bend = e.bend || 0, seg = Math.abs(bend) > 0.6 ? 6 : 1, eu = 0.6 / AW, ev = 0.6 / AH;
  const lit = e.lit === undefined ? 1 - (e.p || 0) : e.lit, al = e.a === undefined ? 1 : e.a;
  for (let k = 0; k < seg; k++) {
    if (count >= MAXQ) return;
    const o = count * 4 * STRIDE;
    for (let j = 0; j < 4; j++) {
      const sx = SX[j], ly = (k + (SY[j] > 0 ? 1 : 0)) / seg * 2 - 1;
      const off = seg > 1 ? bend * (0.5 - ly * ly) : 0, sl = seg > 1 ? -4 * ly * bend / h : 0;
      NN[0] = Nx - vx * sl; NN[1] = Ny - vy * sl; NN[2] = Nz - vz * sl;
      const hx = sx * w / 2, hy = ly * h / 2, uu = (open ? sx : -sx) * 0.5 + 0.5, vv = ly * 0.5 + 0.5;
      vert(o + j * STRIDE, e.x + ux * hx + vx * hy + Nx * off, e.y + uy * hx + vy * hy + Ny * off, e.z + uz * hx + vz * hy + Nz * off,
        u0 + eu + uu * (s - 2 * eu), v0 + ev + vv * (t - 2 * ev), hx, hy, NN, e.dim || 0, lit, al, e.hot || 0, 0, w / 2, h / 2, 0);
    }
    count++;
  }
};
const NN = [0, 0, 1];
// Plakat aus dem zweiten Bogen. a2 ist die Deckkraft am unteren Rand (für Spiegelungen)
G.poster = function (e, k) {
  if (count >= MAXQ) return;
  axes(e);
  const w = e.w, h = e.w * Art.PH / Art.PW, { cx, cy, P } = G.cam, open = nx * (cx - e.x) + ny * (cy - e.y) + nz * (P - e.z) > 0;
  const su = Art.PW / SHEET, sv = Art.PH / SHEET, u0 = (k % 4) * su, v0 = Math.floor(k / 4) * sv, a1 = e.a === undefined ? 1 : e.a, a2 = e.a2 === undefined ? a1 : e.a2;
  const o = count * 4 * STRIDE;
  NN[0] = nx; NN[1] = ny; NN[2] = nz;
  for (let j = 0; j < 4; j++) {
    const sx = SX[j], sy = SY[j], hx = sx * w / 2, hy = sy * h / 2;
    vert(o + j * STRIDE, e.x + ux * hx + vx * hy, e.y + uy * hx + vy * hy, e.z + uz * hx + vz * hy,
      u0 + 0.001 + ((open ? sx : -sx) * 0.5 + 0.5) * (su - 0.002), v0 + 0.001 + ((e.flipY ? -sy : sy) * 0.5 + 0.5) * (sv - 0.002), hx, hy, NN, e.dim || 0, e.lit === undefined ? 1 : e.lit, sy < 0 ? a1 : a2, e.hot || 0, 6, w / 2, h / 2, 0);
  }
  count++;
};
// Eckpunkte der gerade gestellten Karte auf dem Bildschirm, für Fingertipps
G.corners = function (e, out) {
  axes(e);
  const w = e.w / 2, h = e.w * CH / CW / 2;
  for (let j = 0; j < 4; j++) { const q = G.screen(e.x + ux * SX[j] * w + vx * SY[j] * h, e.y + uy * SX[j] * w + vy * SY[j] * h, e.z + uz * SX[j] * w + vz * SY[j] * h); out[j * 2] = q[0]; out[j * 2 + 1] = q[1]; }
  return out;
};
// Schatten auf dem Tisch unter einer Karte in Höhe h
G.shadow = function (e, u0, v0, h, k) {
  if (count >= MAXQ) return;
  const L = G.lamp, f = h / Math.max(300, L.h - h), blur = 3 + h * 0.20, cm = G.cam;
  const u = u0 + (u0 - L.u) * f, v = v0 + (v0 - L.v) * f, w = e.w / 2 * Math.max(0.25, Math.abs(Math.cos(e.f || 0))) + 1, hh = e.w * CH / CW / 2 + 1;
  const cr = Math.cos(e.r || 0), sr = Math.sin(e.r || 0), g = blur * 1.1, o = count * 4 * STRIDE, al = (k === undefined ? 0.62 : k) / (1 + h * 0.012);
  for (let j = 0; j < 4; j++) {
    const a = SX[j] * (w + g), b = SY[j] * (hh + g), U = u + a * cr - b * sr, Vv = v - (a * sr + b * cr);
    vert(o + j * STRIDE, cm.cx + U, cm.y0 - Vv * cm.c - 0.2 * cm.s, -Vv * cm.s + 0.2 * cm.c, 0, 0, a, b, FRONT, 0, 0, al, 0, 1, w, hh, blur);
  }
  count++;
};
// Schatten und Leuchtrand für Karten in der Hand
G.under = function (e, dx, dy, blur, k, glow) {
  if (count >= MAXQ) return;
  axes(e);
  const w = e.w / 2, h = e.w * CH / CW / 2, g = glow ? blur * 3.2 : blur * 1.2, o = count * 4 * STRIDE;
  for (let j = 0; j < 4; j++) {
    const a = SX[j] * (w + g), b = SY[j] * (h + g), x = e.x + dx + ux * a + vx * b, y = e.y + dy + uy * a + vy * b, z = e.z + uz * a + vz * b - 1;
    if (glow) vert(o + j * STRIDE, x, y, z, 0, 0, a, b, FRONT, glow[0], glow[1], glow[2], k, 2, w, h, blur); else vert(o + j * STRIDE, x, y, z, 0, 0, a, b, FRONT, 0, 0, k, 0, 1, w, h, blur);
  }
  count++;
};
const uvU = [0, 0, 0, 0], uvV = [0, 0, 0, 0];
function cellUV(cell, round) {
  if (cell === undefined) { for (let j = 0; j < 4; j++) uvU[j] = uvV[j] = 0; return; }
  const u0 = (cell % PER) / PER, v0 = Math.floor(cell / PER) * CH / AH, q = CW / CH;
  for (let j = 0; j < 4; j++) { uvU[j] = u0 + (SX[j] * 0.499 + 0.5) / PER; uvV[j] = round ? v0 + (SY[j] * 0.499 + 0.5) * CW / AH : v0 + (0.5 + SY[j] * 0.499 * q) * CH / AH; }
}
// Freies Viereck zum Betrachter: Funke, Licht, Rauch, Zeichen
G.spot = function (x, y, z, r, col, a, kind, m1, cell, rot, ry) {
  if (count >= MAXQ) return;
  const c = Math.cos(rot || 0), s = Math.sin(rot || 0), R2 = ry || r, o = count * 4 * STRIDE;
  cellUV(cell);
  for (let j = 0; j < 4; j++) { const sx = SX[j], sy = SY[j]; vert(o + j * STRIDE, x + sx * r * c - sy * R2 * s, y + sx * r * s + sy * R2 * c, z, uvU[j], uvV[j], sx, sy, FRONT, col[0], col[1], col[2], a, kind, m1 || 0, 0, 0); }
  count++;
};
// Dasselbe flach auf dem Tisch
G.decal = function (u, v, h, r, col, a, kind, m1, cell, rot, ry) {
  if (count >= MAXQ) return;
  const c = Math.cos(rot || 0), s = Math.sin(rot || 0), R2 = ry || r, o = count * 4 * STRIDE, cm = G.cam;
  cellUV(cell);
  TN[1] = -cm.s; TN[2] = cm.c;
  for (let j = 0; j < 4; j++) { const sx = SX[j] * r, sy = SY[j] * R2, U = u + sx * c - sy * s, W2 = v - (sx * s + sy * c); vert(o + j * STRIDE, cm.cx + U, cm.y0 - W2 * cm.c - h * cm.s, -W2 * cm.s + h * cm.c, uvU[j], uvV[j], SX[j], SY[j], TN, col[0], col[1], col[2], a, kind, m1 || 0, 0, 0); }
  count++;
};
// Chip auf dem Tisch: ein paar Scheiben übereinander ergeben die Dicke
G.chip = function (u, v, h, r, color, a) {
  const cm = G.cam;
  TN[1] = -cm.s; TN[2] = cm.c;
  cellUV(CELL.chip + color, true);
  for (let k = 0; k < 4; k++) {
    if (count >= MAXQ) return;
    const o = count * 4 * STRIDE, H = h + k * r * 0.06, sh = k === 3 ? 1 : 0.5 + k * 0.04;
    for (let j = 0; j < 4; j++) { const U = u + SX[j] * r, W2 = v - SY[j] * r; vert(o + j * STRIDE, cm.cx + U, cm.y0 - W2 * cm.c - H * cm.s, -W2 * cm.s + H * cm.c, uvU[j], uvV[j], SX[j], SY[j], TN, sh, 0, a === undefined ? 1 : a, 0, 8, 0, 0, 0); }
    count++;
  }
};
// Strich auf dem Tisch von (u0, v0) nach (u1, v1), halbe Breite w
G.stroke = function (u0, v0, u1, v1, w, h, col, a) { const du = u1 - u0, dv = v1 - v0, l = Math.hypot(du, dv) || 1; G.decal((u0 + u1) / 2, (v0 + v1) / 2, h, l / 2 + w, col, a, 12, 0, undefined, -Math.atan2(dv, du), w); };
G.chipShadow = (u, v, r, a) => G.decal(u, v, 0.1, r * 1.5, [0, 0, 0], a || 0.55, 10, 1);
G.neonSign = function (x, y, z, w, a) {
  if (count >= MAXQ) return;
  const h = w * (G.signAspect || 0.3), o = count * 4 * STRIDE;
  for (let j = 0; j < 4; j++) vert(o + j * STRIDE, x + SX[j] * w / 2, y + SY[j] * h / 2, z, SX[j] * 0.5 + 0.5, SY[j] * 0.5 + 0.5, SX[j], SY[j], FRONT, 1, 1, 1, a, 9, 0, 0, 0);
  count++;
};

// ---------- Teilchen ----------
// { x,y,z, vx,vy,vz, g (Schwerkraft), d (Bremsung), r, gr (Wachstum), c, a, life, t, kind, m1, spin, cell }
G.emit = function (p) { if (G.parts.length < (G.lite ? 160 : 520)) { p.t = 0; G.parts.push(p); } };
function stepParts(dt) {
  const P = G.parts;
  let n = 0;
  for (const p of P) {
    p.t += dt;
    if (p.t >= p.life) continue;
    if (p.t < 0) { P[n++] = p; continue; }
    const d = Math.exp(-(p.d || 0) * dt);
    p.vx *= d; p.vy = p.vy * d + (p.g || 0) * dt; p.vz = (p.vz || 0) * d;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.sway) p.x += Math.sin(p.t * 5 + p.sway) * 26 * dt;
    p.r += (p.gr || 0) * dt;
    p.rot = (p.rot || 0) + (p.spin || 0) * dt;
    P[n++] = p;
  }
  P.length = n;
}
const FL = { p: 0, r: 0, f: 0, tx: 0 };
function drawParts() {
  for (const p of G.parts) {
    if (p.t < 0) continue;
    const q = p.t / p.life, a = (p.a === undefined ? 1 : p.a) * (p.fade === 'in' ? Math.sin(q * Math.PI) : Math.min(1, (1 - q) * (p.hold || 1.6)));
    if (p.kind === 5) {
      // Schnipsel trudeln in alle Richtungen
      if (count >= MAXQ) return;
      FL.r = p.rot; FL.f = p.rot * 1.7 + (p.sway || 0); FL.tx = p.rot * 1.3;
      axes(FL);
      NN[0] = nx; NN[1] = ny; NN[2] = nz;
      const w = p.r, h = p.r * (p.asp || 0.6), o = count * 4 * STRIDE;
      for (let j = 0; j < 4; j++) { const x = SX[j] * w, y = SY[j] * h; vert(o + j * STRIDE, p.x + ux * x + vx * y, p.y + uy * x + vy * y, p.z + uz * x + vz * y, 0, 0, SX[j], SY[j], NN, p.c[0], p.c[1], p.c[2], a, 5, 0, 0, 0); }
      count++;
    } else if (p.kind === 11) { const v = Math.hypot(p.vx, p.vy), l = Math.max(p.r, v * 0.035); G.spot(p.x, p.y, p.z, l, p.c, a, 11, 0, undefined, Math.atan2(p.vy, p.vx), p.r * 0.55); } else if (p.flat) G.decal(p.u, p.v, p.h || 1, p.r, p.c, a, p.kind, p.m1, p.cell, p.rot);
    else G.spot(p.x, p.y, p.z, p.r, p.c, a, p.kind, p.m1, p.cell, p.rot);
  }
}

// ---------- Bild ----------
G.kick = function (v) { G.lamp.w += v; };
G.frame = function (dt, draw) {
  if (!G.ok) return;
  G.time += dt;
  // Lampe pendelt, jeder Schlag auf den Tisch gibt ihr einen Schubs
  const L = G.lamp;
  L.w += (-L.a * 5.2 - L.w * 0.42) * dt;
  L.w += Math.sin(G.time * 0.47) * 0.0042 * dt * 60 * (G.lite ? 0 : 1);
  L.a += L.w * dt;
  for (let k = 0; k < 3; k++) { G.neon[k] += (G.neonTo[k] - G.neon[k]) * Math.min(1, dt * 5); G.tint[k] += (G.tintTo[k] - G.tint[k]) * Math.min(1, dt * 2.2); }
  G.dim += (G.dimTo - G.dim) * Math.min(1, dt * 7);
  G.shake *= Math.exp(-dt * 9);
  const sh = G.shake > 0.2 ? G.shake : 0;
  G.sx = sh ? Math.sin(G.time * 71) * sh : 0; G.sy = sh ? Math.cos(G.time * 63) * sh : 0;
  if (G.mode === 'table') { L.u = (L.u0 || 0) + Math.sin(L.a) * 420 * G.unit; L.v = L.v0 || 0; L.h = 620 * G.unit; [L.x, L.y, L.z] = G.world(L.u, L.v, L.h); }
  stepParts(dt);
  if (G.dirty) renderStatic();
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.disable(gl.BLEND);
  full(progB);
  const u = progB.u, c = G.cam;
  gl.uniform2f(u.u_size, G.W, G.H);
  gl.uniform1f(u.u_mode, G.mode === 'home' ? 0 : 1);
  gl.uniform1f(u.u_t, G.time);
  gl.uniform1f(u.u_flick, G.flick);
  gl.uniform1f(u.u_unit, G.unit);
  gl.uniform1f(u.u_dim, G.dim);
  gl.uniform3fv(u.u_tint, G.tint);
  gl.uniform4f(u.u_cam, c.cx + G.sx, c.cy + G.sy, c.P, c.y0 + G.sy);
  gl.uniform2f(u.u_rot, c.s, c.c);
  const p = G.pool || [0, 0, 1, 1];
  if (G.mode === 'table') gl.uniform4f(u.u_pool, L.u, L.v, p[2], p[3]); else gl.uniform4f(u.u_pool, p[0] + Math.sin(L.a) * 300 * G.unit, p[1], p[2], p[3]);
  const q = G.signAt || [0, 0, 1, 0];
  gl.uniform4f(u.u_sign, q[0], q[1], q[2], q[3]);
  gl.uniform3fv(u.u_neon, G.neon);
  { const a = G.candles[0], b = G.candles[1]; gl.uniform4f(u.u_c1, a[0], a[1], a[2], a[3]); gl.uniform4f(u.u_c2, b[0], b[1], b[2], b[3]); }
  bind(u.u_tex, 0, fbo.t);
  bind(u.u_smoke, 1, tex.smoke);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  count = 0;
  cmds.length = 0;
  if (draw) draw();
  drawParts();
  if (!count && !cmds.length) return;
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  if (count) { gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, count * 4 * STRIDE)); }
  gl.clear(gl.DEPTH_BUFFER_BIT);
  frameNo++;
  G.quads = count;
  let from = 0, fresh = true;
  const quads = (to) => {
    if (to <= from) return;
    gl.useProgram(progS.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    for (const [nm, n, off] of ATTR) { const loc = gl.getAttribLocation(progS.p, nm); if (loc >= 0) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, STRIDE * 4, off * 4); } }
    const w = progS.u;
    if (fresh) {
      fresh = false;
      gl.uniform3f(w.u_lamp, L.x, L.y, L.z);
      gl.uniform3f(w.u_eye, c.cx, c.cy, c.P);
      gl.uniform3fv(w.u_neon, G.neon);
      gl.uniform3f(w.u_warm, 1.0 * G.dim * G.tint[0], 0.95 * G.dim * G.tint[1], 0.85 * G.dim * G.tint[2]);
      gl.uniform1f(w.u_t, G.time);
      gl.uniform1f(w.u_flick, G.flick);
      gl.uniform1f(w.u_unit, G.unit);
    }
    bind(w.u_atlas, 0, tex.atlas);
    bind(w.u_post, 1, tex.posters);
    bind(w.u_neonT, 2, tex.neon);
    gl.drawElements(gl.TRIANGLES, (to - from) * 6, gl.UNSIGNED_SHORT, from * 12);
    from = to;
  };
  for (const o of cmds) { quads(o.at); G.drawSolid(o, frameNo); }
  quads(count);
};
// Reihenfolge der Zeichenbefehle: Körper liegen über allem, was vorher gezeichnet wurde
const cmds = [], ATTR = [['a_p', 4, 0], ['a_uv', 4, 4], ['a_n', 3, 8], ['a_w', 3, 11], ['a_c', 4, 14], ['a_m', 4, 18]];
let frameNo = 0;
G.solid = function (o) { o.at = count; cmds.push(o); };
})(globalThis.HZ);
