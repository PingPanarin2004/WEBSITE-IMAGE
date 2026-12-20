import {expand} from './archive.js';
import {analyze,remember,describe,teach,exampleCount} from './vision.js';
let owner;
const queue=[];
export function clearQueue(){
  for(const item of queue)URL.revokeObjectURL(item.url);
  queue.length=0;
  owner=null;
}
const categories=['Graphic','IVIVA','Onsite'];
const accept='.jpg,.jpeg,.png,.heic,.zip';
function metadata({file,code,point,category,path,ai}){
  return {fileName:file.name,code,point,category,sourcePath:path,visualScore:ai?.score??0};
}

export function uploadPage(root,user,t,icon,signal){
  if(owner!==user.id)clearQueue();
  owner=user.id;
  const $=s=>root.querySelector(s);
  const title=t('อัปโหลดรูป','Upload photos');
  const back=`<a class="back" href="#/app">← ${t('ภาพรวม','Overview')}</a>`;
  root.innerHTML=`<div class="db-heading"><h1>${title}</h1>${back}</div>`;
  if(user.role==='viewer'){
    root.insertAdjacentHTML('beforeend',`<div class="db-box">${t('บัญชีผู้ดูไม่มีสิทธิ์อัปโหลดรูป','Viewers cannot upload photos.')}</div>`);
    return;
  }
  const codeLabel=t('รหัสอ้างอิง Index code','Index code');
  const pointLabel=t('พอยต์ (ถ้ามี)','Point (optional)');
  const needs=t('ต้องตรวจสอบ','Needs review');
  const uploadAll=t('อัปโหลดทั้งหมด','Upload all');
  const messages={
    rules:t('กฎเปลี่ยนแล้ว โปรดตรวจโฟลเดอร์ใหม่ก่อนอัปโหลด','Rules changed. Review the updated folder before uploading.'),
    type:t('ไฟล์ไม่ใช่รูป JPG, PNG หรือ HEIC ที่รองรับ','Unsupported or invalid JPG, PNG or HEIC.'),
    size:t('ขนาดไฟล์เกินที่ XAMPP กำหนด','File exceeds the XAMPP size limit.'),
    invalid:t('ตรวจสอบรหัสและพอยต์','Check the index code and point.'),
    storage:t('บันทึกไฟล์ไม่ได้ ตรวจสอบพื้นที่จัดเก็บ','Cannot save the file. Check storage.'),
    permission:t('บัญชีนี้ไม่มีสิทธิ์อัปโหลด','This account cannot upload.'),
    server:t('เชื่อมต่อไม่ได้ กรุณาลองอีกครั้ง','Connection failed. Try again.'),
    session:t('เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง','Session expired. Sign in again.')
  };
  root.insertAdjacentHTML('beforeend',`
    <fieldset class="upload-fields">
      <div class="db-box upload-source">
        <div class="defaults">
          <div><label for="default-code">${codeLabel}</label><input id="default-code" maxlength="100" placeholder="002-026-CR33"></div>
          <div><label for="default-point">${pointLabel}</label><input id="default-point" maxlength="40" placeholder="Relay 3"></div>
        </div>
        <div class="upload-hint">${t('เว้นว่างเพื่อแยกหลายรหัสจากชื่อไฟล์หรือโฟลเดอร์ เช่น','Leave blank to detect codes from filenames or folders, e.g.')} 002-026-CR33/Relay 3/photo.jpg</div>
        <div class="dropzone">
          <div class="upload-symbol">${icon('upload')}</div>
          <h2>${t('วางรูปหรือไฟล์ ZIP ที่นี่','Drop photos or ZIP archives here')}</h2>
          <div class="upload-hint">JPG · PNG · HEIC · ZIP · 500 ${t('รูปต่อครั้ง','images per batch')} · 256 MB</div>
          <div class="pick-actions">
            <button class="primary" id="choose-files">${icon('image')}${t('เลือกรูป','Choose photos')}</button>
            <button id="choose-folder">${icon('folder')}${t('เลือกโฟลเดอร์','Choose folder')}</button>
          </div>
          <input id="file-input" type="file" accept="${accept}" multiple hidden>
          <input id="zip-input" type="file" accept=".zip" multiple hidden>
          <input id="folder-input" type="file" accept="${accept}" multiple webkitdirectory hidden>
        </div>
      </div>
      <div class="vision-note">${t('AI เปรียบเทียบภาพในเครื่อง คะแนนเป็นความมั่นใจสัมพัทธ์ เลือกหมวดให้ภาพที่ต้องตรวจสอบ ระบบจะจำลักษณะภาพที่ยืนยันในเบราว์เซอร์นี้เมื่ออัปโหลดสำเร็จ','Local AI scores are relative. Choose a category for flagged images. Confirmed examples are learned locally after upload.')}</div>
      <details class="teach">
        <summary>${t('สอน AI ด้วยภาพตัวอย่างของคุณ','Teach with your own examples')}</summary>
        <p>${t('เลือกหมวดแล้วเพิ่มรูปที่รู้คำตอบก่อนนำเข้างานจริง ใช้กับการเลือกไฟล์ครั้งถัดไป เก็บเฉพาะข้อมูลลักษณะภาพ 120 ตัวอย่างล่าสุดต่อบัญชีบนเครื่องนี้','Choose one category and add known examples before importing a batch. Applies to future selections. Only the latest 120 feature vectors per account are stored locally.')}</p>
        <div class="pick-actions"></div>
        <input type="file" accept=".jpg,.jpeg,.png" multiple hidden id="teach-files">
        <div role="status"></div>
      </details>
      <div class="batch-report" aria-live="polite"></div>
      <div class="selection-warning" role="alert"></div>
      <div class="queue-header"><h2></h2><button id="clear-queue">${t('ล้างรายการ','Clear queue')}</button></div>
      <div class="queue-groups"></div>
    </fieldset>
    <div class="upload-state" role="status"></div>
    <div class="upload-bottom"><div></div><button class="primary" id="send-all">${icon('upload')}${uploadAll}</button></div>`);
  const zone=$('.dropzone'),groups=$('.queue-groups'),send=$('#send-all'),status=$('.upload-state');
  const warning=$('.selection-warning');
  let revision=0,timer,busy=false,loading=false;
  const blocked=item=>!item.info||item.info.needsCode||!item.info.pointOk||item.review;
  $('.pick-actions').insertAdjacentHTML('beforeend','<button id="choose-zip">+ ZIP</button>');
  const training=$('#teach-files'),note=$('.teach [role=status]');
  let label;
  function showExamples(){
    $('.teach .pick-actions').replaceChildren(...categories.map(c=>{
      const button=document.createElement('button');
      button.textContent='+ '+c+' ('+exampleCount(user.id,c)+')';
      button.onclick=()=>{label=c;training.click()};
      return button;
    }));
  }
  showExamples();
  training.onchange=async()=>{
    const files=[...training.files];training.value='';
    if(busy||!label||!files.length)return;
    busy=true;totals();$('.upload-fields').disabled=true;
    let done=0;
    try{
      for(const file of files.slice(0,120)){
        if(signal.aborted)return;
        if(file.size>=40*1024*1024)continue;
        note.textContent=label+' · '+file.name;
        try{
          const features=await describe(file);
          if(signal.aborted)return;
          teach(user.id,label,features);done++;
        }catch{ /* Do not learn undecodable files. */ }
      }
      showExamples();
      note.textContent=label+' · '+t('อ่านและบันทึกได้ ','Processed ')+done+' / '+files.length;
    }finally{
      busy=false;$('.upload-fields').disabled=false;totals();
    }
  };
  function totals(){
    const count=queue.filter(blocked).length;
    const summary=$('.batch-report');
    summary.hidden=!queue.length;
    const codes=new Set(queue.map(item=>item.info?.code).filter(Boolean));
    summary.textContent=[codes.size+' Index Code',...categories.map(c=>c+' '+queue.filter(i=>i.category===c&&!i.review).length),needs+' '+count+' ('+Math.round(count*100/(queue.length||1))+'%)'].join('  ·  ');
    $('.queue-header h2').textContent=t('ตรวจสอบก่อนอัปโหลด','Review queue')+' ('+queue.length+')';
    $('#clear-queue').hidden=!queue.length;
    $('.upload-bottom').hidden=!queue.length;
    $('.upload-bottom div').textContent=loading?t('กำลังจัดกลุ่ม…','Grouping…'):count?
      t('ต้องตรวจสอบ '+count+' รูป ก่อนอัปโหลด',count+' photos need review before upload'):
      t('พร้อมอัปโหลด '+queue.length+' รูป',queue.length+' photos ready');
    send.disabled=busy||loading||!queue.length||count>0;
  }
  function remove(item){
    queue.splice(queue.indexOf(item),1);
    URL.revokeObjectURL(item.url);
  }
  function row(item){
    const info=item.info;
    const node=document.createElement('div');
    node.className='queue-row';
    node.innerHTML=`
      <div class="preview"><img alt="" loading="lazy"></div>
      <div class="file-info"><div class="filename"></div><span class="file-tag"></span><small></small></div>
      <select aria-label="${t('หมวดหมู่','Category')}">${categories.map(c=>'<option>'+c+'</option>').join('')}</select>
      <input class="item-code" aria-label="${codeLabel}" placeholder="Index code" maxlength="100">
      <input class="item-point" aria-label="${pointLabel}" placeholder="Relay" maxlength="40">
      <button class="remove-file" aria-label="${t('นำออก','Remove')}">×</button>`;
    const get=s=>node.querySelector(s);
    const img=get('img');
    img.onerror=()=>{get('.preview').textContent=item.file.name.split('.').pop().toUpperCase()};
    img.src=item.url;
    get('.filename').textContent=item.file.name;
    get('.filename').title=item.path;
    get('.file-tag').textContent=item.ai?'AI · '+item.ai.category+' '+Math.round(item.ai.score*100)+'%':t('วิเคราะห์ไม่ได้','No visual result');
    get('.file-tag').dataset.category=info.category;
    get('small').textContent=item.error?messages[item.error]||messages.server:info.needsCode?
      needs+' · '+t('กรอกรหัสเอง','Enter code manually'):!info.pointOk?messages.invalid:item.review?
      t('เลือกหมวดเพื่อยืนยัน','Choose category to confirm'):item.confirmed?t('ยืนยันแล้ว','Confirmed'):'';
    node.classList.toggle('flagged',!!item.review);
    const code=get('.item-code'),point=get('.item-point'),category=get('select');
    code.value=item.code??info.code;
    point.value=item.point??info.point;
    if(item.review){
      const placeholder=new Option(needs,'');
      placeholder.disabled=true;category.prepend(placeholder);
    }
    category.value=item.review?'':info.category;
    code.setAttribute('aria-invalid',String(!!info.needsCode));
    point.setAttribute('aria-invalid',String(!info.pointOk));
    code.oninput=()=>edit(item,'code',code.value);
    point.oninput=()=>edit(item,'point',point.value);
    category.onchange=()=>{
      item.confirmed=true;item.review=false;edit(item,'category',category.value);
    };
    get('button').onclick=()=>{remove(item);render()};
    item.node=node;
    return node;
  }
  function render(){
    const active=document.activeElement;
    const focusItem=queue.find(item=>item.node?.contains(active));
    const selector=active?.matches('input')?'.'+active.className:'select';
    const position=active?.selectionStart;
    const folders=new Map();
    groups.replaceChildren();
    for(const item of queue){
      if(!item.info)continue;
      const path=item.review?needs:item.info.folder||needs;
      if(!folders.has(path)){
        const box=document.createElement('div');
        box.className='db-box queue-group';
        box.innerHTML='<h3>'+icon('folder')+'<span></span></h3>';
        box.querySelector('span').textContent=path;
        groups.append(box);
        folders.set(path,box);
      }
      folders.get(path).append(row(item));
    }
    if(focusItem){
      const field=focusItem.node.querySelector(selector);
      field?.focus({preventScroll:true});
      if(position!=null)field?.setSelectionRange(position,position);
    }
    totals();
  }
  async function post(body,json){
    const response=await fetch('api/auth.php',{method:'POST',body:json?JSON.stringify(body):body,
      headers:json?{'Content-Type':'application/json'}:{},signal});
    if(response.status===401)throw Error('session');
    const result=await response.json();
    if(!response.ok)throw Error(result.error||'server');
    return result;
  }
  function edit(item,key,value){
    item[key]=value;item.error=null;item.dirty=true;
    status.textContent='';
    refresh(320);
  }
  function refresh(delay=0){
    const version=++revision;
    clearTimeout(timer);
    loading=true;
    totals();
    timer=setTimeout(async()=>{
      const items=queue.filter(item=>!item.info||item.dirty);
      try{
        for(let i=0;i<items.length;i+=500){
          const batch=items.slice(i,i+500);
          const result=await post({action:'classify',items:batch.map(metadata)},true);
          if(signal.aborted||revision!==version)return;
          batch.forEach((item,j)=>{item.info=result.items[j];item.dirty=false});
        }
        loading=false;
        render();
      }catch(e){
        if(signal.aborted||revision!==version)return;
        status.textContent=messages[e.message]||messages.server;
        const retry=document.createElement('button');
        retry.textContent=t('ลองอีกครั้ง','Retry');
        retry.onclick=()=>{status.textContent='';refresh()};
        status.append(retry);
      }
    },delay);
  }
  async function add(files){
    if(busy||signal.aborted)return;
    busy=true;totals();$('.upload-fields').disabled=true;
    const code=$('#default-code').value.trim()||undefined;
    const point=$('#default-point').value.trim()||undefined;
    const staged=[];
    try{
      const {images,skipped}=await expand([...files],signal,name=>{
        status.textContent=t('กำลังอ่าน ZIP ','Reading ZIP ')+name;
      });
      for(const [i,{file,path}] of images.entries()){
        signal.throwIfAborted();
        status.textContent=t('AI กำลังวิเคราะห์ภาพ ','Analyzing images ')+(i+1)+' / '+images.length;
        let ai;
        try{ai=await analyze(file,user.id)}catch{ /* HEIC may lack a browser decoder. */ }
        const hint=categories.find(c=>path.toLowerCase().replace(/[ _-]/g,'').includes(c.toLowerCase()));
        const review=!ai||ai.uncertain||!!(hint&&ai.category!==hint);
        staged.push({file,path,code,point,ai,review,category:ai?.category});
      }
      signal.throwIfAborted();
      for(const item of staged)queue.push({...item,url:URL.createObjectURL(item.file)});
      warning.textContent=skipped.length?t('ข้าม ZIP หรือรูปที่อ่านไม่ได้/เกินกำหนด ','Skipped invalid or oversized files ')+skipped.length+' · '+skipped.slice(0,6).join(', '):'';
      status.textContent='';
    }catch(error){
      if(!signal.aborted)warning.textContent=t('อ่านไฟล์ไม่ได้ โปรดลองใหม่','Unable to read selection');
    }finally{
      if(!signal.aborted){
        busy=false;$('.upload-fields').disabled=false;refresh();
      }
    }
  }
  for(const [btn,control] of [['#choose-zip','#zip-input'],['#choose-files','#file-input'],['#choose-folder','#folder-input']]){
    $(btn).onclick=()=>$(control).click();
    $(control).onchange=e=>{add(e.target.files);e.target.value=''};
  }
  zone.ondragover=e=>{e.preventDefault();zone.classList.add('over')};
  zone.ondragleave=()=>zone.classList.remove('over');
  zone.ondrop=e=>{e.preventDefault();zone.classList.remove('over');add(e.dataTransfer.files)};
  $('#clear-queue').onclick=()=>{
    if(!confirm(t('ล้างรูปทั้งหมดออกจากคิวนี้หรือไม่','Remove all photos from the queue?')))return;
    for(const item of [...queue])remove(item);
    warning.textContent=status.textContent='';
    refresh();
  };
  send.onclick=async()=>{
    if(busy||loading||queue.some(blocked))return;
    busy=true;totals();$('.upload-fields').disabled=true;
    const batch=[...queue];
    let saved=0;
    for(const [i,item] of batch.entries()){
      status.textContent=t('กำลังอัปโหลด ','Uploading ')+(i+1)+' / '+batch.length;
      const body=new FormData();
      body.append('owner',String(user.id));
      body.append('expectedFolder',item.info.folder);
      body.append('photo',item.file);
      const fields=metadata(item);
      for(const key of ['code','point','category','sourcePath','visualScore'])if(fields[key]!==undefined)body.append(key,fields[key]);
      try{
        await post(body,false);
        if(signal.aborted)return;
        remember(user.id,item);remove(item);saved++;
      }catch(e){
        if(signal.aborted)return;
        item.error=e.message;
        if(e.message==='rules')item.dirty=true;
        if(e.message==='session')break;
      }
    }
    busy=false;$('.upload-fields').disabled=false;showExamples();
    status.textContent=t('อัปโหลดสำเร็จ '+saved+' จาก '+batch.length+' รูป',saved+' of '+batch.length+' photos uploaded');
    status.insertAdjacentHTML('beforeend',' '+back+' <a class="back" href="#/app/browse">'+t('โฟลเดอร์รูป','Photo folders')+' →</a>');
    render();
    if(queue.some(item=>item.dirty))refresh();
  };
  signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
  if(queue.length){queue.forEach(item=>item.dirty=true);refresh()}else render();
}
