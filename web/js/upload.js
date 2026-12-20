let owner;
const queue=[];
export function clearQueue(){
  for(const item of queue)URL.revokeObjectURL(item.url);
  queue.length=0;
  owner=null;
}
const categories=['Graphic','IVIVA','Onsite'];
const accept='.jpg,.jpeg,.png,.heic';
const metadata=({file,code,point,category})=>({fileName:file.name,code,point,category});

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
        <div class="upload-hint">${t('ใช้กับรูปที่เลือกครั้งถัดไป เว้นว่างเพื่ออ่านจากชื่อไฟล์','Applies to the next selection. Leave blank to read filenames.')}</div>
        <div class="dropzone">
          <div class="upload-symbol">${icon('upload')}</div>
          <h2>${t('ลากรูปมาวางที่นี่','Drop photos here')}</h2>
          <div class="upload-hint">JPG · PNG · HEIC</div>
          <div class="pick-actions">
            <button class="primary" id="choose-files">${icon('image')}${t('เลือกรูป','Choose photos')}</button>
            <button id="choose-folder">${icon('folder')}${t('เลือกโฟลเดอร์','Choose folder')}</button>
          </div>
          <input id="file-input" type="file" accept="${accept}" multiple hidden>
          <input id="folder-input" type="file" accept="${accept}" multiple webkitdirectory hidden>
        </div>
      </div>
      <div class="selection-warning" role="alert"></div>
      <div class="queue-header"><h2></h2><button id="clear-queue">${t('ล้างรายการ','Clear queue')}</button></div>
      <div class="queue-groups"></div>
    </fieldset>
    <div class="upload-state" role="status"></div>
    <div class="upload-bottom"><div></div><button class="primary" id="send-all">${icon('upload')}${uploadAll}</button></div>`);
  const zone=$('.dropzone'),groups=$('.queue-groups'),send=$('#send-all'),status=$('.upload-state');
  const warning=$('.selection-warning');
  let revision=0,timer,busy=false,loading=false;
  const blocked=item=>!item.info||item.info.needsCode||!item.info.pointOk;
  function totals(){
    const count=queue.filter(blocked).length;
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
    get('.filename').title=item.file.name;
    get('.file-tag').textContent=info.category+' · '+Math.round(info.score*100)+'%';
    get('.file-tag').dataset.category=info.category;
    get('small').textContent=item.error?messages[item.error]||messages.server:info.needsCode?
      needs+' · '+t('กรอกรหัสเอง','Enter code manually'):!info.pointOk?messages.invalid:'';
    const code=get('.item-code'),point=get('.item-point'),category=get('select');
    code.value=item.code??info.code;
    point.value=item.point??info.point;
    category.value=info.category;
    code.setAttribute('aria-invalid',String(!!info.needsCode));
    point.setAttribute('aria-invalid',String(!info.pointOk));
    code.oninput=()=>edit(item,'code',code.value);
    point.oninput=()=>edit(item,'point',point.value);
    category.onchange=()=>edit(item,'category',category.value);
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
      const path=item.info.folder||needs;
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
  function add(files){
    if(busy)return;
    const code=$('#default-code').value.trim()||undefined;
    const point=$('#default-point').value.trim()||undefined;
    const skipped=[];
    for(const file of files){
      if(!/\.(jpe?g|png|heic)$/i.test(file.name)||!file.size||file.size>=40*1024*1024){
        skipped.push(file.name);continue;
      }
      queue.push({file,code,point,url:URL.createObjectURL(file)});
    }
    warning.textContent=skipped.length?t('ข้ามไฟล์ที่ไม่รองรับหรือขนาดเกินกำหนด • ','Skipped unsupported or oversized files • ')+skipped.join(', '):'';
    status.textContent='';
    refresh();
  }
  for(const [btn,control] of [['#choose-files','#file-input'],['#choose-folder','#folder-input']]){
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
      for(const key of ['code','point','category'])if(item[key]!==undefined)body.append(key,item[key]);
      try{
        await post(body,false);
        if(signal.aborted)return;
        remove(item);saved++;
      }catch(e){
        if(signal.aborted)return;
        item.error=e.message;
        if(e.message==='rules')item.dirty=true;
        if(e.message==='session')break;
      }
    }
    busy=false;$('.upload-fields').disabled=false;
    status.textContent=t('อัปโหลดสำเร็จ '+saved+' จาก '+batch.length+' รูป',saved+' of '+batch.length+' photos uploaded');
    status.insertAdjacentHTML('beforeend',' '+back+' <a class="back" href="#/app/browse">'+t('โฟลเดอร์รูป','Photo folders')+' →</a>');
    render();
    if(queue.some(item=>item.dirty))refresh();
  };
  signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
  if(queue.length){queue.forEach(item=>item.dirty=true);refresh()}else render();
}
