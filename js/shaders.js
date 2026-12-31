// All drawing on the graphics card. Light is computed linearly and turned into screen colours in the last step.
const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
`;
const NOISE = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 hash2(vec2 p){ float n=hash(p); return vec2(n,hash(p+n+7.1)); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+17.3; a*=.5; } return s; }
`;
export const QUAD = HEAD + `out vec2 uv; void main(){ uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(uv*2.-1.,0.,1.); }`;

/** Night sky with a glow above the town. */
export const SKY = HEAD + NOISE + `
in vec2 uv; out vec4 o; uniform float asp,water; uniform vec3 flash;
void main(){
  float h=max(0.,(uv.y-water)/(1.-water)), x=(uv.x-.5)*asp;
  vec3 c=mix(vec3(.014,.021,.054),vec3(.0018,.0036,.0135),smoothstep(0.,.95,h));
  c+=vec3(.085,.043,.026)*exp(-h*7.5)*(.75+.5*noise(vec2(x*3.,1.)));
  float cl=fbm(vec2(x*2.2,uv.y*6.)+3.);
  c+=vec3(.010,.011,.019)*smoothstep(.45,.8,cl)*(1.-h*.8);
  vec2 g=vec2(x,uv.y)*150.; vec2 id=floor(g), r=hash2(id);
  float faint=step(.965,r.x)*smoothstep(.34,0.,length(fract(g)-.5-(r.yx-.5)*.4))*smoothstep(.12,.55,h);
  c+=faint*vec3(.18,.21,.28)*r.y;
  c+=flash*(.012+.075*smoothstep(.45,.8,cl))*(1.-.5*h);
  o=vec4(c,1.);
}`;

/** Bright stars. */
export const STAR_V = HEAD + `
layout(location=0) in vec4 a; uniform float asp,water,H,t,zoom; out vec3 col;
void main(){ float y=water+(1.-water)*a.y/zoom, x=a.x/zoom*(1.-water);
  gl_Position=vec4(x*2./asp,y*2.-1.,0.,1.); float b=min(a.z,2.4);
  gl_PointSize=max(3.,H*.0105*sqrt(b)); float tw=.82+.18*sin(t*(2.+fract(a.z*77.)*3.)+a.x*9.);
  col=mix(vec3(.72,.84,1.25),vec3(1.35,.86,.55),clamp(a.w*.55+.1,0.,1.))*(.35+b)*tw*smoothstep(3.,16.,a.y)*1.5; }`;
export const DOT_F = HEAD + `in vec3 col; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; o=vec4(col*(exp(-d*d*9.)+.10*exp(-d*3.))*smoothstep(1.,.7,d),1.); }`;

/** Fireworks: every spark is computed from its age, so nothing has to be remembered. */
export const FIRE_V = HEAD + `
layout(location=0) in vec4 a; uniform float asp,H,age,rise,size,seed,life; uniform vec2 at; uniform vec3 c1,c2; uniform int kind; out vec3 col;
void main(){
  float k=a.w, t=age-k*(kind==2?.42:kind==3?.10:.30); vec2 p; float s=1., b;
  if(age<0.){ // The rocket on its way up.
    float u=1.+(age-k*.30)/rise; float v=1.-(1.-u)*(1.-u);
    p=vec2(at.x+sin(u*9.+seed)*.004,mix(.36,at.y,v)); b=(u>0.&&a.x*a.x+a.y*a.y<.12)?(1.-k)*(1.-k)*.5:0.; p.x+=a.x*.004*k; col=vec3(1.,.72,.38)*b; s=.55;
  } else {
    float drag=kind==2?1.5:2.6, e=1.-exp(-drag*max(t,0.));
    vec2 d=a.xy; float w=fract(a.z*57.3+seed);
    if(kind!=3) d*=.80+.24*w;
    p=at+d*size*e+vec2(0.,-1.)*max(t,0.)*max(t,0.)*(kind==2?.021:kind==3?.006:.017);
    b=t<0.?0.:pow(1.-k,1.6)*exp(-age*(kind==2?.85:kind==3?.55:1.25))*smoothstep(life,life*.72,age);
    float cr=smoothstep(life*.35,life*.8,age); b*=mix(1.,step(.45,fract(sin(dot(vec2(floor(age*26.),a.z*91.),vec2(12.98,78.23)))*4375.5))*1.7,cr);
    col=mix(vec3(1.5,1.35,1.1),kind==2?vec3(1.2,.72,.28):mix(c1,c2,kind==3?0.:smoothstep(.25,1.,age)),smoothstep(0.,.22,age+k*.2))*b*(kind==3?1.15:1.45);
    s=kind==3?.85:1.; }
  gl_Position=vec4(p.x*2./asp,p.y*2.-1.,0.,1.); gl_PointSize=max(2.,H*.0072*s*(1.-.45*k));
  if(b<=.003) gl_Position=vec4(9.);
}`;

