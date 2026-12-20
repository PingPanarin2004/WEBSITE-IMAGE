const needsReview=p=>!p.indexCode||Number(p.confidence)<.7;
export const floorOf=p=>Number(/^(?:[A-Z0-9]+-)*?[A-Z0-9]+-(\d{3})-/i.exec(p.indexCode)?.[1]);
const categories=['Graphic','IVIVA','Onsite'];
const option=name=>'<option>'+name+'</option>';

export function browsePage(root,{user,photos},t,icon,signal,search){
  const $=s=>root.querySelector(s);
  const params=new URLSearchParams(location.hash.split('?')[1]);
  const all=t('ทั้งหมด','All');
  const pending=t('ต้องตรวจสอบ','Needs review');
  const viewer=user.role==='viewer';
  const folderName=p=>p.folderPath||'Needs review/';
  const title=t('โฟลเดอร์รูป','Photo folders');
  const failure=t('ทำรายการไม่สำเร็จ กรุณาลองอีกครั้ง','Could not complete this action. Try again.');
  const paths=new Map([['',photos.length]]);
  const folders=new Set();
  for(const p of photos){
    if(p.folderPath)folders.add(p.folderPath);
    let key='';
    for(const part of folderName(p).split('/').filter(Boolean)){
      key+=(key?'/':'')+part;
      paths.set(key,(paths.get(key)||0)+1);
    }
  }
  let path=(params.get('path')||'').replace(/^\/+|\/+$/g,'');
  if(!paths.has('002')&&paths.has('O02'))path=path.replace(/^002(?=\/|$)/,'O02');
  let floor=params.get('floor')||'';
  let visible=[],selected=null;
  const urls=new Map();
  const endpoint=async(action,extra={})=>{
    const response=await fetch('api/auth.php',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,owner:user.id,...extra}),signal});
    if(response.status===401&&!signal.aborted)location.replace('#/login');
    if(!response.ok)throw new Error(response.status===422?t('ตรวจสอบ Index code พอยต์ และโฟลเดอร์','Check index code, point and folder.'):failure);
    return response;
  };
  const src=id=>{
    if(!urls.has(id))urls.set(id,endpoint('photo',{id}).then(r=>r.blob()).then(blob=>{
      if(signal.aborted)throw new Error();
      return URL.createObjectURL(blob);
    }).catch(error=>{urls.delete(id);throw error}));
    return urls.get(id);
  };
  function preview(host,photo){
    const img=new Image();
    img.alt=photo.fileName;
    img.decoding='async';
    const unavailable=()=>{if(host.contains(img))host.textContent=t('แสดงตัวอย่างไม่ได้','Preview unavailable')};
    img.onerror=unavailable;
    host.replaceChildren(img);
    src(photo.id).then(url=>img.src=url).catch(unavailable);
  }
  function release(id){
    const url=urls.get(id);
    urls.delete(id);
    url?.then(value=>URL.revokeObjectURL(value)).catch(()=>{});
  }
  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      const photo=target.photo;
      if(!target.isConnected)continue;
      if(isIntersecting)preview(target,photo);
      else if(target.childElementCount){
        target.replaceChildren();
        if(!modal.open||selected?.id!==photo.id)release(photo.id);
      }
    }
  },{rootMargin:'150px'});
  signal.addEventListener('abort',()=>{
    observer.disconnect();
    for(const id of urls.keys())release(id);
  },{once:true});
  root.innerHTML=`
   <div class="db-heading"><h1>${title}</h1><button id="zip" class="primary">${icon('folder')}${t('ดาวน์โหลดโฟลเดอร์ (ZIP)','Download folder (ZIP)')}</button></div>
   <div class="library-note" role="status"></div>
   <div class="library-layout">
     <details class="tree db-box" open><summary>${icon('folder')}${title}</summary><div></div></details>
     <div class="collection">
       <div class="crumbs"></div>
       <div class="filters">
         <input type="search" id="find-photo" placeholder="${t('ค้นหารูป','Search photos')}" aria-label="${t('ค้นหารูป','Search photos')}">
         <select id="category" aria-label="${t('หมวดหมู่','Category')}"><option value="">${t('ทุกหมวด','All categories')}</option>${categories.map(option).join('')}</select>
         <select id="sort" aria-label="${t('เรียงตาม','Sort by')}">
           <option value="new">${t('ใหม่สุด','Newest')}</option><option value="old">${t('เก่าสุด','Oldest')}</option>
           <option value="name">${t('ชื่อไฟล์','Filename')}</option><option value="low">${t('ความมั่นใจต่ำสุด','Lowest confidence')}</option>
         </select>
         <label><input type="checkbox" id="review-only">${t('เฉพาะรูปที่ต้องตรวจสอบ','Needs review only')}</label>
       </div>
       <div class="result-total" aria-live="polite"></div>
       <div class="photo-grid"></div>
     </div>
   </div>
   <dialog class="photo-modal">
     <div class="modal-top"><h2></h2><button class="close-photo" aria-label="${t('ปิด','Close')}">×</button></div>
     <div class="photo-body">
       <div class="large-photo"></div>
       <form id="photo-edit">
         <div class="current-folder"></div>
         <fieldset ${viewer?'disabled':''}>
           <label>Index code<input name="code" maxlength="100" placeholder="002-026-CR33" required></label>
           <label>${t('พอยต์ (ถ้ามี)','Point (optional)')}<input name="point" maxlength="40" placeholder="Relay 6"></label>
           <label>${t('หมวดหมู่','Category')}<select name="category">${categories.map(option).join('')}</select></label>
           <label>${t('ย้ายไปโฟลเดอร์','Move to folder')}<select name="destination"><option value="">${t('จัดตามรหัสและหมวดหมู่','Use code and category')}</option></select></label>
         </fieldset>
         <div role="alert"></div>
         <div class="photo-actions">${viewer?'':`<button type="button" id="delete-photo">${t('ลบรูป','Delete')}</button><button class="primary" type="submit">${t('บันทึก','Save')}</button>`}</div>
         <button type="button" class="download-original">${t('ดาวน์โหลดต้นฉบับ','Download original')}</button>
       </form>
     </div>
   </dialog>`;
  const tree=$('.tree'),grid=$('.photo-grid'),modal=$('.photo-modal'),form=$('#photo-edit');
  const fields=form.elements;
  const keyword=$('#find-photo'),cat=$('#category'),sort=$('#sort'),review=$('#review-only'),zip=$('#zip');
  const mobile=matchMedia('(max-width: 800px)');
  tree.open=!mobile.matches;
  for(const folder of [...folders].sort())fields.destination.add(new Option(folder,folder));
  function choose(key){
    path=key;floor='';
    if(mobile.matches)tree.open=false;
    draw();
  }
  for(const [key,total] of [...paths].sort(([a],[b])=>a.localeCompare(b,'en',{numeric:true}))){
    const button=document.createElement('button');
    button.dataset.path=key;
    button.style.paddingLeft=10+Math.min(3,key?key.split('/').length-1:0)*13+'px';
    button.innerHTML=icon(key?'folder':'layers')+'<span></span><small>'+total+'</small>';
    button.querySelector('span').textContent=key==='Needs review'?pending:key.split('/').pop()||all;
    button.title=key||all;
    button.onclick=()=>choose(key);
    $('.tree div').append(button);
  }
  keyword.value=search.value=params.get('q')||'';
  cat.value=params.get('category')||'';
  if(!cat.value)cat.selectedIndex=0;
  sort.value=params.get('sort')||'new';
  if(!sort.value)sort.selectedIndex=0;
  review.checked=params.get('review')==='1';
  const sorts={
    new:(a,b)=>b.ts-a.ts||b.id-a.id,old:(a,b)=>a.ts-b.ts||a.id-b.id,
    name:(a,b)=>a.fileName.localeCompare(b.fileName,undefined,{numeric:true}),
    low:(a,b)=>a.confidence-b.confidence
  };
  function draw(){
    const state=new URLSearchParams();
    for(const [k,v] of Object.entries({path,floor,q:keyword.value,category:cat.value,sort:sort.value==='new'?'':sort.value,review:review.checked?'1':''}))if(v)state.set(k,v);
    history.replaceState(null,'','#/app/browse'+(state.size?'?'+state:''));
    const q=keyword.value.trim().toLowerCase();
    visible=photos.filter(p=>{
      if(path&&!folderName(p).startsWith(path+'/'))return false;
      if(floor&&floorOf(p)!==Number(floor))return false;
      if(cat.value&&p.category!==cat.value)return false;
      if(review.checked&&!needsReview(p))return false;
      return !q||[p.fileName,p.indexCode,p.point,p.folderPath,p.category,'floor '+floorOf(p),'ชั้น '+floorOf(p)].join(' ').toLowerCase().includes(q);
    }).sort(sorts[sort.value]);
    zip.disabled=!visible.length;
    for(const btn of tree.querySelectorAll('button'))btn.setAttribute('aria-pressed',String(btn.dataset.path===path));
    $('.crumbs').replaceChildren();
    const parts=path?path.split('/'):[];
    [all,...parts].forEach((part,i)=>{
      const b=document.createElement('button');
      b.textContent=part==='Needs review'?pending:part;
      b.onclick=()=>choose(parts.slice(0,i).join('/'));
      $('.crumbs').append(b);
    });
    if(floor){
      const b=document.createElement('button');
      b.textContent=t('ชั้น ','Floor ')+floor+' ×';
      b.onclick=()=>{floor='';draw()};
      $('.crumbs').append(b);
    }
    $('.result-total').textContent=visible.length+t(' รูป',' photos');
    observer.disconnect();
    const keep=new Set(visible.map(p=>p.id));
    for(const id of urls.keys())if(!keep.has(id))release(id);
    grid.replaceChildren();
    for(const photo of visible){
      const btn=document.createElement('button');
      btn.className='photo-card';
      btn.innerHTML='<div class="photo-tile"><div class="thumb"></div><span class="file-tag"></span></div><div class="photo-name"></div><small></small>';
      const thumb=btn.querySelector('.thumb');
      thumb.photo=photo;
      const badge=btn.querySelector('.file-tag');
      badge.textContent=needsReview(photo)?pending:photo.category;
      badge.dataset.category=needsReview(photo)?'review':photo.category;
      btn.querySelector('.photo-name').textContent=photo.fileName;
      btn.querySelector('small').textContent=(photo.buildingFolder||'—')+' · '+Math.round(photo.confidence*100)+'%';
      btn.title=photo.fileName;
      btn.onclick=()=>open(photo);
      grid.append(btn);
      observer.observe(thumb);
    }
    if(!visible.length){
      grid.innerHTML=`<div class="db-empty">${photos.length?t('ไม่พบรูปที่ตรงกับตัวกรอง','No matching photos'):t('ยังไม่มีรูปในบัญชีนี้','No photos yet')}<br><a class="back" href="#/app/upload">${t('อัปโหลดรูป','Upload photos')} →</a></div>`;
    }
  }
  keyword.oninput=()=>{search.value=keyword.value;draw()};
  search.oninput=()=>{keyword.value=search.value;draw()};
  cat.onchange=sort.onchange=review.onchange=draw;
  draw();

  function open(photo){
    selected=photo;
    $('.modal-top h2').textContent=photo.fileName;
    $('.current-folder').textContent=photo.folderPath||pending;
    fields.code.value=photo.indexCode||'';
    fields.point.value=photo.point||'';
    fields.category.value=photo.category||'Onsite';
    fields.destination.value='';
    $('#photo-edit [role=alert]').textContent='';
    preview($('.large-photo'),photo);
    modal.showModal();
  }
  $('.close-photo').onclick=()=>modal.close();
  function download(url,name){
    const link=document.createElement('a');
    link.href=url;link.download=name;link.click();
  }
  $('.download-original').onclick=async()=>{
    try{download(await src(selected.id),selected.fileName)}
    catch{$('#photo-edit [role=alert]').textContent=failure}
  };
  async function change(action){
    const body=Object.fromEntries(new FormData(form));
    const id=selected.id;
    const buttons=modal.querySelectorAll('button');
    buttons.forEach(b=>b.disabled=true);
    modal.oncancel=e=>e.preventDefault();
    try{
      const result=await (await endpoint(action,{id,...body})).json();
      if(signal.aborted)return;
      const target=action==='photoSave'?'#/app/browse?path='+encodeURIComponent(result.folder.replace(/\/$/,'')):location.hash;
      if(target===location.hash)window.dispatchEvent(new HashChangeEvent('hashchange'));
      else location.replace(target);
    }catch(error){
      $('#photo-edit [role=alert]').textContent=error.message||failure;
    }finally{
      buttons.forEach(b=>b.disabled=false);
      modal.oncancel=null;
    }
  }
  form.onsubmit=e=>{e.preventDefault();if(!viewer)change('photoSave')};
  if(!viewer)$('#delete-photo').onclick=()=>{
    if(confirm(t('ยืนยันการลบรูปนี้อย่างถาวร?','Permanently delete this photo?')+'\n'+selected.fileName))change('photoDelete');
  };
  zip.onclick=async()=>{
    const ids=visible.map(p=>p.id);
    zip.disabled=true;
    $('.library-note').textContent=t('กำลังสร้าง ZIP…','Creating ZIP…');
    try{
      const blob=await (await endpoint('photoZip',{ids})).blob();
      const url=URL.createObjectURL(blob);
      download(url,'PhotoSort.zip');
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      $('.library-note').textContent=t('สร้าง ZIP แล้ว · ','ZIP ready · ')+ids.length+t(' รูป',' photos');
    }catch{$('.library-note').textContent=failure}
    finally{zip.disabled=!visible.length}
  };
}
