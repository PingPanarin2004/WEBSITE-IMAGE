import * as T from '../vendor/three/three.module.min.js';
import {fallbackCity} from './city.js';

export function initCity(host,explode,rotate){
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:innerWidth>800});
  if(!context)return fallbackCity(host,explode,rotate);
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  host.append(canvas);
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(34,1,.1,550);
  scene.fog=new T.FogExp2(0xcedfea,.004);
  const sun=new T.DirectionalLight(0xffedcf,2.8);
  sun.position.set(-40,54,22);
  const sky=new T.HemisphereLight(0xe0f2ff,0x81796f,1.6);
  scene.add(sun,sky);
  // A panoramic sky with a bright strip of horizon reflected in the glazing.
  const env=document.createElement('canvas');
  env.width=512;env.height=256;
  const c=env.getContext('2d'), gradient=c.createLinearGradient(0,0,0,256);
  ['#316897','#a5d6fa','#fff6dc','#45637b','#172537'].forEach((v,i)=>gradient.addColorStop(i/4,v));
  c.fillStyle=gradient;c.fillRect(0,0,512,256);
  let seed=231;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<55;i++){
    c.fillStyle=i%3?'#304153':'#687b86';
    c.fillRect(random()*512,118+random()*25,5+random()*20,60);
  }
  const panorama=new T.CanvasTexture(env);
  panorama.colorSpace=T.SRGBColorSpace;
  panorama.mapping=T.EquirectangularReflectionMapping;
  scene.environment=panorama;
  const standard=options=>new T.MeshStandardMaterial(options);
  // One atmosphere for the sky, the distant buildings and reflections.
  const uniforms={dusk:{value:0}};
  const atmosphere=`
    uniform float dusk;
    float hash(vec2 p){return fract(sin(dot(p,vec2(41.37,73.51)))*13758.5453);}
    float noise(vec2 p){
      vec2 f=fract(p),i=floor(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    vec3 skyColor(vec3 ray){
      float high=smoothstep(-.09,.46,ray.y);
      vec3 horizon=mix(vec3(.94,.91,.84),vec3(.91,.48,.28),dusk);
      vec3 zenith=mix(vec3(.21,.50,.75),vec3(.025,.066,.16),dusk);
      vec3 col=mix(horizon,zenith,pow(high,.68));
      vec2 p=vec2(ray.x-ray.z*.62,ray.y*4.)*4.;
      float haze=noise(p)*.54+noise(p*2.3)*.27+noise(p*5.)*.13+noise(p*12.)*.06;
      col=mix(col,horizon,smoothstep(.42,.79,haze)*.41);
      float sun=max(0.,dot(ray,normalize(vec3(.87,.12,.49))));
      return col+vec3(1.,.67,.32)*(pow(sun,60.)*.4+pow(sun,1000.)*.7);
    }
  `;
  const dome=new T.Mesh(new T.SphereGeometry(390,32,16),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;void main(){
      ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:atmosphere+`varying vec3 ray;void main(){
      gl_FragColor=vec4(skyColor(normalize(ray)),1.);
    }`
  }));
  dome.renderOrder=-1;scene.add(dome);
  function curtainWall(distant){
    return new T.ShaderMaterial({
      uniforms,defines:{DISTANT:distant?1:0},
      vertexShader:`varying vec3 world,n,local;
        void main(){
          vec4 pos=instanceMatrix*vec4(position,1.);
          local=pos.xyz;world=(modelMatrix*pos).xyz;
          n=normalize(mat3(modelMatrix)*normal);
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader:atmosphere+`
      varying vec3 world,n,local;
      void main(){
        vec3 eye=normalize(cameraPosition-world);
        vec2 grid=vec2(local.x+local.z,local.y);
        #if DISTANT
          grid*=vec2(1.38,.85);
        #else
          grid*=vec2(2.,.5);
        #endif
        vec2 cell=floor(grid),q=fract(grid);
        float room=hash(floor(cell/vec2(4.,1.)));
        float pane=hash(cell);
        vec3 r=reflect(-eye,n);
        r.y+=(pane-.5)*.013;
        vec3 reflection=skyColor(r);
        float az=atan(r.x,r.z)*18.;
        float roof=hash(vec2(floor(az),.1))*.21-.09;
        float silhouette=1.-smoothstep(roof-.008,roof+.008,r.y);
        reflection=mix(reflection,vec3(.09,.15,.21)+.11*pane,silhouette*.82);
        float face=.58+.42*abs(n.z);
        vec3 glass=reflection*vec3(.68,.85,.96)*face*(.87+.15*pane);
        glass+=vec3(.028,.038,.056)*room;
        float on=smoothstep(.95-dusk*.43,1.-dusk*.43,room);
        vec3 lamp=mix(vec3(1.,.68,.34),vec3(.98,.92,.77),hash(cell+7.));
        float blind=step(.76,pane)*step(.4,q.y);
        float light=on*(.24+.38*pane+.29*step(.82,q.y))*(1.-blind*.7);
        float frame=smoothstep(0.,max(.045,fwidth(grid.x)*.56),min(q.x,1.-q.x));
        float band=smoothstep(.14,.23,q.y)*(1.-smoothstep(.93,1.,q.y));
        vec3 color=mix(glass*.43,glass+lamp*light,frame*band);
        #if DISTANT
          float fog=smoothstep(140.,245.,distance(world,cameraPosition));
          color=mix(color,skyColor(-eye)*.72,.42+.54*fog);
        #endif
        gl_FragColor=vec4(color,1.);
      }`
    });
  }
  const glass=curtainWall(false);
  const trim=standard({metalness:.64,roughness:.25});
  const bronze=new T.MeshBasicMaterial({color:0xffcd89});
  const line=new T.MeshBasicMaterial({color:0x70e6ff,transparent:true});
  const box=new T.BoxGeometry(),leaf=new T.IcosahedronGeometry(1,1);
  const batches=new Map();
  function part(mat,color,x,y,z,w,h,d,floor=0){
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push({color,x,y,z,w,h,d,floor});
  }
  const steel=0xa3a8a8;
  for(let f=0;f<24;f++){
    const y=4+f*2, w=f<10?20:f<18?16:12, d=14;
    const x=(20-w)/2-1;
    part(trim,steel,x,y,0,w+.24,.095,d+.24,f);
    part(trim,0x243746,x,y+.14,0,w,.18,d,f);
    part(trim,0x354951,x,y+1,0,5,2,5,f);
    for(const side of [-1,1]){
      for(const front of [true,false]){
        const length=front?w:d;
        const panel=(mat,color,u,v,out,a,b,t)=>part(mat,color,
          x+(front?u:side*(w/2+out)),y+v,front?side*(d/2+out):u,
          front?a:t,b,front?t:a,f);
        panel(glass,0xffffff,0,1.11,0,length,1.79,.08);
        for(let j=0;j<=length;j++){
          const major=j===0||j===length||j%4===0;
          panel(trim,major?0xcbb799:0x526777,j-length/2,1,.09,
            major?.105:.038,2,major?.42:.12);
        }
        if([0,9,17,23].includes(f)){
          panel(trim,steel,0,1.87,.22,length+.55,.21,.5);
          panel(bronze,0xffffff,0,1.77,.49,length+.8,.045,.05);
        }
        if(f===12)panel(line,0xffffff,0,.08,.32,length+.65,.135,.08);
      }
    }
  }
  // Recessed rooftop plant, louvres and illuminated perimeter.
  part(glass,0xffffff,3,53,0,10,2,12,23);
  for(let j=0;j<10;j++)part(trim,steel,3,52+j*.22,0,10.4,.08,12.4,23);
  for(let j=0;j<=24;j++){
    const h=2.6+j*.09;
    for(const side of [-1,1])part(trim,0xcdbda1,-3+j*.5,52+h/2,side*6.94,.088,h,.16,23);
  }
  const paving=new T.ShaderMaterial({
    uniforms,
    vertexShader:`varying vec3 pos;void main(){
      pos=(instanceMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
    }`,
    fragmentShader:atmosphere+`varying vec3 pos;
    void main(){
      vec2 p=pos.xz;
      float dist=length(p);
      vec2 tile=p*vec2(.45,.9);
      vec2 edge=abs(fract(tile)-.5);
      float joint=smoothstep(.45,.5,max(edge.x,edge.y));
      vec3 stone=mix(vec3(.44,.49,.54),vec3(.105,.125,.16),dusk);
      stone*=.86+.13*hash(floor(tile))-.21*joint;
      float glow=exp(-abs(p.y-8.)*.32-abs(p.x)*.13);
      stone+=glow*vec3(.62,.34,.12)*dusk;
      float road=smoothstep(15.,16.,dist);
      vec3 avenue=vec3(.072,.092,.115)+noise(p*.19)*.054;
      avenue+=vec3(.36,.22,.085)*smoothstep(.95,1.,cos(dist*1.3))*.47;
      vec3 color=mix(stone,avenue,road);
      color=mix(color,vec3(.22,.255,.29)*(1.-.4*dusk),smoothstep(24.,90.,dist));
      gl_FragColor=vec4(color,1.);
    }`
  });
  part(paving,0xffffff,0,-.2,0,540,.3,540);
  for(let i=0;i<3;i++)part(paving,0xffffff,0,i*.1,0,35-i,.11,27-i);
  for(const side of [-1,1]){
    for(let j=0;j<8;j++){
      part(trim,0x212426,side*10,.6,j*3-10,.16,.8,.16);
      part(bronze,0xffffff,side*10,.99,j*3-10,.17,.12,.17);
    }
    part(bronze,0xffffff,side*5,.28,10,.055,.03,6);
  }
  part(glass,0xffffff,-1,2,0,20,4,14);
  part(trim,steel,0,3.1,8,16,.22,5);
  for(let j=0;j<5;j++)part(bronze,0xffffff,0,2.97,7+j*.8,15,.04,.07);
  for(let x=-10;x<=8;x++)part(trim,steel,x,2,7,.09,4,.13);
  const skyline=curtainWall(true);
  const district=new T.Group();
  scene.add(district);
  for(let i=0;i<65;i++){
    const a=2.16+i*.031,r=60+random()*78,h=6+random()*22;
    const x=r*Math.sin(a),z=r*Math.cos(a);
    part(skyline,0x435766,x,h/2,z,8,h,8);
    part(skyline,0xffffff,x,h+.7,z,5,1.45,5);
  }
  const trees=standard({roughness:1});
  for(let i=0;i<28;i++){
    const x=(i%2?1:-1)*(12+random()*7),z=random()*26-13;
    part(trim,0x644939,x,1,z,.17,2,.17);
    for(let b=0;b<12;b++)part(trees,random()>.5?0x253d30:0x405239,
      x+random()*1.6-.8,1.7+random()*1.3,z+random()*1.6-.8,.65,.65,.65);
  }
  const matrix=new T.Matrix4(), moving=[];
  for(const [material,items] of batches){
    const mesh=new T.InstancedMesh(material===trees?leaf:box,material,items.length);
    items.forEach(({color,x,y,z,w,h,d},i)=>{
      mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));
      mesh.setColorAt(i,new T.Color(color));
    });
    mesh.frustumCulled=false;
    if(items.some(item=>item.floor))moving.push({mesh,items});
    if(material===skyline)district.add(mesh);
    else scene.add(mesh);
  }
  const shade=document.createElement('canvas');
  shade.width=shade.height=128;
  const brush=shade.getContext('2d'),falloff=brush.createRadialGradient(64,64,10,64,64,64);
  falloff.addColorStop(0,'#071223bb');falloff.addColorStop(1,'#07122300');
  brush.fillStyle=falloff;brush.fillRect(0,0,128,128);
  const shadowMap=new T.CanvasTexture(shade);
  const shadow=new T.Mesh(new T.PlaneGeometry(37,28),new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false}));
  shadow.position.set(2,.3,-1);shadow.rotation.x=-Math.PI/2;scene.add(shadow);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  rotate.ariaPressed=String(!reduced.matches);
  let raf=0,last=0,start=0,phase=0,gap=0,angle=0,dirty=true;
  const clamp=v=>Math.max(0,Math.min(1,v));
  const ease=v=>{v=clamp(v);return v*v*(3-2*v)};
  const chapters=document.querySelector('.chapters');
  function draw(now){
    raf=0;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h||document.hidden)return;
    const auth=host.parentElement.id==='login-city';
    const mobile=innerWidth<=920;
    const dt=Math.min(60,now-last);last=now;
    if(!start)start=now;
    const elapsed=reduced.matches||auth?3:(now-start)/1000;
    if(dirty){
      renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.25:1.6));
      renderer.setSize(w,h,false);
      camera.aspect=w/h;camera.updateProjectionMatrix();dirty=false;
    }
    const target=auth?0:clamp((64-chapters.getBoundingClientRect().top)/Math.max(1,chapters.offsetHeight-innerHeight+64))*4;
    const k=reduced.matches?1:1-Math.exp(-dt/105);
    phase+=(target-phase)*k;
    const zoom=ease(phase)*ease(2-phase);
    const spread=!auth&&(explode.ariaPressed==='true'||(!reduced.matches&&phase>1))?
      (explode.ariaPressed==='true'?1:ease(phase-1)*ease(3.85-phase)):0;
    const next=gap+(spread-gap)*k;
    if(Math.abs(next-gap)>.0001||next===spread&&next!==gap){
      gap=next;
      for(const {mesh,items} of moving){
        const buffer=mesh.instanceMatrix;
        items.forEach(({y,floor},i)=>buffer.array[i*16+13]=y+floor*gap*1.32);
        buffer.needsUpdate=true;
      }
    }
    const night=ease(phase-3),dark=document.documentElement.dataset.theme!=='light';
    const dusk=night+(1-night)*(dark ? .63 : 0);
    host.style.setProperty('--evening',night);
    sky.intensity=1.65-dusk*1.21;sun.intensity=2.85-dusk*2.5;
    scene.environmentIntensity=1.24-dusk*.86;
    scene.fog.color.set(0xd1e2ed).lerp(new T.Color(0x172434),dusk);
    uniforms.dusk.value=dusk;
    line.opacity=zoom;
    const running=rotate.ariaPressed==='true';
    if(running)angle+=dt*(auth ? .000016 : .000031);
    const a=.47+angle+(reduced.matches?0:phase*.28);
    const intro=ease((elapsed-1.45)/1.05);
    district.rotation.y=a;
    const radius=(120+gap*55-(reduced.matches?0:zoom*49)-(1-intro)*27)*Math.max(1,.68/camera.aspect);
    camera.position.set(Math.sin(a)*radius,4+intro*14+gap*29,Math.cos(a)*radius);
    camera.lookAt(0,23+ease((elapsed-.55)/.95)*11-intro*8+gap*15,0);
    dome.position.copy(camera.position);
    renderer.render(scene,camera);
    if(running||elapsed<2.55||Math.abs(target-phase)>.001||Math.abs(spread-gap)>.001)wake();
  }
  function wake(){if(!raf&&!document.hidden&&host.clientWidth)raf=requestAnimationFrame(draw)}
  for(const b of [rotate,explode])b.onclick=()=>{b.ariaPressed=String(b.ariaPressed!=='true');wake()};
  const resize=new ResizeObserver(()=>{dirty=true;wake()});
  resize.observe(canvas);resize.observe(host);resize.observe(chapters);
  const theme=new MutationObserver(wake);
  theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  const lifetime=new AbortController(),opts={signal:lifetime.signal};
  addEventListener('scroll',wake,{...opts,passive:true});
  reduced.addEventListener('change',()=>{rotate.ariaPressed=String(!reduced.matches);wake()},opts);
  document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(raf);raf=0;wake()},opts);
  addEventListener('pagehide',event=>{
    if(event.persisted)return;
    lifetime.abort();resize.disconnect();theme.disconnect();cancelAnimationFrame(raf);
    scene.traverse(child=>child.dispose?.());
    dome.geometry.dispose();dome.material.dispose();
    shadow.geometry.dispose();shadow.material.dispose();shadowMap.dispose();
    batches.forEach((_,mat)=>mat.dispose());
    box.dispose();leaf.dispose();panorama.dispose();renderer.dispose();
  },opts);
  wake();
}