/** The painted town on top of the sky. */
export const TOWN = HEAD + NOISE + `
in vec2 uv; out vec4 o; uniform sampler2D pic; uniform float t,H; uniform vec3 flash;
void main(){ vec4 p=texture(pic,uv); vec3 c=pow(p.rgb/max(p.a,.001),vec3(2.2)); float l=max(c.r,max(c.g,c.b)), lamp=smoothstep(.42,.72,l);
  float tw=.86+.14*sin(t*(1.+3.*hash(floor(uv*H*.11)))+40.*hash(floor(uv*H*.11)+3.));
  o=vec4((c*(1.-lamp)*(.8+flash*1.8)+c*lamp*2.3*tw)*p.a,p.a); }`;

/** Water with reflections, near roofs and falling snow. */
export const VIEW = HEAD + NOISE + `
in vec2 uv; out vec4 o; uniform sampler2D back,near; uniform float t,asp,water,H; uniform vec3 flash;
float snow(vec2 p,float s,float v,float w){ p*=s; p.y+=t*v; p.x+=sin(p.y*.35+s)*.5+t*w; vec2 i=floor(p),f=fract(p)-.5,r=hash2(i+s); vec2 d=f-(r-.5)*.42; d.x-=.10*sin(t*1.3+r.x*40.); return step(w>0.?.70:.76,r.y)*smoothstep(.08+.09*r.x,.01,length(d)); }
void main(){
  vec3 c; float x=(uv.x-.5)*asp;
  if(uv.y>water) c=texture(back,uv).rgb;
  else {
    float d=water-uv.y, z=d/(d+.05);
    vec2 q=vec2(x*9./(d*5.+.12),4.2/(d+.055)); float n=noise(q+vec2(t*.25,t*.8))-.5+.5*(noise(q*2.3-vec2(t*.3,-t*1.1))-.5);
    vec3 s=vec3(0.); for(int i=0;i<7;i++){ float k=(float(i)-3.)/3.; s+=texture(back,vec2(uv.x+n*.010*z+k*.0011,min(.995,water+d*1.12+n*.055*z+k*.016*z+.001))).rgb; }
    c=s/7.*mix(vec3(.62,.68,.8),vec3(.34,.42,.55),smoothstep(0.,.25,d))+vec3(.002,.004,.009);
    c+=vec3(.03,.035,.05)*smoothstep(.006,0.,d);
  }
  c+=vec3(.022,.019,.022)*exp(-abs(uv.y-water)*26.);
  float far=snow(vec2(x,uv.y),46.,1.6,.25)+snow(vec2(x+3.,uv.y),30.,1.5,-.2)*.8;
  c+=far*vec3(.034,.039,.052);
  vec4 p=texture(near,uv); vec3 b=pow(p.rgb/max(p.a,.001),vec3(2.2)); float l=max(b.r,max(b.g,b.b)), warm=smoothstep(.12,.42,(b.r-b.b)/max(l,.01)), cold=smoothstep(.55,.25,l), lamp=smoothstep(.45,.75,l)*max(warm,step(.35,length(b-dot(b,vec3(.333)))));
  b=mix(b*vec3(.215,.255,.36)*(1.+flash*2.6),b*1.9,lamp);
  c=mix(c,b,p.a);
  c+=snow(vec2(x,uv.y),15.,1.25,.18)*vec3(.085,.095,.125)+snow(vec2(x+9.,uv.y),8.5,1.05,-.12)*vec3(.055,.062,.080);
  o=vec4(c,1.);
}`;

