import {OrthographicCamera, Vector3} from '../vendor/three/three.module.min.js';

// Project the tower faces with Three.js and paint back to front, including on PCs without WebGL.
export function fallbackCity(host,explode,rotate){
  const canvas=document.createElement('canvas');
  host.append(canvas);
  const ctx=canvas.getContext('2d');
  const camera=new OrthographicCamera(-350,350,300,-300,1,3000);
  const v=new Vector3();
  let seed=785;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647}
  const stars=Array.from({length:135},()=>[rand()*700,rand()*520,rand()*1.6]);
  let angle=.64,gap=0,last=0;
  rotate.ariaPressed=String(!matchMedia('(prefers-reduced-motion: reduce)').matches);
  for(const button of [explode,rotate])button.onclick=()=>{
    button.ariaPressed=String(button.ariaPressed!=='true');
    last=0; wake();
  };
  function project(x,y,z){
    v.set(x,y,z).project(camera);
    return [350+350*v.x,425-300*v.y];
  }
  function path(points,fill,stroke,width=1){
    ctx.beginPath();
    for(const p of points)ctx.lineTo(...project(...p));
    if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
  }
  function box(x,y,z,w,d,h,top,front,side,edge,windows){
    const a=w/2,b=d/2;
    const sides=[[-a,b,a,b],[a,b,a,-b],[a,-b,-a,-b],[-a,-b,-a,b]];
    sides.forEach(([l,m,r,n],i)=>{
      if((l+r)*Math.sin(angle)+(m+n)*Math.cos(angle)<=0)return;
      function p(t,s){return [x+l+(r-l)*t,y+s,z+m+(n-m)*t]}
      path([p(0,0),p(1,0),p(1,h),p(0,h)],i%2?side:front,edge,.85);
      if(!windows)return;
      for(let j=0;j<12;j++){
        const color=windows[j+i*12];
        path([p((j+.16)/12,2),p((j+.85)/12,2),p((j+.85)/12,h-2),p((j+.16)/12,h-2)],color);
      }
    });
    path(sides.map(([l,m])=>[x+l,y+h,z+m]),top,edge,1.2);
  }
  const towers=[[-133,64,110,17,214],[0,-64,130,30,237],[135,42,105,12,263]].map(([x,z,w,count,hue])=>({
    x,z,w,hue,levels:Array.from({length:count},()=>Array.from({length:48},()=>{
      const light=rand();
      return light>.91?'#d3faff':light>.68?'#69dafa':light>.49?'#8394ff':light>.28?'#394fa3':'#182c66';
    }))
  }));
  function tower({x,z,w,hue,levels}){
    const c=(light,sat=85)=>`hsl(${hue} ${sat}% ${light}%)`;
    const slab=(y,width,height)=>box(x,y,z,width,width,height,c(49),c(28),c(18),c(75));
    ctx.shadowColor=c(60);ctx.shadowBlur=18;
    slab(1,w+26,7);ctx.shadowBlur=0;
    slab(9,w+12,9);
    levels.forEach((windows,i)=>{
      const y=19+i*(11+gap);
      const bright=(i+1)%6===0;
      box(x,y,z,w,w,10,c(48),c(24),c(15),bright?'#a4e0ff':c(63),windows);
      if(bright)box(x,y+10,z,w+3,w+3,1,c(75),c(84),c(70),'#a2cfff');
    });
    const roof=19+levels.length*(11+gap)-gap;
    slab(roof,w+4,5);
    slab(roof+5,w-13,3);
    slab(roof+8,w*.59,13);
    slab(roof+21,w*.42,4);
    for(const dx of [-12,12]){
      const y=roof+(dx<0?57:42);
      path([[x+dx,roof+25,z],[x+dx,y,z]],null,'#afbaff',1.6);
      const [u,v]=project(x+dx,y,z);
      ctx.shadowBlur=10;ctx.shadowColor='#ceebff';ctx.fillStyle='#fff';ctx.fillRect(u-2,v-2,4,4);ctx.shadowBlur=0;
    }
  }
  function frame(now){
    if(now-last<32)return;
    const dt=Math.min(now-last,70);last=now;
    const running=rotate.ariaPressed==='true';
    const target=explode.ariaPressed==='true'?5:0;
    if(running)angle+=dt*.000075;
    gap+=Math.sign(target-gap)*Math.min(Math.abs(target-gap),dt*.012);
    camera.position.set(Math.sin(angle)*1000,390,Math.cos(angle)*1000);
    camera.lookAt(0,0,0);camera.updateMatrixWorld();
    const scale=.95-gap*.047;
    ctx.setTransform(canvas.width/700,0,0,canvas.height/600,0,0);
    ctx.clearRect(0,0,700,600);
    for(const [x,y,r] of stars){ctx.fillStyle='#96adff99';ctx.fillRect(x,y,r,r)}
    ctx.translate(350,435);ctx.scale(scale,scale);ctx.translate(-350,-435);
    for(let i=-600;i<=600;i+=35){
      path([[i,0,-600],[i,0,600]],null,'#778bff36');
      path([[-600,0,i],[600,0,i]],null,'#778bff36');
    }
    for(const dir of [-1,1]){
      for(let k=0;k<3;k++){
        const d=161+k*10;
        ctx.shadowColor='#626aff';ctx.shadowBlur=7;
        path([[-460,0,d*dir],[243*dir,0,d*dir],[243*dir,0,-dir*520]],null,k===1?'#898aff':'#526aff88',1.4);
        ctx.shadowBlur=0;
      }
    }
    const depth=a=>a.x*Math.sin(angle)+a.z*Math.cos(angle);
    towers.sort((a,b)=>depth(a)-depth(b)).forEach(tower);
  }
  canvas.width=1400;canvas.height=1200;
  let raf;
  function loop(now){
    raf=0; if(!host.offsetWidth||document.hidden)return;
    if(host.offsetWidth && (!last||rotate.ariaPressed==='true'||gap!==(explode.ariaPressed==='true'?5:0)))frame(now);
    if(rotate.ariaPressed==="true"||gap!==(explode.ariaPressed==="true"?5:0))wake();
  }
  function wake(){if(!raf)raf=requestAnimationFrame(loop)}
  new ResizeObserver(wake).observe(host);
  document.addEventListener("visibilitychange",wake);wake();
}
