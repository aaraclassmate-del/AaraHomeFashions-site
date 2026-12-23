/* Cloth rendered on the GPU, no libraries.
   AaraCloth.curtain(canvas) -> velvet drapes for the intro
   AaraCloth.linen(canvas)   -> pillowcase and towel for the designer
   Both return null when WebGL is unavailable, and the page falls back to CSS. */
(() => {
  const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const NOISE = `
    precision highp float;
    float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){return noise(p)*.6+noise(p*2.1+7.)*.28+noise(p*4.3+3.)*.12;}
  `;

  const setup = (canvas, frag, opts) => {
    const gl = canvas.getContext('webgl', opts);
    if (!gl) return null;
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
      return s;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, NOISE + frag);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(prog, 0, 'a');
    gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0);
    const cache = {};
    const loc = (n) => (n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(prog, n)));
    return { gl, loc };
  };

  /* ---------------- Velvet curtain ---------------- */
  const CURTAIN = `
    uniform vec2 R; uniform float T,P,G,D;
    float ease(float x){x=clamp(x,0.,1.);return x*x*x*(x*(x*6.-15.)+10.);}
    // width of one drape at height y (0 top, 1 bottom); the hem trails behind the rail
    float span(float y){
      float lag=.26*y*y;
      float o=ease(P*(1.+.26)-lag);
      float gathered=max(.085,64.*D/R.x);
      return mix(.503,gathered,o)+.012*sin(o*3.1416)*sin(y*4.+T*2.);
    }
    float folds(float s,float y,float side){
      float n=clamp(R.x*.5/(74.*D),5.,13.);
      float sway=(.10*sin(T*.8+s*5.+side*2.)+.22*sin(P*3.1416)*sin(T*2.2+s*4.))*y;
      float ph=(s+.018*noise(vec2(s*6.+side*9.,y*1.3)))*n*6.2832+sway*2.;
      float drift=noise(vec2(s*n*.55+side*17.,y*.9));
      return sin(ph)+.32*sin(ph*2.+1.1+drift*2.6)+.26*sin(ph*.5+side*3.)+.22*drift;
    }
    vec4 drape(float d,float y,float side){
      float w=span(y);
      float shift=G*(w+.06);
      float s=(d+shift)/w;
      float yb=(1.-y)*R.y/D;                       // css px above the bottom edge
      if(s>1.){                                     // soft shadow the cloth throws into the room
        float k=(d+shift-w)*R.x/D;
        return vec4(0,0,0,.42*exp(-k/34.)*(1.-G));
      }
      float h=folds(s,y,side);
      float hem=yb+3.-3.5*h;                        // scalloped by the folds
      if(hem<0.) return vec4(0,0,0,.35*(1.-G));
      float e=.004,open=1.-(w-.085)/.42;
      float A=mix(15.,30.,open)*D;
      float hx=(folds(s+e,y,side)-folds(s-e,y,side))/(2.*e*w*R.x)*A;
      float hy=(folds(s,y+.01,side)-h)/(.01*R.y)*A;
      vec3 n=normalize(vec3(-hx*(side<.5?1.:-1.),hy,1.));
      vec3 l=normalize(vec3(side<.5?.45:-.45,.42,.72));
      float diff=max(dot(n,l),0.);
      float rim=pow(1.-n.z,1.5);                    // velvet glows where it turns away
      float ao=mix(.30,1.,smoothstep(-1.35,1.05,h));
      vec3 c=vec3(.030,.135,.075)*(.35+1.5*diff)*ao+vec3(.10,.34,.20)*rim*diff*.95;
      c+=vec3(.05,.12,.075)*pow(diff,6.)*ao;
      float grain=hash(floor(vec2(d*R.x,y*R.y)/max(D,1.)));
      c*=.90+.20*grain;
      // woven gold trim, then fringe
      float band=smoothstep(26.,27.,hem)*(1.-smoothstep(38.,39.,hem));
      float fringe=1.-smoothstep(25.,26.,hem);
      float thread=.5+.5*sin(s*w*R.x/D*1.9+h);
      float weave=.75+.25*sin((s*w*R.x/D+hem)*1.6);
      vec3 gold=vec3(.62,.50,.31)*(.30+1.0*diff)*ao;
      c=mix(c,gold*weave,band);
      if(fringe>.5){ if(thread<.22) c*=.45; else c=gold*(.55+.6*thread)*(.7+.3*hem/26.); }
      c*=mix(.38,1.,smoothstep(0.,.13,y));          // shade under the rail
      c*=mix(1.,.72,smoothstep(.55,1.,y));
      c*=1.-.45*smoothstep(.95,1.,s)*(1.-open);     // seam where the drapes meet
      return vec4(c,1.);
    }
    void main(){
      vec2 uv=vec2(gl_FragCoord.x/R.x,1.-gl_FragCoord.y/R.y);
      vec4 L=drape(uv.x,uv.y,0.),Q=drape(1.-uv.x,uv.y,1.);
      vec4 c=Q.a>.99?Q:(L.a>.99?L:vec4(0,0,0,max(L.a,Q.a)));
      if(c.a<.99) c.a=max(c.a,.55*(1.-ease(P*1.1)));  // house lights come up
      gl_FragColor=vec4(pow(c.rgb,vec3(.72))*step(.99,c.a),c.a);
    }`;

  const curtain = (canvas) => {
    const ctx = setup(canvas, CURTAIN, { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!ctx) return null;
    const { gl, loc } = ctx;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const size = () => {
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    size();
    window.addEventListener('resize', size);
    // on a slow GPU, draw fewer pixels rather than fewer frames
    let frames = 0, first = 0;
    const draw = (time, open, gone) => {
      if (frames === 0) first = time;
      if (++frames === 12) {
        if ((time - first) / 11 > 0.026 && dpr > 0.6) { dpr = Math.max(0.6, dpr * 0.6); size(); }
        frames = 0;
      }
      gl.uniform2f(loc('R'), canvas.width, canvas.height);
      gl.uniform1f(loc('T'), time);
      gl.uniform1f(loc('P'), open);
      gl.uniform1f(loc('G'), gone);
      gl.uniform1f(loc('D'), dpr);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    return {
      draw,
      destroy() { window.removeEventListener('resize', size); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
    };
  };

  /* ---------------- Pillowcase and towel ---------------- */
  const LINEN = `
    uniform vec2 R; uniform vec2 M; uniform vec3 cloth,trim,ink; uniform float weave,hasTrim,hasText,px;
    uniform sampler2D mono;
    vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
    float text(vec2 q){ // q in -1..1 across the lettering box
      if(hasText<.5||abs(q.x)>1.||abs(q.y)>1.) return 0.;
      return texture2D(mono,q*.5+.5).r;
    }
    vec2 pq(vec2 p){ return rot(p-vec2(.0,.155),.055)/vec2(.455,.265); }
    vec2 puv(vec2 q){ // the sides of a filled pillow pull in between its corners
      return vec2(q.x/(1.-.055*(1.-q.y*q.y)),q.y/(1.-.115*(1.-q.x*q.x)));
    }
    float monoP(vec2 q){return text((q-vec2(0.,-.02))/vec2(.40,.36));}
    float pillowH(vec2 p){
      vec2 q=pq(p),u=puv(q);
      float b=max((1.-u.x*u.x)*(1.-u.y*u.y),0.);
      float h=.150*pow(b,.40);
      float edge=max(abs(u.x),abs(u.y));
      // creases run in from the corners, puckers sit along the seam
      vec2 c=vec2(1.)-abs(q); float r=length(c*vec2(1.5,1.));
      float ang=atan(c.y,c.x*1.5);
      float sg=q.x*q.y>0.?1.:4.; sg+=q.x>0.?2.:0.;
      h+=.0075*sin(ang*13.+sg*2.+4.*noise(vec2(r*4.,sg)))*exp(-r*2.3)*smoothstep(0.,.18,r)*smoothstep(0.,.35,abs(q.x))*smoothstep(0.,.35,abs(q.y));
      float ex=smoothstep(.60,.94,abs(u.x))*(1.-smoothstep(.60,.94,abs(u.y))),ey=smoothstep(.60,.94,abs(u.y))*(1.-smoothstep(.60,.94,abs(u.x)));
      h+=.0045*ex*(noise(vec2(q.y*20.,q.x>0.?11.:23.))-.5)+.0045*ey*(noise(vec2(q.x*34.,q.y>0.?37.:51.))-.5);
      h+=.012*(fbm(q*vec2(2.4,1.7)+3.)-.5)*(1.-edge*edge*.5);
      if(weave<.5){ // pressed percale keeps faint iron folds: one down, two across
        float f1=exp(-pow((q.x-.02)*46.,2.)),f2=exp(-pow((q.y-.36)*30.,2.))+exp(-pow((q.y+.36)*30.,2.));
        h+=.0022*(f1+.8*f2)*(1.-smoothstep(.70,.95,edge));
      }
      h+=.0014*monoP(q);
      return h;
    }
    vec2 tq(vec2 p){ return rot(p-vec2(.11,-.235),-.045)/vec2(.335,.150); }
    float box(vec2 q,float r){vec2 a=abs(q*vec2(.335,.150))-vec2(.335,.150)+r;return length(max(a,0.))+min(max(a.x,a.y),0.)-r;}
    float monoT(vec2 q){return text((q-vec2(.18,-.04))/vec2(.34,.48));}
    float band(vec2 q){return 1.-smoothstep(.075,.092,abs(q.x+.66));}
    float towelH(vec2 p,vec2 q){
      float d=-box(q,.020);
      float k=clamp(d/.026,0.,1.); float h=.020*sqrt(k*(2.-k));
      float loops=noise(p*vec2(300.,260.))*.6+noise(p*520.)*.4;
      h+=mix(.0021*loops+.0065*fbm(p*9.),.0065*fbm(p*9.)-.0016,band(q));
      h+=.0018*monoT(q);
      return h;
    }
    vec3 lit(vec3 base,vec3 n,float spec,float gloss,float ao){
      vec3 l=normalize(vec3(-.55+M.x*.6,.58+M.y*.5,.66));
      vec3 v=vec3(0,0,1),hv=normalize(l+v);
      float d=dot(n,l);
      float wrap=max((d+.35)/1.35,0.);
      vec3 sh=mix(vec3(.42,.49,.49),vec3(1.05,1.03,.995),smoothstep(.28,.93,wrap));
      return base*sh*ao+vec3(1.,.97,.90)*spec*pow(max(dot(n,hv),0.),gloss);
    }
    void main(){
      float m=min(R.x,R.y);
      vec2 p=(gl_FragCoord.xy-.5*R)/m;
      p*=1.06; p.y-=.015;
      // backdrop: a plain wall in the brand's deep green
      vec2 lp=vec2(-.25+M.x*.2,.32+M.y*.15);
      vec3 col=vec3(.052,.170,.105)*(1.28-.85*length(p-lp));
      col*=.97+.06*hash(gl_FragCoord.xy);
      vec2 off=vec2(.030-M.x*.02,-.040-M.y*.015);
      // shadows on the wall
      vec2 sq=puv(pq(p-off)); float se=max(abs(sq.x),abs(sq.y));
      col*=1.-.62*(1.-smoothstep(.80,1.13,se));
      float ts=box(tq(p-off*.7-vec2(.006,-.034)),.020);
      col*=1.-.55*(1.-smoothstep(-.03,.035,ts));

      // pillowcase
      vec2 q=pq(p),u=puv(q); float edge=max(abs(u.x),abs(u.y));
      float e=.0022;
      float cover=1.-smoothstep(1.-px*3.,1.+px*3.,edge);
      if(cover>0.){
        float h=pillowH(p);
        vec3 n=normalize(vec3(h-pillowH(p+vec2(e,0)),h-pillowH(p+vec2(0,e)),e*1.15));
        // sheen comes from the weave
        float s=.0,g=9.; vec3 b=cloth;
        float fine=.5+.5*sin(q.x*520.)*sin(q.y*300.);
        if(weave<.5){ b*=.955+.03*fine; }
        else if(weave<1.5){ b*=.80; s=.50; g=11.; }
        else if(weave<2.5){ float st=step(.5,fract(q.x*8.5+.25)); s=mix(.03,.24,st);g=mix(9.,20.,st);b*=mix(.945,1.02,st); }
        else { vec2 k=abs(fract(rot(q*vec2(11.,6.4),.7854))-.5); float f=step(k.x,.20)*step(k.y,.20); s=mix(.05,.24,f);g=18.;b*=mix(.955,1.03,f); }
        float pipe=smoothstep(.962,.968,edge);
        float seam=smoothstep(.948,.956,edge)*(1.-pipe);
        vec3 c=lit(b,n,s,g,1.-.42*seam);
        if(pipe>0.){
          float t=(edge-.982)/.018;
          vec2 dir=abs(u.x)>abs(u.y)?vec2(sign(u.x),0.):vec2(0.,sign(u.y));
          vec3 pn=normalize(vec3(dir*t*1.2,1.));
          c=mix(c,lit(hasTrim>.5?trim:cloth*.97,pn,.10,14.,.92),pipe);
        }
        float a=monoP(q);
        float stitch=.88+.16*sin((p.x+p.y*.55)*900.);
        c*=1.-.28*smoothstep(.0,.5,monoP(q+vec2(-.008,.016)))*(1.-smoothstep(.3,.6,a));
        c=mix(c,lit(ink,n,.16,10.,1.)*stitch,smoothstep(.35,.6,a));
        c*=1.-.50*(1.-smoothstep(-.045,.030,ts));    // shade from the towel in front
        col=mix(col,c,cover);
      }
      // folded towel: three folds stacked
      for(int i=0;i<3;i++){
        float dn=2.-float(i); vec2 o=vec2(.004*dn*(i==0?-1.:1.),-.024*dn);
        vec2 tp=p-o,t=tq(tp); float d=box(t,.020);
        float cv=1.-smoothstep(-px*.7,px*.7,d);
        if(cv>0.){
          float h=towelH(tp,t);
          vec3 n=normalize(vec3(h-towelH(tp+vec2(e,0),tq(tp+vec2(e,0))),h-towelH(tp+vec2(0,e),tq(tp+vec2(0,e))),e*1.5));
          float bd=band(t);
          vec3 b=cloth*mix(.92+.12*noise(tp*vec2(300.,260.)),1.,bd);
          float line=bd*step(abs(abs(t.x+.66)-.045),.017);
          b=mix(b,hasTrim>.5?trim:cloth*.86,line);
          vec3 c=lit(b,n,bd*.08,12.,1.);
          if(i<2) c*=mix(.38,1.,smoothstep(.0,.020,box(tq(p-o+vec2(0.,-.024)),.020)));
          if(i==2){
            float a=monoT(t);
            float stitch=.88+.16*sin((tp.x+tp.y*.55)*900.);
            c=mix(c,lit(ink,n,.12,10.,1.)*stitch,smoothstep(.35,.6,a));
          }
          col=mix(col,c,cv);
        }
      }
      gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(.86)),1.);
    }`;

  const linen = (canvas) => {
    const ctx = setup(canvas, LINEN, { alpha: false, antialias: false });
    if (!ctx) return null;
    const { gl, loc } = ctx;
    const label = document.createElement('canvas');
    label.width = 512; label.height = 256;
    const pen = label.getContext('2d');
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]
      .forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));

    const setText = (str) => {
      pen.fillStyle = '#000'; pen.fillRect(0, 0, 512, 256);
      pen.fillStyle = '#fff'; pen.textAlign = 'center'; pen.textBaseline = 'alphabetic';
      let fs = 210;
      do { pen.font = `${fs}px "Young Serif", Georgia, serif`; fs -= 6; } while (pen.measureText(str).width > 470 && fs > 40);
      const box = pen.measureText(str);
      pen.fillText(str, 256, 128 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, label);
    };
    // authored as sRGB hex, lit in an approximately linear space
    const rgb = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 1.16);

    const draw = (s, mx = 0, my = 0) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      gl.uniform2f(loc('R'), w, h);
      gl.uniform2f(loc('M'), mx, my);
      gl.uniform1f(loc('px'), 1 / Math.min(w, h));
      gl.uniform3fv(loc('cloth'), rgb(s.cloth));
      gl.uniform3fv(loc('trim'), rgb(s.trim || s.cloth));
      gl.uniform3fv(loc('ink'), rgb(s.ink));
      gl.uniform1f(loc('weave'), s.weave);
      gl.uniform1f(loc('hasTrim'), s.trim ? 1 : 0);
      gl.uniform1f(loc('hasText'), s.text ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    return { draw, setText };
  };

  window.AaraCloth = { curtain, linen };
})();