/** Soft blur, half size down and up again. */
export const DOWN = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D src; uniform vec2 px; void main(){ vec3 s=texture(src,uv).rgb*4.; s+=texture(src,uv+px).rgb+texture(src,uv-px).rgb+texture(src,uv+vec2(px.x,-px.y)).rgb+texture(src,uv+vec2(-px.x,px.y)).rgb; o=vec4(s/8.,1.); }`;
export const UP = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D src; uniform vec2 px; void main(){ vec3 s=(texture(src,uv+vec2(-2.,0.)*px)+texture(src,uv+vec2(2.,0.)*px)+texture(src,uv+vec2(0.,2.)*px)+texture(src,uv+vec2(0.,-2.)*px)).rgb+2.*(texture(src,uv+px)+texture(src,uv-px)+texture(src,uv+vec2(px.x,-px.y))+texture(src,uv+vec2(-px.x,px.y))).rgb; o=vec4(s/12.,1.); }`;

/** A stroke segment with round ends, written into the wetness map. */
export const LINE_V = HEAD + `uniform vec2 a,b,view; uniform float r; out vec2 p; void main(){ vec2 d=b-a; float l=length(d); d=l>.001?d/l:vec2(1.,0.); vec2 n=vec2(-d.y,d.x), c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); p=mix(a-d*(r+1.),b+d*(r+1.),c.x)+n*(c.y*2.-1.)*(r+1.); gl_Position=vec4(p.x/view.x*2.-1.,1.-p.y/view.y*2.,0.,1.); }`;
export const LINE_F = HEAD + NOISE + `in vec2 p; out vec4 o; uniform vec2 a,b; uniform float r,soft; uniform vec4 ch; void main(){ vec2 d=b-a; float u=clamp(dot(p-a,d)/max(dot(d,d),.0001),0.,1.), q=length(p-a-d*u); q+=(noise(p*1.6/r)-.5)*r*.16+(noise(p*.13)-.5)*1.6; o=ch*(1.-smoothstep(r*soft,r,q)); }`;
export const FADE = HEAD + `out vec4 o; uniform float v; void main(){ o=vec4(v); }`;

/** Tiny beads of condensation. Painted once: slope in rg, density in b, bead in a. */
export const DEW = HEAD + NOISE + `
in vec2 uv; out vec4 o; uniform vec2 view;
vec4 beads(vec2 p,float s,float keep){ p/=s; vec2 i=floor(p); vec4 best=vec4(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 c=i+vec2(x,y), r=hash2(c+s*3.7); if(hash(c+9.1)>keep) continue; vec2 d=p-c-r; float R=.22+.34*hash(c+4.4), q=length(d*vec2(1.,.92))/R; if(q<1.){ float h=sqrt(1.-q*q); if(h>best.z) best=vec4(d/R,h,smoothstep(1.,.8,q)); } } return best; }
void main(){ vec2 p=uv*view; vec4 a=beads(p,2.3,.7), b=beads(p+40.,4.6,.30), c=beads(p+90.,9.,.045); vec4 m=c.w>.0?c:b.w>.0?b:a*vec4(1.,1.,1.,.6);
  float dens=.62+.38*fbm(p/170.)+.10*(noise(p/9.)-.5); o=vec4(m.xy*.5+.5,dens,m.w); }`;

