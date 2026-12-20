import {floorOf} from './browse.js';
import {createScene} from './tower-scene.js';

function inventory(photos){
  const map=new Map();
  function add(key,name,height){
    const building={key,name,height,counts:new Map(),total:0};
    map.set(key,building);
    return building;
  }
  add('O02','O02 Tower',30);
  add('ABB CUB','ABB CUB',12);
  add('CI','CI - Jet fan',8);
  for(const p of photos){
    if(!p.buildingFolder)continue;
    const b=map.get(p.buildingFolder)||add(p.buildingFolder,p.buildingFolder,10);
    b.total++;
    const floor=floorOf(p);
    if(Number.isFinite(floor))b.counts.set(floor,(b.counts.get(floor)||0)+1);
  }
  for(const b of map.values()){
    const floors=new Set(Array.from({length:b.height},(_,i)=>i+1));
    for(const n of b.counts.keys())floors.add(n);
    b.floors=[...floors].sort((a,b)=>a-b).map(n=>({n,count:b.counts.get(n)||0,building:b}));
  }
  return [...map.values()];
}
export function buildingsPage(root,photos,t,icon,signal,search){
  const $=s=>root.querySelector(s);
  const buildings=inventory(photos);
  const floorLabel=n=>t('ชั้น ','Floor ')+n;
  const countLabel=n=>n+t(' รูป',n===1?' photo':' photos');
  const url=(b,n)=>'#/app/browse?path='+encodeURIComponent(b.key)+(n==null?'':'&floor='+n);
  const unassigned=photos.filter(p=>!p.buildingFolder).length;
  let active=null,scene;
  root.innerHTML=`
    <div class="db-heading"><h1>${t('อาคาร 3 มิติ','3D buildings')}</h1>
      <div class="model-actions">
        <button id="explode-city" aria-pressed="false">${icon('layers')}${t('แยกชั้น','Explode floors')}</button>
        <button id="city-reset">${icon('rotate')}${t('มุมมองทั้งหมด','Reset view')}</button>
      </div>
    </div>
    <div class="building-chips"></div>
    <div class="city-layout">
      <div class="model-box">
        <div class="model-stage"></div>
        <div class="model-info"><span></span>${t('ชั้นที่มีรูป','Floors with photos')}</div>
        <div class="zoom-controls">
          <button aria-label="${t('ซูมเข้า','Zoom in')}" data-zoom="1.25">+</button>
          <button aria-label="${t('ซูมออก','Zoom out')}" data-zoom="0.8">−</button>
        </div>
        <div class="model-tip" hidden></div>
        <div class="model-caption">${t('ลากเพื่อหมุน · เลื่อนล้อเพื่อซูม · ลากด้วยปุ่มขวาหรือสองนิ้วเพื่อเลื่อน','Drag to orbit · Scroll to zoom · Right-drag or use two fingers to pan')}</div>
      </div>
      <aside class="floor-panel">
        <div class="floor-head"><h2></h2><a></a></div>
        <div class="floor-list"></div>
      </aside>
    </div>
    <div class="model-notes">
      <span>${t('แบบจำลองประกอบการค้นหารูป จำนวนชั้นของ ABB CUB และ CI เป็นค่าตัวอย่าง','Illustrative model. ABB CUB and CI use sample floor counts.')}</span>
      ${unassigned?`<a href="#/app/browse?review=1">${t('ยังไม่ระบุอาคาร','Unassigned')} · ${countLabel(unassigned)} →</a>`:''}
    </div>`;
  const stage=$('.model-stage'),list=$('.floor-list'),tip=$('.model-tip');
  function hover(f,x,y){
    for(const el of list.querySelectorAll('.highlight'))el.classList.remove('highlight');
    tip.hidden=!f;
    if(!f)return;
    if(f.building===(active||buildings[0]))list.querySelector('[data-floor="'+f.n+'"]')?.classList.add('highlight');
    tip.textContent=f.building.name+' · '+floorLabel(f.n)+' · '+countLabel(f.count);
    tip.style.left=Math.max(6,Math.min(stage.clientWidth-tip.offsetWidth-6,x+12))+'px';
    tip.style.top=Math.max(8,y-46)+'px';
  }
  function select(b){
    active=b;
    const current=b||buildings[0];
    for(const btn of $('.building-chips').children)btn.ariaPressed=String(btn.building===b);
    $('.floor-head h2').textContent=current.name;
    const link=$('.floor-head a');
    link.textContent=countLabel(current.total)+' ↗';
    link.href=url(current);
    const max=Math.max(1,...current.counts.values());
    list.replaceChildren();
    for(const f of [...current.floors].reverse()){
      const row=document.createElement('a');
      row.href=url(current,f.n);
      row.dataset.floor=f.n;
      row.className=f.count?'populated':'';
      row.setAttribute('aria-label',floorLabel(f.n)+' · '+countLabel(f.count));
      row.innerHTML=`<span>${floorLabel(f.n)}</span><div><div style="width:${100*f.count/max}%"></div></div><span>${f.count}</span>`;
      row.onmouseenter=row.onfocus=()=>scene?.highlight(f);
      row.onmouseleave=row.onblur=()=>scene?.highlight(null);
      list.append(row);
    }
    list.scrollTop=0;
    hover(null);
    scene?.select(b);
  }
  for(const b of [null,...buildings]){
    const btn=document.createElement('button');
    btn.building=b;
    btn.textContent=b?b.name:t('ทั้งหมด','All');
    if(b){
      const total=document.createElement('span');
      total.textContent=b.total;
      btn.append(total);
    }
    btn.onclick=()=>select(b);
    $('.building-chips').append(btn);
  }
  const explode=$('#explode-city');
  explode.onclick=()=>{
    explode.ariaPressed=String(explode.ariaPressed!=='true');
    scene?.explode(explode.ariaPressed==='true');
  };
  $('#city-reset').onclick=()=>{
    explode.ariaPressed='false';
    scene?.explode(false);
    select(null);
  };
  for(const btn of root.querySelectorAll('[data-zoom]'))btn.onclick=()=>scene?.zoom(Number(btn.dataset.zoom));
  search.oninput=null;
  search.onkeydown=e=>{
    if(e.key==='Enter'&&search.value.trim())location.hash='/app/browse?q='+encodeURIComponent(search.value.trim());
  };
  search.placeholder=t('ค้นหารูปแล้วกด Enter','Search photos and press Enter');
  try{
    scene=createScene(stage,buildings,signal,hover,f=>location.hash=url(f.building,f.n),select,t);
  }catch(error){
    console.error(error);
    stage.textContent=t('อุปกรณ์นี้เปิดภาพ 3 มิติไม่ได้ เลือกอาคารและชั้นจากรายการได้เลย','3D unavailable. Use the building and floor list.');
    $('.model-actions').hidden=$('.zoom-controls').hidden=true;
  }
  select(null);
}
