import {uploadPage,clearQueue} from './upload.js';
import {browsePage,floorOf} from './browse.js';
import {profilePage} from './profile.js';
import {settingsPage} from './settings.js';
import {adminPage} from './admin.js';
const paths={
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  tower:'M2 21h20M5 21V4l10-2v19m0-12h5v12M9 7h2m-2 4h2m-2 4h2',
  upload:'M12 16V3m-5 5 5-5 5 5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  person:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2q0-5 8-5t8 5v2',
  settings:'M3 6h4m4 0h10M3 18h10m4 0h4M11 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0m6 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  admin:'M12 2l9 4v5q0 7-9 11-9-4-9-11V6zM8 12l3 3 5-6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
  bell:'M5 10a7 7 0 0 1 14 0v4l2 3H3l2-3zM10 20q2 3 4 0',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
  menu:'M3 6h18M3 12h18M3 18h18',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  chat:'M21 11q0 8-9 8H9l-6 3 1-6Q2 14 2 11q0-8 10-8t9 8M8 11h.1m4 0h.1m4 0h.1'
};
const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const review=p=>!p.indexCode||Number(p.confidence)<.7;
const counts=(photos,key)=>{
  const groups=new Map();
  for(const p of photos)if(p[key])groups.set(p[key],(groups.get(p[key])||0)+1);
  return [...groups].sort((a,b)=>b[1]-a[1]);
};