/** The pane itself: sharp view where it was wiped, glowing mist elsewhere. */
export const PANE = HEAD + NOISE + `
in vec2 uv; out vec4 o; uniform sampler2D view,mist,glow,wet,dew; uniform vec2 px,size; uniform float edge,t,open; uniform vec3 flash;
float clearAt(vec2 u){ vec4 w=texture(wet,u); return max(max(w.r,w.g),w.b); }
void main(){
  vec4 w=texture(wet,uv), d=texture(dew,uv); vec2 e=px*1.6;
  vec2 g=vec2(clearAt(uv+vec2(e.x,0.))-clearAt(uv-vec2(e.x,0.)),clearAt(uv+vec2(0.,e.y))-clearAt(uv-vec2(0.,e.y)));
  float c=smoothstep(.08,.85,max(max(w.r,w.g),w.b)), fog=(1.-c)*open;
  vec2 bead=(d.rg*2.-1.)*d.a, bend=g*px*-13.;
  vec3 sharp=texture(view,uv+bend).rgb+texture(glow,uv).rgb*.16;
  vec3 m=texture(mist,uv).rgb, gl=texture(glow,uv+bead*vec2(.05,.05)).rgb;
  float cold=.5+.5*uv.y;
  vec3 veil=mix(vec3(.078,.074,.082),vec3(.046,.058,.084),cold)*d.b*1.12+flash*.045*d.b;
  vec3 mistc=m*1.25+veil;
  mistc=mix(mistc,gl*1.5+veil*(.72+.42*bead.y),d.a*.40);
  mistc+=pow(max(0.,dot(normalize(vec3(bead,.75)),normalize(vec3(-.45,.65,.6)))),26.)*d.a*.040;
  // Wiped glass keeps a thin film and faint streaks along the hand.
  float film=.035+.05*smoothstep(.5,.85,noise(vec2(uv.x*size.x*.06+uv.y*9.,uv.y*size.y*.018)))*w.b;
  sharp=mix(sharp,m+veil,film*open);
  vec3 col=mix(sharp,mistc,fog);
  // Water pushed to the rim of a stroke catches the light.
  float rim=c*(1.-c)*4.; col*=1.-.30*rim*open; col+=max(0.,dot(g,vec2(.55,-.75)))*rim*vec3(.15,.17,.21)*open;
  // Window frame.
  vec2 q=uv*size; float in_=min(min(q.x,size.x-q.x),min(q.y,size.y-q.y)); 
  col*=mix(1.,smoothstep(-edge*.2,edge*3.4,in_-edge),.55);
  if(in_<edge){ bool side=min(q.x,size.x-q.x)<min(q.y,size.y-q.y); vec2 s=side?q.yx:q; float gr=fbm(vec2(s.x*.012,s.y*.35))*.7+.3*noise(vec2(s.x*.05,s.y*1.6)); float k=in_/edge; vec3 wood=mix(vec3(.030,.017,.011),vec3(.088,.050,.028),gr)*(.55+.6*smoothstep(0.,.5,k)-.55*smoothstep(.82,1.,k)); wood+=vec3(.12,.075,.04)*smoothstep(.10,0.,abs(k-.72))*.35; col=wood+m*.05; }
  col*=1.12; col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);
  col=pow(clamp(col,0.,1.),vec3(1./2.2));
  col+=(hash(uv*size+fract(t)*61.)-.5)*.018;
  o=vec4(col,1.);
}`;

/** Drops that hang on the glass and run down. Each one shows the view upside down. */
export const DROP_V = HEAD + `layout(location=0) in vec4 a; uniform vec2 size; out vec2 mid; out float R,tall; void main(){ mid=vec2(a.x/size.x,1.-a.y/size.y); R=a.z; tall=a.w; gl_Position=vec4(mid*2.-1.,0.,1.); gl_PointSize=a.z*2.*max(1.,a.w)+2.; }`;
export const DROP_F = HEAD + `in vec2 mid; in float R,tall; out vec4 o; uniform sampler2D glow; uniform vec2 size;
void main(){ vec2 p=(gl_PointCoord*2.-1.)*max(1.,tall); p.y=-p.y; p.x*=1.+.32*smoothstep(-.2,1.,p.y/max(1.,tall)); p.y/=tall; float q=length(p); if(q>1.) discard; float h=sqrt(1.-q*q); vec3 n=vec3(p,h);
  vec3 c=texture(glow,clamp(mid-p*vec2(.12*size.y/size.x,.14),.01,.99)).rgb*1.25+.012;
  c*=mix(.35,1.1,smoothstep(1.,.55,q)); c+=pow(max(0.,dot(n,normalize(vec3(-.5,.6,.65)))),40.)*.9; c+=vec3(.05,.06,.08)*smoothstep(.3,-.9,p.y)*h;
  c*=1.12; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.)*smoothstep(1.,.86,q); }`;
