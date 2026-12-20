import {floorOf} from './browse.js';
import {createScene} from './tower-scene.js';

const floorKey=(id,key)=>'photosort.floors.'+id+'.'+key;
function inventory(photos,userId){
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
    const target=Number(localStorage.getItem(floorKey(userId,b.key)));
    const length=Number.isInteger(target)&&target>0&&target<=999?target:b.height;
    const floors=new Set(Array.from({length},(_,i)=>i+1));
    for(const n of b.counts.keys())floors.add(n);
    b.floors=[...floors].sort((a,b)=>a-b).map(n=>({n,count:b.counts.get(n)||0,building:b}));
  }
  return [...map.values()];
}
export function buildingsPage(root,photos,t,icon,signal,search,userId){
  const $=s=>root.querySelector(s);
  let buildings=inventory(photos,userId);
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
    <section class="coverage db-box">
      <form><label for="floor-target"></label>
        <input id="floor-target" type="number" min="1" max="999" step="1" placeholder="1–999">
        <button class="primary">${t('คำนวณ','Calculate')}</button>
      </form>
      <div class="coverage-result" aria-live="polite"></div>
      <details><summary></summary><div class="evidence"></div></details>
    </section>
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
      <span>${t('โมเดลใช้จำนวนชั้นตัวอย่างจนกว่าจะกำหนดจำนวนชั้นจริง และแสดงชั้นที่มีรูปนอกช่วงด้วย','The model uses sample heights until configured and includes out-of-range floors with photos.')}</span>
      ${unassigned?`<a href="#/app/browse?review=1">${t('ยังไม่ระบุอาคาร','Unassigned')} · ${countLabel(unassigned)} →</a>`:''}
    </div>`;
  const stage=$('.model-stage'),list=$('.floor-list'),tip=$('.model-tip');
  function coverage(b){
    const key=floorKey(userId,b.key);
    const input=$('#floor-target'),result=$('.coverage-result');
    $('.coverage label').textContent=b.name+' · '+t('จำนวนชั้นจริง','Actual floor count');
    input.value=localStorage.getItem(key)||'';
    const recorded=[...b.counts.keys()].sort((a,b)=>a-b);
    function display(){
      const total=Number(input.value);
      const inScope=recorded.filter(n=>n>=1&&n<=total);
      const missing=Array.from({length:total},(_,i)=>i+1).filter(n=>!b.counts.has(n));
      result.replaceChildren();
      function line(text){
        const div=document.createElement('div');div.textContent=text;result.append(div);
      }
      line(t('ชั้นที่มีรูปแล้ว ','Floors with photos ')+(recorded.join(', ')||'—'));
      if(total){
        const pct=Math.round(inScope.length/total*1000)/10;
        line(t('มีรูป ','Covered ')+inScope.length+'/'+total+' ('+pct+'%) · '+t('เหลือ ','Remaining ')+missing.length);
        const bar=document.createElement('progress');bar.max=total;bar.value=inScope.length;result.append(bar);
        if(missing.length)line(t('ชั้นที่ยังไม่มีรูป ','Missing floors ')+missing.join(', '));
        line(t('นับเฉพาะชั้น 1–','Counting floors 1–')+total+t(' ที่มีรูปอย่างน้อย 1 รูป ไม่ใช่การรับรองผลทดสอบ',' with at least one photo. This does not certify testing.'));
      }else line(t('กรอกจำนวนชั้นเพื่อดูยอดคงเหลือ • เก็บค่านี้เฉพาะเบราว์เซอร์นี้','Enter the floor count to calculate remaining floors. Saved in this browser only.'));
    }
    $('.coverage form').onsubmit=e=>{
      e.preventDefault();
      if(input.value)localStorage.setItem(key,input.value);else localStorage.removeItem(key);
      const selected=active?.key;
      buildings=inventory(photos,userId);
      for(const btn of $('.building-chips').children){
        if(btn.building)btn.building=buildings.find(x=>x.key===btn.building.key);
      }
      mountScene();
      select(buildings.find(x=>x.key===selected)||null);
    };
    display();
    const points=new Map();
    for(const photo of photos){
      if(photo.buildingFolder!==b.key||!photo.indexCode)continue;
      const name=[photo.indexCode,photo.point].filter(Boolean).join(' / ');
      if(!points.has(name))points.set(name,new Set());
      points.get(name).add(photo.category);
    }
    $('.coverage summary').textContent=t('ตรวจหมวดภาพราย Index Code / Point','Categories by index code / point')+' ('+points.size+')';
    const evidence=$('.evidence');evidence.replaceChildren();
    for(const [name,cats] of points){
      const row=document.createElement('div');
      const missing=['IVIVA','Graphic','Onsite'].filter(c=>!cats.has(c));
      row.textContent=name+' · '+(missing.length?t('ยังไม่มี ','No ')+missing.join(', '):t('มีครบ 3 หมวด','All three categories'));
      evidence.append(row);
    }
  }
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
    coverage(current);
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
  let lifecycle;
  signal.addEventListener('abort',()=>lifecycle?.abort(),{once:true});
  function mountScene(){
    lifecycle?.abort();
    lifecycle=new AbortController();
    stage.replaceChildren();
    explode.ariaPressed='false';
    try{
      scene=createScene(stage,buildings,lifecycle.signal,hover,f=>location.hash=url(f.building,f.n),select,t);
    }catch(error){
      scene=null;
      stage.textContent=t('อุปกรณ์นี้เปิดภาพ 3 มิติไม่ได้ เลือกอาคารและชั้นจากรายการได้เลย','3D unavailable. Use the building and floor list.');
      $('.model-actions').hidden=$('.zoom-controls').hidden=true;
    }
  }
  mountScene();
  select(null);
}
