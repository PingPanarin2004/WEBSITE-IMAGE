import * as T from 'three';
import {OrbitControls} from '../vendor/three/OrbitControls.min.js';

function facade(hue,lit,variant){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=64;
  const c=canvas.getContext('2d');
  c.fillStyle=lit?'#0c796e':'#111c3c';
  c.fillRect(0,0,512,64);
  for(let i=0;i<16;i++){
    const light=(i*37+variant*79+i*i*17)%100;
    const gradient=c.createLinearGradient(0,4,0,60);
    gradient.addColorStop(0,lit?'#c0fff4':light>85?'#9ddcff':'hsl('+hue+' 76% '+(25+light*.38)+'%)');
    gradient.addColorStop(1,lit?'#25d7b0':'hsl('+hue+' 65% '+(13+light*.29)+'%)');
    c.fillStyle=gradient;
    c.fillRect(i*32+2,5,28,50);
    c.fillStyle='#ffffff29';c.fillRect(i*32+2,6,3,47);
    c.fillStyle='#04102f55';c.fillRect(i*32+2,18,28,2);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function createScene(host,buildings,signal,onHover,onOpen,onSelect,t){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-10,10,10,-10,.1,400);
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  const canvas=renderer.domElement;
  canvas.setAttribute('aria-label',t('แบบจำลองอาคาร หมุน ซูม และเลือกชั้นได้','Interactive buildings. Orbit, zoom, or select a floor.'));
  host.append(canvas);
  const controls=new OrbitControls(camera,canvas);
  controls.minZoom=.4;controls.maxZoom=6;
  controls.maxPolarAngle=Math.PI*.485;controls.minPolarAngle=.23;
  controls.zoomToCursor=true;
  const key=new T.DirectionalLight(0xffebce,2.45);
  key.position.set(-5,12,7);
  scene.add(key,new T.HemisphereLight(0xf0f4ff,0x51657c,1.8));
  const cube=new T.BoxGeometry(1,1,1);
  const assets=new Set([cube]);
  const palette=new Map();
  function material(color){
    if(!palette.has(color)){
      const m=new T.MeshLambertMaterial({color});
      palette.set(color,m);assets.add(m);
    }
    return palette.get(color);
  }
  function box(group,x,y,z,w,h,d,paint){
    const mesh=new T.Mesh(cube,typeof paint==='string'?material(paint):paint);
    mesh.scale.set(w,h,d);mesh.position.set(x,y,z);
    group.add(mesh);
    return mesh;
  }
  const grid=new T.GridHelper(100,100,0x435ca3,0x355084);
  grid.material.transparent=true;grid.material.opacity=.32;
  assets.add(grid.material);assets.add(grid.geometry);scene.add(grid);
  const site=new T.Group();scene.add(site);
  const targets=[],towers=[];
  const mint=new T.MeshBasicMaterial({color:0x72dfff});
  const focus=new T.MeshBasicMaterial({color:0xffdf91});
  assets.add(mint);assets.add(focus);
  function makeTower(b,i){
    const group=new T.Group();
    site.add(group);
    const [x,z,w,d,hue]=[
      [0,-2.2,3.5,3.1,205],[-5,1.3,3.25,3.45,222],[5.8,1.1,4.1,2.95,184]
    ][i]||[(i-3)*5-5,-8,3,3,220+i*11];
    group.position.set(x,0,z);
    const label=document.createElement('button');
    label.className='roof-label';
    label.textContent=b.name;
    label.onclick=()=>onSelect(b);
    host.append(label);
    const shell=material('hsl('+hue+',50%,29%)');
    const trim=material('hsl('+hue+',69%,64%)');
    const top=material('hsl('+hue+',45%,45%)');
    const walls=Array.from({length:7},(_,j)=>{
      const map=facade(hue,j===6,j);
      const wall=new T.MeshStandardMaterial({roughness:.32,metalness:.18,map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:j===6?.82:.23});
      assets.add(map);assets.add(wall);
      return [wall,wall,j===6?mint:top,shell,wall,wall];
    });
    box(group,0,.1,0,w+1.5,.17,d+1.5,'#182751');
    box(group,0,.21,0,w+1.32,.06,d+1.32,trim);
    box(group,0,.29,0,w+1.21,.12,d+1.21,'#273a6a');
    box(group,0,.42,0,w+.38,.25,d+.38,shell);
    for(const edge of [-1,1]){
      box(group,0,.357,edge*(d/2+.47),w*.8,.018,.065,trim);
      box(group,edge*(w/2+.46),.357,0,.06,.018,d*.8,trim);
    }
    const levels=b.floors.map((f,j)=>{
      const floor=new T.Group();group.add(floor);
      const normal=f.count?mint:trim;
      const belt=box(floor,0,.024,0,w+.09,.048,d+.09,normal);
      const body=box(floor,0,.198,0,w,.30,d,walls[f.count?6:j%6]);
      const cap=box(floor,0,.35,0,w+.1,.032,d+.1,normal);
      for(const mesh of [body,belt,cap]){mesh.userData.floor=f;targets.push(mesh)}
      return {f,floor,cap,belt,normal};
    });
    const roof=new T.Group();group.add(roof);
    box(roof,0,.05,0,w+.12,.1,d+.12,trim);
    box(roof,0,.13,0,w-.14,.08,d-.14,shell);
    box(roof,-.2,.34,-.1,w*.55,.38,d*.51,top);
    box(roof,-.2,.55,-.1,w*.58,.05,d*.54,trim);
    for(const p of [-1,0,1]){
      box(roof,w*.36,.26,p*.57,.47,.2,.45,'#7281b5');
      box(roof,w*.36,.37,p*.57,.34,.024,.34,'#202f54');
    }
    for(const side of [-1,1]){
      const height=side===-1?.86:.54;
      box(roof,side*.48,.56+height/2,0,.043,height,.043,'#a8bdff');
      box(roof,side*.48,.56+height,0,.085,.085,.085,mint);
    }
    return {b,group,roof,label,levels,x,z};
  }
  buildings.forEach((b,i)=>towers.push(makeTower(b,i)));
  const ray=new T.Raycaster(),mouse=new T.Vector2(),vector=new T.Vector3();
  let selected=null,hovered=null,amount=0,goal=0,raf=0,disposed=false;
  function render(){
    if(disposed)return;
    renderer.render(scene,camera);
    for(const tower of towers){
      if(!tower.group.visible)continue;
      vector.set(0,1.76,0).applyMatrix4(tower.roof.matrixWorld).project(camera);
      tower.label.style.left=(vector.x+1)*50+'%';
      tower.label.style.top=(1-vector.y)*50+'%';
    }
  }
  function layout(){
    const pitch=.38+.32*amount;
    let highest=0;
    for(const tower of towers){
      if(!tower.group.visible)continue;
      tower.levels.forEach(({floor},i)=>floor.position.y=.56+i*pitch);
      tower.roof.position.y=.56+(tower.levels.length-1)*pitch+.37;
      highest=Math.max(highest,tower.roof.position.y+2.4);
    }
    const width=host.clientWidth,height=host.clientHeight;
    if(!width||!height)return;
    const aspect=width/height;
    const span=Math.max(highest+(selected?4:5),selected?12:0,(selected?8:Math.max(20,(buildings.length-3)*5+5))/aspect);
    camera.left=-span*aspect/2;camera.right=-camera.left;
    camera.top=span/2;camera.bottom=-camera.top;
    camera.updateProjectionMatrix();
    const shift=highest*.45-controls.target.y;
    controls.target.y+=shift;camera.position.y+=shift;
    controls.update();
    render();
  }
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,host.clientWidth<640?1.25:1.65));
    renderer.setSize(host.clientWidth,host.clientHeight,false);
    layout();
  }
  function highlight(f){
    if(f===hovered)return;
    hovered=f;
    for(const {levels} of towers)for(const level of levels){
      level.cap.material=level.belt.material=level.f===f?focus:level.normal;
    }
    render();
  }
  let focusFrame=0;
  function stopFocus(){cancelAnimationFrame(focusFrame)}
  controls.addEventListener('start',stopFocus);
  function select(b){
    stopFocus();
    selected=b;highlight(null);
    for(const tower of towers){
      tower.group.visible=!b||tower.b===b;
      tower.label.hidden=!tower.group.visible;
      tower.group.position.set(b?0:tower.x,0,b?0:tower.z);
    }
    controls.target.set(0,0,0);
    camera.position.set(16,14,32);camera.zoom=1;
    layout();
    if(!b||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const start=performance.now();
    function focusTower(now){
      if(disposed)return;
      const u=Math.min(1,(now-start)/420);
      camera.zoom=1+.09*u*u*(3-2*u);
      camera.updateProjectionMatrix();render();
      if(u<1)focusFrame=requestAnimationFrame(focusTower);
    }
    focusFrame=requestAnimationFrame(focusTower);
  }
  function explode(value){
    goal=Number(value);
    cancelAnimationFrame(raf);
    const start=performance.now(),from=amount;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    function tick(now){
      if(disposed)return;
      const u=reduced?1:Math.min(1,(now-start)/450);
      amount=from+(goal-from)*u*u*(3-2*u);
      layout();
      if(u<1)raf=requestAnimationFrame(tick);
    }
    raf=requestAnimationFrame(tick);
  }
  function hit(event){
    const rect=canvas.getBoundingClientRect();
    mouse.set(2*(event.clientX-rect.left)/rect.width-1,1-2*(event.clientY-rect.top)/rect.height);
    ray.setFromCamera(mouse,camera);
    return ray.intersectObjects(targets,false).find(h=>!selected||h.object.userData.floor.building===selected)?.object.userData.floor;
  }
  let down;
  function clear(){highlight(null);onHover(null);canvas.style.cursor='grab'}
  canvas.onpointerdown=e=>{
    clear();
    down=e.isPrimary&&e.button===0?[e.clientX,e.clientY]:null;
  };
  canvas.onpointermove=e=>{
    if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)down=null;
    if(e.buttons||e.pointerType==='touch')return;
    const f=hit(e);
    highlight(f);
    onHover(f,e.offsetX,e.offsetY);
    canvas.style.cursor=f?'pointer':'grab';
  };
  canvas.onpointerleave=clear;
  canvas.onpointercancel=()=>{down=null;clear()};
  canvas.onpointerup=e=>{
    if(!down)return;
    down=null;
    const f=hit(e);
    if(f)onOpen(f);
  };
  const observer=new ResizeObserver(resize);
  observer.observe(host);
  controls.addEventListener('change',render);
  signal.addEventListener('abort',()=>{
    disposed=true;stopFocus();cancelAnimationFrame(raf);observer.disconnect();
    controls.dispose();assets.forEach(a=>a.dispose());renderer.dispose();
  },{once:true});
  return {select,explode,highlight,zoom(factor){
    stopFocus();
    camera.zoom=T.MathUtils.clamp(camera.zoom*factor,controls.minZoom,controls.maxZoom);
    camera.updateProjectionMatrix();render();
  }};
}
