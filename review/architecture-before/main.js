import {firebaseConfig} from './config.js';
import {privacyPage} from './privacy.js';
import {loginPage,leaveLogin} from './login.js';
import {signupPage} from './signup.js';
import {forgotPage} from './forgot.js';
import {welcomePage,missingPage} from './welcome.js';
import {dashboardPage} from './dashboard.js';


const $ = s => document.querySelector(s);
const shapes = {
  cloud:'M6 18a5 5 0 0 1-1-10A7 7 0 0 1 18 9a4.5 4.5 0 0 1 0 9H6Z',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
  sparkle:'M10 4q1 9 9 9-8 1-9 9-1-8-9-9 8 0 9-9ZM19 1v6m-3-3h6',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  check:'M4 12l5 5L20 6',
  layers:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  rotate:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  image:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 17l5-5 4 4 4-5 5 6M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  target:'M22 12a10 10 0 1 1-10-10M17 12a5 5 0 1 1-5-5m0 5 9-9m-4 4V3m0 4h4',
  folder:'M2 19V5q0-1 2-1h5l3 3h8q2 0 2 2v10q0 1-2 1H4q-2 0-2-1Z'
};
const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${shapes[key]}"/></svg>`;
let en = localStorage.getItem('ps.lang')==='en';
const t=(th,english)=>en?english:th;
const fill=(sel,html)=>$(sel).innerHTML=html;
const guide=()=>t('วิธีใช้','How it works'), help=()=>t('ช่วยเหลือ','Help');
function render(){
  document.documentElement.lang=en?'en':'th';
  $('#demo').hidden=Object.keys(firebaseConfig).length>0;
  fill('.info',guide()); fill('.info + .info',help());
  fill('#lang',icon('globe')+(en?'TH':'EN'));
  $('#menu').ariaLabel=t('เมนู','Menu');
  for(const el of document.querySelectorAll('[href="#/login"]')) el.textContent=t('เข้าสู่ระบบ','Sign in');
  fill('nav .primary',t('เริ่มใช้งานฟรี','Get started free'));
  fill('.pill','<img src="one-bangkok.png" alt="One Bangkok">');
  fill('#home h1',t('ระบบคัดแยกและจัดเก็บ<br>รูปภาพผลการทดสอบ<span>อุปกรณ์อัตโนมัติ</span>','Automatic sorting and storage<span>of equipment test photos</span>'));
  fill('#home p',t('PhotoSort อ่านรหัสจากชื่อไฟล์ แล้วจัดรูปทดสอบระบบไฟฟ้าและแสงสว่างเข้าตามอาคาร ชั้น และหมวดหมู่ให้โดยอัตโนมัติ','PhotoSort reads filename codes and automatically files electrical and lighting test photos by building, floor and category.'));
  fill('.actions .primary',t('สร้างบัญชีฟรี','Create free account')+icon('arrow'));
  $('#line-open').title=$('#line-open').ariaLabel=t('ขยาย QR Code สำหรับ LINE','Enlarge LINE QR code');
  fill('#line-title',t('สแกนด้วย LINE','Scan with LINE'));
  fill('#line-dialog button',t('ปิด','Close'));
  fill('.checks',[t('ใช้ได้ทั้งเว็บและ LINE','Web and LINE'),t('ตั้งรหัสผ่านเองได้','Your own password')].map(x=>'<span>'+icon('check')+x+'</span>').join('')+'<a href="#/privacy">'+icon('check')+t('ข้อมูลตาม PDPA','PDPA information')+'</a>');
  fill('footer a',t('นโยบายความเป็นส่วนตัว','Privacy policy'));
  fill('#explode',icon('layers')+t('แยกชั้นอาคาร','Explode floors'));
  fill('#rotate',icon('rotate')+t('หมุนอัตโนมัติ','Auto-rotate'));
  updateView();
  fill('#story',`
    <article><small>02　/　FLOORS</small><h2>${t('จากอาคาร<br>ถึงแต่ละชั้น','Floor by floor')}</h2>
    <p>${t('รหัสในชื่อไฟล์ช่วยระบุอาคารและชั้น เพื่อเปิดดูภาพทดสอบในพื้นที่เดียวกันได้ทันที','Filename codes bring test photos from the same building and floor together.')}</p></article>
    <article><small>03　/　INDEX CODE</small><h2>${t('แยกชั้นให้เห็น<br>ถึงอุปกรณ์','Down to each device')}</h2>
    <p>Building → Floor → Equipment → Index Code</p>
    <div id="feed"><strong></strong><div id="files"></div></div></article>
    <article><small>04　/　GALLERY</small><h2>${t('ภาพงานระบบ<br>แยกตามหมวด','One gallery.<br>Three categories.')}</h2>
    <div id="stats">${['Graphic','Onsite','IVIVA'].map((cat,i)=>`<figure><svg viewBox="0 0 120 95" aria-hidden="true">${[
    '<path d="M12 15H108V80H12ZM44 15V52H80V15M12 60H44M80 65H108M24 30H34M92 30H102M60 52V80"/><path stroke="#fac580" d="M28 35V57H57V30H95"/>',
    '<path d="M24 10H96V85H24ZM60 10V85M31 19H52V31H31ZM68 19H89V31H68ZM51 47V59M69 47V59M29 71H54M66 71H91M29 76H54M66 76H91"/><circle fill="#ffd397" cx="41" cy="42" r="3"/>',
    '<path d="M12 15H108V80H12ZM12 28H108M39 28V80M20 39H30M20 49H30M20 59H30M49 69H99"/><path stroke="#8ee3ce" d="M48 58L59 46L67 53L79 37L90 48L99 42"/>'
    ][i]}</svg>${cat}</figure>`).join('')}</div></article>
    <article><small>05　/　PHOTOSORT AI</small><h2>${t('จัดการทุกภาพ<br>ในอาคารของคุณ','Your building.<br>Every photo.')}</h2>
    <a class="primary" href="#/login">${t('เข้าสู่ระบบ','Sign in')}${icon('arrow')}</a></article>`);
  fill('#feed strong',t('ตัวอย่างการจัดหมวดหมู่','Classification examples'));
  fill('#files',[['002-026-CR33.jpg','O02 / Floor 26','IVIVA'],['002-008-ZN04.jpg','O02','Graphic'],['CUP-002-0007.jpg','ABB CUB / Relay 6','Onsite']].map(([file,path,cat])=>
    `<div><em>${icon('image')}</em><div>${file}<small>→ &nbsp;${path}</small></div><label>${cat}</label></div>`).join(''));
  route();
}
let lastPage='';
let dashboardController;
function route(){
  $('nav').classList.remove('open');
  $('#menu').ariaExpanded='false';
  const page=location.hash && !location.hash.startsWith('#/')?'404':location.hash.slice(2).split('?')[0];
  const modal=$('dialog');
  $('#line-dialog').close();
  const privacy=page==='privacy';
  const login=page==='login';
  const signup=page==='signup';
  const forgot=page==='forgot';
  const auth=login||signup||forgot;
  const welcome=page==='app/welcome';
  const dashboard=['app','app/upload','app/browse','app/buildings','app/profile','app/settings','app/admin','account'].includes(page);
  const missing=!!page&&!auth&&!privacy&&!welcome&&!dashboard&&!['help','guide'].includes(page);
  dashboardController?.abort();
  $('#dashboard').hidden=!dashboard;
  $('#dashboard').replaceChildren();
  $('header').hidden=dashboard;
  if(!missing) lastPage=page;
  document.body.classList.toggle('in-app',welcome);
  $('#welcome').hidden=!welcome;
  $('#missing').hidden=!missing;
  if(!welcome)$('#welcome').replaceChildren();
  const changed=$('#signin').dataset.page!==page;
  $('#signin').dataset.page=page;
  if(!login)leaveLogin();
  if(changed){
    $('#panel').replaceChildren();
    $('#panel').removeAttribute('aria-busy');
  }
  $('#demo').hidden=dashboard||Object.keys(firebaseConfig).length>0;
  if(!Object.keys(firebaseConfig).length){
    fill('#demo',icon('cloud')+(auth||privacy||welcome
      ?t('โหมดเดโม: บัญชีและประวัติเข้าสู่ระบบเก็บใน MySQL บนเครื่องนี้','Demo mode: accounts and sign-in history are stored in local MySQL')
      :t('โหมดเดโม: ข้อมูลเก็บในเบราว์เซอร์นี้เท่านั้น','Demo mode: Data is stored in this browser only')));
  }
  $('#home').hidden=privacy||auth||missing||welcome||dashboard;
  $('#signin').hidden=!auth;
  if(auth) $('#login-city').append($('#city'));
  else $('.visual').prepend($('#city'));
  $('#privacy').hidden=!privacy;
  $('footer').hidden=privacy||dashboard;
  document.title=privacy?$('footer a').textContent+' | PhotoSort':'PhotoSort | Commissioning';
  if(missing)missingPage($('#missing'),t,lastPage);
  if(welcome)welcomePage($('#welcome'),t,icon);
  if(dashboard){
    dashboardController=new AbortController();
    dashboardPage($('#dashboard'),t,icon,dashboardController.signal,page);
  }
  if(privacy) privacyPage($('#privacy'),t);
  if(signup)signupPage($('#panel'),t);
  if(forgot)forgotPage($('#panel'),t,changed);
  if(login){
    document.title=t('เข้าสู่ระบบ','Sign in')+' | PhotoSort';
    loginPage($('#panel'),t,changed);
  }
  if(changed) window.scrollTo(0,0);
  if(!page||privacy||auth||welcome||dashboard||missing) return modal.close();
  const messages={
    guide:[guide(),t('ใส่รหัสในชื่อไฟล์ เช่น 002-026-CR33.jpg ระบบจะอ่านอาคาร O02 และชั้น 26 จากนั้นตรวจสอบหมวดหมู่ก่อนอัปโหลด','Name a file 002-026-CR33.jpg to identify O02, floor 26. Review its category before uploading.')],
    help:[help(),t('ลองกด “แยกชั้นอาคาร” เพื่อดูแต่ละชั้น หรือกด “หมุนอัตโนมัติ” เพื่อหยุดหรือเริ่มหมุน','Use Explode floors to separate levels. Auto-rotate pauses or resumes rotation.')]
  };
  const [title,body]=messages[page];
  fill('dialog h2',title); fill('dialog div',body); fill('dialog a',t('กลับหน้าแรก','Back home'));
  modal.showModal();
}
$('dialog').oncancel=()=>location.hash='/';
$('#line-open').onclick=()=>$('#line-dialog').showModal();
window.onhashchange=route;
window.addEventListener('photosort:language-reset',()=>{en=false;render()});
$('#lang').onclick=()=>{en=!en;localStorage.setItem('ps.lang',en?'en':'th');render()};
$('#menu').onclick=()=>$('#menu').ariaExpanded=String($('nav').classList.toggle('open'));
const visual=$('#home .visual');
let inStory=false, manualView=null;
function updateView(){
  const model=manualView??inStory;
  visual.classList.toggle('show-model',model);
  $('#view-mode').textContent=model?t('ภาพจริง','Photo'):t('ดูโมเดล 3D','View 3D model');
}
$('#view-mode').onclick=()=>{
  manualView=!visual.classList.contains('show-model');
  updateView();
};
const storyObserver=new IntersectionObserver(([entry])=>{
  const next=entry.boundingClientRect.top<0&&entry.intersectionRatio<.45;
  if(next===inStory)return;
  inStory=next;
  manualView=null;
  updateView();
},{threshold:[0,.45]});
storyObserver.observe($('.chapters>article'));
render();
// Keep the initial form and text independent of the WebGL module.
const cityObserver=new IntersectionObserver(entries=>{
  if(!entries.some(entry=>entry.isIntersecting))return;
  cityObserver.disconnect();
  import('./atrium.js').then(({initCity})=>initCity($('#city'),$('#explode'),$('#rotate')));
});
cityObserver.observe($('#city'));

// Display the existing dashboard totals without changing their accessible value.
const totals=new MutationObserver(records=>{
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  for(const record of records)for(const node of record.addedNodes){
    if(node.nodeType!==1)continue;
    for(const item of node.querySelectorAll('.metrics button>div:first-of-type')){
      const n=Number(item.textContent);
      if(Number.isInteger(n)&&n>0){
        item.style.setProperty('--total',n);
        item.classList.add('count-in');
      }
    }
  }
});
totals.observe($('#dashboard'),{childList:true,subtree:true});
