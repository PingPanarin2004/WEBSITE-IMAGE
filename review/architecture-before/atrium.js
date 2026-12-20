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
  const glass=standard({metalness:.78,roughness:.105});
  const trim=standard({metalness:.46,roughness:.34});
  const lights=new T.MeshBasicMaterial({color:0xffc582,transparent:true,depthWrite:false});
  const line=new T.MeshBasicMaterial({color:0x70e6ff,transparent:true});
  const box=new T.BoxGeometry(),leaf=new T.IcosahedronGeometry(1,1);
  const batches=new Map();
  function part(mat,color,x,y,z,w,h,d,floor=0){
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push({color,x,y,z,w,h,d,floor});
  }
  const steel=0xd5dce0;
  for(let f=0;f<24;f++){
    const y=4+f*2, w=f<13?18:f<21?15:12, d=12;
    const x=(18-w)/2;
    part(trim,steel,x,y,0,w+.55,.19,d+.55,f);
    part(trim,0x243746,x,y+.22,0,w,.26,d,f);
    part(trim,0x354951,x,y+1,0,5,2,5,f);
    for(const side of [-1,1]){
      for(const front of [true,false]){
        const length=front?w:d;
        const panel=(mat,color,u,v,out,a,b,t)=>part(mat,color,
          x+(front?u:side*(w/2+out)),y+v,front?side*(d/2+out):u,
          front?a:t,b,front?t:a,f);
        for(let j=0;j<length;j++){
          const u=j-length/2+.5;
          panel(glass,[0x6595ae,0x699ab7,0x477289,0x83afc5][Math.floor(random()*4)],u,1.12,0,1,1.65,.08);
          panel(trim,j%3?0x516779:steel,u-.48,1,.08,j%3?.043:.105,2,j%3?.1:.32);
          if(random()<.28)panel(lights,random()>.45?0xffdfbe:0xa2b1c0,u,1.19,.052,.88,1.27,.02);
        }
        if(f===12)panel(line,0xffffff,0,.08,.32,length+.65,.135,.08);
      }
    }
  }
  for(let i=0;i<4;i++)part(trim,steel,3,52+i*.46,0,12.6-i,.23,12.6-i,23);
  part(glass,0x567b92,3,53,0,9,2.5,9,23);
  for(let i=0;i<6;i++)part(trim,steel,5+i*.48,55,2,.13,4,.14,23);
  part(trim,0x536574,0,-.2,0,290,.3,290);
  part(trim,steel,0,.13,0,30,.3,23);
  part(glass,0x37536a,0,2,0,18,4,12);
  part(trim,steel,0,3.5,7,13,.23,5);
  for(let x=-8;x<=8;x+=2)part(trim,steel,x,2,6,.24,4,.25);
  const skyline=standard({roughness:.82}), skylineFrame=standard({roughness:.64});
  const district=new T.Group();
  scene.add(district);
  for(let i=0;i<31;i++){
    const a=1.9+i*.083,r=57+random()*46,h=6+random()*27;
    const x=r*Math.sin(a),z=r*Math.cos(a);
    part(skyline,0x435766,x,h/2,z,8,h,8);
    for(let j=1;j<h;j+=1.5)part(skylineFrame,0x99aebb,x,j,z,8.1,.17,8.1);
  }
  const trees=standard({roughness:1});
  for(let i=0;i<28;i++){
    const x=(i%2?1:-1)*(12+random()*7),z=random()*26-13;
    part(trim,0x644939,x,1,z,.17,2,.17);
    part(trees,random()>.5?0x486f53:0x658756,x,2,z,.89,1+random(),.89);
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
    if(material===skyline||material===skylineFrame)district.add(mesh);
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
    lights.opacity=.04+dusk*.88;
    line.opacity=zoom;
    const running=rotate.ariaPressed==='true';
    if(running)angle+=dt*(auth ? .000022 : .000044);
    const a=.58+angle+(reduced.matches?0:phase*.28);
    const intro=ease((elapsed-1.45)/1.05);
    district.rotation.y=a;
    const radius=(124+gap*55-(reduced.matches?0:zoom*49)-(1-intro)*27)*Math.max(1,.68/camera.aspect);
    camera.position.set(Math.sin(a)*radius,5+intro*23+gap*29,Math.cos(a)*radius);
    camera.lookAt(0,23+ease((elapsed-.55)/.95)*11-intro*9+gap*15,0);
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
    shadow.geometry.dispose();shadow.material.dispose();shadowMap.dispose();
    batches.forEach((_,mat)=>mat.dispose());
    box.dispose();leaf.dispose();panorama.dispose();renderer.dispose();
  },opts);
  wake();
}