export async function dashboardPage(root,t,sharedIcon,signal,page){
  const upload=page==='app/upload',browse=page==='app/browse',city=page==='app/buildings';
  const profile=page==='app/profile';
  const admin=page==='app/admin';
  const settings=page==='app/settings'||page==='account';
  const $=selector=>root.querySelector(selector);
  const icon=k=>paths[k]?`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`:sharedIcon(k);
  const title=t('ภาพรวม','Overview');
  document.title=(settings?t('ตั้งค่า','Settings'):profile?t('โปรไฟล์','Profile'):city?t('อาคาร 3 มิติ','3D buildings'):upload?t('อัปโหลดรูป','Upload photos'):browse?t('โฟลเดอร์รูป','Photo folders'):title)+' | PhotoSort';
  const request=async (action,trackPage=false)=>{
    const res=await fetch('api/auth.php',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,page:trackPage?page:undefined}),signal:AbortSignal.any([signal,AbortSignal.timeout(10000)])});
    if(res.status===401)return {};
    if(!res.ok)throw Error();
    return res.json();
  };
  root.innerHTML=`<div class="db-loading">${t('กำลังโหลดภาพรวม…','Loading overview…')}</div>`;
  let data;
  try{data=await request(profile?'profile':'dashboard',true)}catch{
    if(signal.aborted)return;
    root.innerHTML=`<div class="db-loading">${t('ตรวจสอบ Apache และ MySQL ใน XAMPP','Check Apache and MySQL in XAMPP')}
      <button class="primary">${t('ลองอีกครั้ง','Retry')}</button></div>`;
    $('button').onclick=()=>dashboardPage(root,t,sharedIcon,signal,page);
    return;
  }
  if(signal.aborted)return;
  const {user,photos,logins}=data;
  if(!user){clearQueue();return location.replace('#/login')}
  if(!user.onboarded && !(admin&&user.role!=='admin'))return location.replace('#/app/welcome');
  const activeNav=admin?'admin':settings?'settings':profile?'person':city?'tower':upload?'upload':browse?'folder':'grid';
  const categories=counts(photos,'category'),buildings=counts(photos,'buildingFolder');
  const pending=photos.filter(review).length;
  const unclassified=photos.filter(p=>!p.category).length;
  const palette=['#8584ff','#51d9b6','#67b9ff','#ffb66e'];
  const groups=[...categories];
  if(unclassified)groups.push([t('ยังไม่จัดหมวด','Unclassified'),unclassified]);
  let angle=0;
  const gradient=groups.map(([,n],i)=>{
    const start=angle;
    angle+=360*n/photos.length;
    return palette[i%4]+' '+start+'deg '+angle+'deg';
  }).join(',');
  const links=[
    ['grid',title],['tower',t('อาคาร 3 มิติ','3D buildings')],['upload',t('อัปโหลดรูป','Upload photos')],
    ['folder',t('โฟลเดอร์รูป','Photo folders')],['person',t('โปรไฟล์','Profile')],['settings',t('ตั้งค่า','Settings')],
    ...(user.role==='admin'?[['admin',t('หลังบ้าน','Admin')]]:[]),['help',t('ช่วยเหลือ','Help')]
  ];
  const cards=[
    ['image',t('รูปทั้งหมด','Total photos'),photos.length,'all'],
    ['tower',t('อาคาร','Buildings'),buildings.length,'buildingFolder'],
    ['layers',t('หมวดหมู่','Categories'),categories.length,'category'],
    ['clock',t('รอตรวจสอบ','Pending review'),pending,'review']
  ];
  const lang=document.documentElement.lang;
  const date=new Intl.DateTimeFormat(lang,{day:'numeric',month:'short',year:'numeric'});
  const stamp=new Intl.DateTimeFormat(lang,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const search=t('ค้นหาอินเด็กซ์โค้ด ตึก ชั้น หรือชื่อไฟล์','Search index, building, floor or filename');
  const pendingText=t('มี '+pending+' รูปที่ความมั่นใจต่ำ ต้องตรวจสอบ',pending+' low-confidence photos need review');
  const brand=document.querySelector('header .brand').outerHTML.replace('id="g"','id="db-g"').replace('url(#g)','url(#db-g)');
  root.innerHTML=`
    <button class="shade" hidden aria-label="${t('ปิดเมนู','Close menu')}"></button>
    <aside class="rail">${brand}
      ${links.map(([key,name],i)=>(i===4?`<div class="rail-title">${t('บัญชี','Account')}</div>`:'')+
        `<button data-nav="${key}" ${key===activeNav?'aria-current="page"':''}>${icon(key)}${name}</button>`).join('')}
      <div class="line-note">${icon('chat')}${t('ส่งรูปผ่าน LINE ได้ด้วย','Send photos with LINE')}<small>${t('ยังไม่ได้เชื่อมต่อ','Not connected')}</small></div>
    </aside>
    <div class="workspace">
      <div class="db-top">
        <button class="hamburger" aria-expanded="false" aria-label="${t('เมนู','Menu')}">${icon('menu')}</button>
        <div class="db-search">${icon('search')}<input type="search" autocomplete="off" aria-label="${search}" placeholder="${search}"><kbd>/</kbd></div>
        <button class="primary db-upload" data-nav="upload" aria-label="${t('อัปโหลด','Upload')}">${icon('upload')}<span>${t('อัปโหลด','Upload')}</span></button>
        <button class="db-bell" aria-expanded="false" aria-label="${t('การแจ้งเตือน','Notifications')}">${icon('bell')}${pending?'<i></i>':''}</button>
        <button class="avatar" aria-expanded="false" aria-label="${t('บัญชี','Account')}">${escape(Array.from(user.firstName)[0])}</button>
        <div class="db-pop notifications" hidden><h3>${t('การแจ้งเตือน','Notifications')}</h3>
          ${pending?`<button data-filter="review">${icon('clock')}${pendingText}</button>`:t('ไม่มีรูปที่รอตรวจสอบ','No photos need review')}</div>
        <div class="db-pop account" hidden><h3>${escape(user.firstName)} · ${escape(user.role)}</h3><small>${escape(user.email)}</small>
          <button data-nav="person">${icon('person')}${t('โปรไฟล์','Profile')}</button>
          <button data-nav="settings">${icon('settings')}${t('ตั้งค่า','Settings')}</button>
          <button data-lang>${icon('globe')}${t('English','ภาษาไทย')}</button>
          <a href="#/app/welcome">${icon('help')}${t('ดูขั้นตอนเริ่มต้น','Welcome guide')}</a>
          <button id="logout">${icon('arrow')}${t('ออกจากระบบ','Sign out')}</button></div>
      </div>
      <div class="db-content">
        <div class="db-heading"><div><h1>${title}</h1><div>${t('สวัสดี','Hello')}, ${escape(user.firstName)}</div></div>
          <time>${date.format(new Date())}</time></div>
        <div class="metrics">${cards.map(([k,name,n,filter],i)=>`<button data-filter="${filter}" style="--tone:${palette[i]}">
          <span>${name}</span><div>${n}</div><div class="tile">${icon(k)}</div></button>`).join('')}</div>
        <div class="db-grid">
          <div class="db-box feed-box"><div class="box-title"><h2></h2><button class="clear"></button></div><div class="db-list" aria-live="polite"></div></div>
          <div class="db-box breakdown"><h2>${t('สัดส่วนหมวดหมู่','Category breakdown')}</h2>
            <div class="ring" style="background:${gradient?'conic-gradient('+gradient+')':'#28334c'}"><div>${photos.length}<small>${t('รูป','Photos')}</small></div></div>
            ${groups.map(([name,n],i)=>`<button class="legend" data-group="${i}"><span style="background:${palette[i%4]}"></span>${escape(name)}<div>${n}</div></button>`).join('')}
            ${!groups.length?`<div class="db-empty">${t('ยังไม่มีรูป','No photos yet')}</div>`:''}
          </div>
        </div>
        <div class="db-note">${photos.some(p=>p.sample)?t('ข้อมูลตัวอย่าง · ','Sample data · '):''}${t('โหมดเดโมบนเครื่องนี้','Local demo')} · <a href="#/privacy">${t('นโยบายความเป็นส่วนตัว','Privacy policy')}</a></div>
      </div>
    </div>
    <dialog class="db-dialog"><h2></h2><p></p><button class="primary">${t('ปิด','Close')}</button></dialog>`;
  const input=$('input'),list=$('.db-list'),clear=$('.clear');
  const events=[...photos,...logins].sort((a,b)=>b.ts-a.ts).slice(0,6);
  const activity=t('กิจกรรมล่าสุด','Recent activity');
  const methods={password:t('รหัสผ่าน','Password'),email:t('รหัสครั้งเดียว','One-time code'),'google-demo':t('Google จำลอง','Google demo')};
  const noFolder=t('รอตรวจสอบ','Pending review');
  function row(k,name,detail,right){
    return `<div class="db-row"><div class="tile">${icon(k)}</div><div class="db-item"><div title="${escape(name)}">${escape(name)}</div><small title="${escape(detail)}">${escape(detail)}</small></div><time>${escape(right)}</time></div>`;
  }
  function show(filter='',group){
    const query=input.value.trim().toLowerCase();
    const searching=!!(filter||query);
    $('.box-title h2').textContent=query?t('ผลการค้นหา','Search results'):filter==='group'?groups[group][0]:cards.find(c=>c[3]===filter)?.[1]||activity;
    clear.textContent=searching?t('กลับไปดูกิจกรรม','Back to activity'):t('ดูรูปทั้งหมด','All photos');
    clear.onclick=()=>{if(!searching){location.hash='/app/browse';return}input.value='';showUpload(true);show()};
    let items=searching?photos:events;
    if(query)items=photos.filter(p=>{
      const floor=floorOf(p);
      return [p.fileName,p.indexCode,p.buildingFolder,p.folderPath,p.category,p.point,
        floor?'ชั้น '+floor+' ชั้น'+floor+' floor '+floor:''].join(' ').toLowerCase().includes(query);
    });
    if(filter==='review')items=photos.filter(review);
    if(filter==='group')items=photos.filter(p=>p.category===groups[group][0]||(!p.category&&group===categories.length));
    const grouped=filter==='buildingFolder'?buildings:filter==='category'?categories:null;
    if(grouped)list.innerHTML=grouped.map(([name,n])=>row(filter==='category'?'layers':'tower',name,'',n+' '+t('รูป','photos'))).join('');
    else list.innerHTML=items.map(item=>{
      const when=stamp.format(item.ts*1000);
      if(item.method)return row(item.success?'person':'clock',item.success?t('เข้าสู่ระบบสำเร็จ','Signed in'):t('เข้าสู่ระบบไม่สำเร็จ','Sign-in failed'),methods[item.method]||item.method,when);
      return row(review(item)?'clock':'image',item.fileName,
        (item.folderPath||noFolder)+' · '+Math.round(item.confidence*100)+'%',when);
    }).join('');
    if(!list.children.length)list.innerHTML=`<div class="db-empty">${query?t('ไม่พบรูปที่ตรงกับคำค้น','No matching photos'):t('ยังไม่มีรายการ','Nothing here yet')}</div>`;
  }
  let uploadRoot;
  show();
  if(upload){
    uploadRoot=document.createElement('div');
    uploadRoot.className='db-content upload-page';
    $('.workspace').append(uploadRoot);
    uploadPage(uploadRoot,user,t,icon,signal);
  }
  function showUpload(active){
    if(!uploadRoot)return;
    $('.db-content').hidden=active;
    uploadRoot.hidden=!active;
  }
  showUpload(true);
  input.oninput=()=>{showUpload(!input.value);show()};
  if(browse){
    $('.db-content').hidden=true;
    const library=document.createElement('div');
    library.className='db-content library';
    $('.workspace').append(library);
    browsePage(library,data,t,icon,signal,input);
  }
  if(profile||settings||admin){
    $('.db-content').hidden=true;
    const account=document.createElement('div');
    account.className='db-content '+(admin?'admin-page':settings?'settings':'profile');
    $('.workspace').append(account);
    if(admin)adminPage(account,user,t,icon,signal);
    else if(settings)settingsPage(account,user,t,icon,signal,clearQueue,page==='account');
    else profilePage(account,data,t,icon,request,signal);
    input.oninput=null;
    input.onkeydown=e=>{
      if(e.key==='Enter'&&input.value.trim())location.hash='/app/browse?q='+encodeURIComponent(input.value.trim());
    };
  }
  if(city){
    $('.db-content').hidden=true;
    const explorer=document.createElement('div');
    explorer.className='db-content buildings';
    $('.workspace').append(explorer);
    import('./buildings.js').then(({buildingsPage})=>{
      if(!signal.aborted)buildingsPage(explorer,photos,t,icon,signal,input,user.id);
    }).catch(()=>{explorer.textContent=t('โหลดแบบจำลองไม่ได้ กรุณารีเฟรชหน้าเว็บ','Unable to load buildings. Reload the page.')});
  }
  const drawer=open=>{
    root.classList.toggle('drawer',open);
    $('.shade').hidden=!open;
    $('.hamburger').ariaExpanded=String(open);
  };
  function menus(active){
    for(const [trigger,box] of [['.avatar','.account'],['.db-bell','.notifications']]){
      const open=active===trigger&&$(box).hidden;
      $(box).hidden=!open;
      $(trigger).ariaExpanded=String(open);
    }
  }
  const modal=$('dialog');
  function notice(name,text){
    $('dialog h2').textContent=name;
    $('dialog p').textContent=text;
    modal.showModal();
  }
  $('dialog button').onclick=()=>modal.close();
  root.onclick=async event=>{
    const btn=event.target.closest('button');
    menus(btn?.matches('.avatar')?'.avatar':btn?.matches('.db-bell')?'.db-bell':null);
    if(!btn)return;
    drawer(btn.matches('.hamburger'));
    const {nav,filter,group}=btn.dataset;
    if(nav==='admin'){
      location.hash='/app/admin';
    }else if(nav==='settings'){
      location.hash='/app/settings';
    }else if(nav==='person'){
      location.hash='/app/profile';
    }else if(nav==='tower'){
      if(city)$('#city-reset')?.click();
      else location.hash='/app/buildings';
    }else if(nav==='upload'){
      if(!upload){location.hash='/app/upload';return}
      input.value='';showUpload(true);window.scrollTo(0,0);
      $('#choose-files')?.click();
    }else if(nav==='folder'||filter==='all'||filter==='review'){
      location.hash='/app/browse'+(filter==='review'?'?review=1':'');
    }else if(nav==='grid'&&(upload||browse||city||profile||settings||admin)){
      location.hash='/app';
    }else if(nav==='grid'||filter||group!==undefined){
      showUpload(false);
      input.value='';
      show(group!==undefined?'group':filter,Number(group));
      if(nav==='grid')window.scrollTo(0,0);
      else $('.feed-box').scrollIntoView({block:'nearest'});
    }else if(nav){
      const name=links.find(([key])=>key===nav)[1];
      notice(name,nav==='help'?t('กด / เพื่อค้นหาชื่อไฟล์ รหัสงาน ตึก หรือชั้น เลือกการ์ดสถิติเพื่อดูรายการ และเปิดเมนูบัญชีเพื่อเปลี่ยนภาษา','Press / to search. Select a stat card to see its records. Open the account menu to change language.'):
        t('หน้านี้ยังไม่เปิดใช้งานในเวอร์ชันเดโม','This page is not available in the current demo.'));
    }else if(btn.hasAttribute('data-lang'))document.querySelector('#lang').click();
    else if(btn.id==='logout'){
      try{await request('logout');clearQueue();if(!signal.aborted)location.replace('#/login')}
      catch{if(!signal.aborted)notice(t('ออกจากระบบ','Sign out'),t('กรุณาลองอีกครั้ง','Please try again.'))}
    }
  };
  document.addEventListener('keydown',e=>{
    if(root.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){menus();drawer(false)}
    if(e.key==='/'&&!e.target.matches('input,select,textarea')&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
      e.preventDefault();menus();drawer(false);input.focus();
    }
  },{signal});
  signal.addEventListener('abort',()=>{root.onclick=null;root.classList.remove('drawer')},{once:true});
}
