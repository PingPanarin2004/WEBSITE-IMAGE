const $=s=>document.querySelector(s);
const en=localStorage.getItem('ps.lang')==='en';
const t=(th,eng)=>en?eng:th;
document.documentElement.lang=t('th','en');
$('#lang').textContent=t('EN','TH');
$('#lang').onclick=()=>{
  localStorage.setItem('ps.lang',t('en','th'));
  location.reload();
};
$('#home').textContent=t('เปิด PhotoSort','Open PhotoSort')+' ↗';
$('#sync').textContent=t('ซิงก์จากเว็บ','Sync from web');
$('#read').textContent=t('อ่าน SQL','Read SQL');
$('#csv').textContent=t('ส่งออก CSV','Export CSV');
const tabs={photos:t('รายการรูป','Photos'),groups:t('ตึกและหมวด','Buildings & categories'),
  low:t('ความมั่นใจต่ำ','Low confidence'),users:t('ผู้ใช้','Users'),
  activity:t('กิจกรรม','Activity'),reviews:t('ตรวจผล','Review')};
const names={users:tabs.users,photos:t('รูปภาพ','Photos'),logins:t('เข้าสู่ระบบ','Logins'),
  activity:tabs.activity,audit:t('บันทึกการแก้ไข','Audit')};
const decisions={confirmed:t('ยืนยัน','Confirm'),rejected:t('ปฏิเสธ','Reject')};
const message=$('[role=status]');
let data,key='photos',page=0;
const size=25;
function add(parent,tag,text){
  const node=document.createElement(tag);
  node.textContent=text;
  parent.append(node);
  return node;
}
for(const [id,label] of Object.entries(tabs)){
  const button=add($('nav'),'button',label);
  button.dataset.key=id;
  button.onclick=()=>load('report',id);
}
function render(){
  $('article').hidden=false;
  $('#counts').replaceChildren();
  for(const [id,count] of Object.entries(data.counts)){
    const card=add($('#counts'),'div',names[id]);
    add(card,'strong',count.toLocaleString());
    add(card,'small',id);
  }
  for(const button of document.querySelectorAll('nav button'))
    button.setAttribute('aria-pressed',button.dataset.key===key);
  $('pre').textContent=data.sql+';';
  $('.summary b').textContent=t('ผลลัพธ์','Results')+' · '+tabs[key];
  $('.summary span').textContent=data.rows.length+t(' แถว',' rows');
  const table=$('table');
  table.replaceChildren();
  const header=table.createTHead().insertRow();
  for(const column of data.columns) add(header,'th',column);
  const body=table.createTBody();
  for(const row of data.rows.slice(page*size,(page+1)*size)){
    const tr=body.insertRow();
    for(const column of data.columns){
      const cell=tr.insertCell(),value=row[column];
      if(column==='status'){
        for(const [status,label] of Object.entries(decisions)){
          const button=add(cell,'button',label);
          button.className=status;
          button.setAttribute('aria-pressed',status===value);
          button.onclick=()=>load('review',key,{photo_id:Number(row.id),status});
        }
      }else if(column==='confidence'){
        add(cell,'mark',Number(value*100).toFixed(1)+'%').className=value<0.7?'low':'';
      }else{
        cell.textContent=value??'NULL';
        if(value===null)cell.className='null';
      }
    }
  }
  const pages=Math.ceil(data.rows.length/size);
  $('footer span').textContent=pages?(page+1)+' / '+pages:t('ไม่พบข้อมูล','No results');
  $('#prev').disabled=!page;
  $('#next').disabled=page+1>=pages;
}
async function load(endpoint,query=key,extra={}){
  $('main').inert=true;
  message.textContent=t('กำลังอ่านข้อมูล…','Loading…');
  message.className='';
  try{
    const res=await fetch('api/'+endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({query,...extra}),signal:AbortSignal.timeout(20000)});
    if(!res.ok){
      if([401,403].includes(res.status)){
        data=null;
        $('article').hidden=true;
        $('#counts').replaceChildren();
        message.className='error';
        message.textContent=res.status===401?t('กรุณาเข้าสู่ระบบด้วยบัญชีผู้ดูแล ','Sign in as an administrator '):t('403 · สำหรับผู้ดูแลระบบเท่านั้น','403 · Administrators only');
        if(res.status===401)add(message,'a',t('เข้าสู่ระบบ','Sign in')).href='./#/login';
        return;
      }
      throw Error(res.status);
    }
    data=await res.json();
    key=query;
    if(endpoint!=='review'){
      page=0;
      $('.scroll').scrollLeft=0;
    }else page=Math.min(page,Math.max(0,Math.ceil(data.rows.length/size)-1));
    render();
    message.textContent=endpoint==='sync'?'200 OK · '+data.items+' items':
      endpoint==='review'?t('บันทึกผลตรวจแล้ว','Review saved'):
      t('อ่านจาก MySQL เมื่อ ','Read from MySQL at ')+new Date().toLocaleTimeString();
  }catch{
    message.className='error';
    message.textContent=t('โหลดข้อมูลล่าสุดไม่ได้ กรุณาตรวจสอบ Apache และ MySQL แล้วลองใหม่','Refresh failed. Check Apache and MySQL and retry.');
  }finally{
    $('main').inert=false;
    $('#csv').disabled=!data;
  }
}
$('#prev').onclick=()=>{page--;render()};
$('#next').onclick=()=>{page++;render()};
$('#sync').onclick=()=>load('sync');
$('#read').onclick=()=>load('report');
$('#csv').onclick=()=>{
  function quote(value){
    let text=String(value??'');
    if(/^\s*[=+@-]/.test(text))text="'"+text;
    return '"'+text.replaceAll('"','""')+'"';
  }
  const lines=[data.columns,...data.rows.map(row=>data.columns.map(col=>row[col]))];
  const csv=lines.map(row=>row.map(quote).join(',')).join('\r\n');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
  link.download='photosort-'+key+'.csv';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),10000);
};
load('report');
