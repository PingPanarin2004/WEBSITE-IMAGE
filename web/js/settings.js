import {theme,setTheme} from './theme.js';
import {passkey} from './passkeys.js';

export async function settingsPage(root,user,t,icon,signal,clearQueue,accountOnly){
  const $=s=>root.querySelector(s);
  const msg={
    lastAdmin:t('กรุณาตั้งผู้ดูแลระบบคนอื่นก่อนลบบัญชีนี้','Assign another administrator before deleting this account.'),
    current:t('รหัสผ่านปัจจุบันไม่ถูกต้อง','Incorrect current password.'),
    password:t('ใช้รหัสผ่านอย่างน้อย 8 ตัวอักษร ไม่เกิน 72 ไบต์','Enter at least 8 characters and at most 72 bytes.'),
    confirm:t('รหัสผ่านไม่ตรงกัน','Passwords do not match.'),
    same:t('กรุณาใช้รหัสผ่านใหม่ที่ต่างจากเดิม','Choose a different password.'),
    code:t('รหัสไม่ถูกต้องหรือใช้แล้ว โปรดใช้รหัสถัดไป','Invalid or used code. Try the next code.'),
    email:t('อีเมลไม่ตรงกับบัญชีนี้','The email does not match this account.'),
    url:t('ใช้ Bot URL แบบ HTTPS สาธารณะ พอร์ต 443','Enter a public HTTPS bot URL on port 443.'),
    connection:t('ปลายทางไม่ตอบกลับด้วยสถานะสำเร็จ','The endpoint did not return a successful status.'),
    expired:t('หมดเวลาแล้ว กรุณาเริ่มใหม่','Timed out. Try again.'),
    localhost:t('กรุณาเปิดผ่าน localhost ด้วยเบราว์เซอร์ที่รองรับ Passkey','Use localhost with a passkey-enabled browser.'),
    passkey:t('ยกเลิกหรือยืนยัน Passkey ไม่สำเร็จ','Passkey cancelled or verification failed.'),
    cleanup:t('ลบบัญชีแล้ว แต่ลบไฟล์ไม่ครบ โปรดตรวจสอบ photo-storage','Account removed. Some files remain in photo-storage.'),
    server:t('ทำรายการไม่สำเร็จ กรุณาตรวจสอบ XAMPP','Could not complete request. Check XAMPP.')
  };
  async function api(action,extra={}){
    const response=await fetch('api/auth.php',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...extra,owner:user.id,action}),signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});
    const result=await response.json();
    if(response.status===401&&!signal.aborted)location.replace('#/login');
    if(!response.ok)throw Error(result.error);
    return result;
  }
  let state;
  try{state=await api('settings')}catch{
    if(!signal.aborted)root.textContent=msg.server;
    return;
  }
  const language=document.documentElement.lang;
  const passwordTitle=t('เปลี่ยนรหัสผ่าน','Change password');
  const remove=t('ลบบัญชี','Delete account');
  const go=t('ยืนยัน','Confirm');
  const passwordField=(name,label,auto='new-password')=>`<label>${label}<input type="password" name="${name}" required maxlength="72" autocomplete="${auto}"></label>`;
  const current=passwordField('current',t('รหัสผ่านปัจจุบัน','Current password'),'current-password');
  const code=`<label>${t('รหัส 6 หลักจาก Authenticator','6-digit authenticator code')}<input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required></label>`;
  const verify=()=>current+(state.mfa?code:'');
  const card=(id,key,title,content)=>`<div id="${id}" class="db-box setting-card"><h2>${icon(key)}${title}</h2>${content}</div>`;
  const choice=(key,list,selected)=>`<div class="segmented">${list.map(([v,name])=>`<button data-${key}="${v}" aria-pressed="${selected===v}">${name}</button>`).join('')}</div>`;
  const row=(name,content)=>`<div class="pref-row"><span>${name}</span>${content}</div>`;
  root.innerHTML=`<div class="db-heading"><h1>${accountOnly?t('จัดการบัญชี','Manage account'):t('ตั้งค่า','Settings')}</h1>
    <a class="back" href="${accountOnly?'#/app/settings':'#/app/profile'}">${accountOnly?t('ตั้งค่า','Settings'):t('โปรไฟล์','Profile')} →</a></div>
    <div class="settings-grid">
      <div>
        ${card('appearance','settings',t('การแสดงผล','Appearance'),
          row(t('ธีม','Theme'),choice('mode',[['light',t('สว่าง','Light')],['dark',t('มืด','Dark')],['system',t('ตามระบบ','System')]],theme()))+
          row(t('ภาษา','Language'),choice('locale',[['th','ไทย'],['en','English']],language)))}
        ${card('security','admin',t('ความปลอดภัย','Security'),`
          <div id="key-row"></div><div id="mfa-row"></div>
          <details id="change-password"><summary>${passwordTitle}</summary>
            <form id="password-form"></form>
          </details>
          <div role="status"></div>`)}
        ${card('device-card','person',t('อุปกรณ์ที่เข้าสู่ระบบ','Signed-in devices'),'<div class="device-list"></div><div role="status"></div>')}
      </div>
      <div>
        ${card('bot','chat',t('ตั้งค่า LINE Bot','LINE bot settings'),`
          <form id="bot-form" novalidate>
            <label>Bot URL<input name="url" type="url" autocomplete="off" placeholder="https://example.com/health"></label>
            <label>API key<input name="apiKey" type="password" autocomplete="new-password" maxlength="4096"></label>
            <label class="clear-key"><input type="checkbox" name="clearKey">${t('ลบ API key ที่บันทึกไว้','Remove saved API key')}</label>
            <small>${t('ทดสอบด้วย GET ไปยัง URL นี้ โดยส่ง API key แบบ Bearer ถ้ามี','Tests this URL with GET and sends the API key as a Bearer token if supplied.')}</small>
            <div class="setting-actions"><button type="button" id="bot-test">${t('ทดสอบการเชื่อมต่อ','Test connection')}</button>
              <button class="primary">${t('บันทึก','Save')}</button></div>
            <div role="status"></div>
          </form>`)}
        ${card('danger','person',remove,`<small>${t('การลบบัญชีจะลบรูป ประวัติ และการตั้งค่าของบัญชีนี้อย่างถาวร','Deleting this account permanently removes its photos, history and settings.')}</small>
          <button class="danger-btn">${remove}</button>`)}
      </div>
    </div>
    <dialog class="setting-dialog"><button type="button" class="dismiss" aria-label="${t('ปิด','Close')}">×</button>
      <h2></h2><form></form><div role="status"></div></dialog>`;
  if(accountOnly){
    for(const el of root.querySelectorAll('.setting-card:not(#security),#key-row,#mfa-row'))el.hidden=true;
    $('.settings-grid').classList.add('only');
    $('#change-password').open=true;
  }
  if(location.hostname!=='localhost'){
    const link=document.createElement('a');
    link.href='http://localhost/photosort/#/app/settings';
    link.className='back';
    link.textContent=t('เปิด localhost เพื่อใช้ Passkey','Open localhost for passkeys');
    $('#security h2').after(link);
  }
  const modal=$('.setting-dialog');
  const form=$('.setting-dialog form');
  const notice=(box,text,error=false)=>{
    const out=box.querySelector('[role=status]');
    out.textContent=text;out.classList.toggle('bad',error);
  };
  const saved=t('บันทึกแล้ว','Saved');
  async function task(box,fn){
    if(box.ariaBusy==='true')return;
    box.ariaBusy='true';notice(box,'');
    try{await fn()}catch(e){
      notice(box,msg[e.message]||(['NotAllowedError','InvalidStateError'].includes(e.name)?msg.passkey:msg.server),true);
    }finally{box.ariaBusy='false'}
  }
  root.querySelectorAll('[data-mode]').forEach(btn=>btn.onclick=()=>{
    setTheme(btn.dataset.mode);
    root.querySelectorAll('[data-mode]').forEach(b=>b.ariaPressed=String(b===btn));
  });
  root.querySelectorAll('[data-locale]').forEach(btn=>btn.onclick=()=>{
    if(btn.dataset.locale!==language)document.querySelector('#lang').click();
  });
  $('.dismiss').onclick=()=>modal.close();
  modal.onclose=()=>form.replaceChildren();
  function promptAction(title,inputs,callback,submit=go){
    $('.setting-dialog h2').textContent=title;
    form.innerHTML=inputs+`<button class="primary">${submit}</button>`;
    notice(modal,'');
    form.onsubmit=e=>{
      e.preventDefault();
      task(modal,async()=>{
        const next=await callback(Object.fromEntries(new FormData(form)));
        if(next||signal.aborted)return;
        modal.close();
        state=await api('settings');
        security();
        devices();
        notice($('#security'),saved);
      });
    };
    if(!modal.open)modal.showModal();
    form.querySelector('input')?.focus();
  }
  function security(){
    const keyAction=state.hasKey?t('นำออก','Remove'):t('ลงทะเบียน','Register');
    const mfaAction=state.mfa?t('ปิด MFA','Disable MFA'):t('เปิด MFA','Enable MFA');
    const toggle=(on,name)=>row(name+' · '+(on?t('เปิด','On'):t('ปิด','Off')),'<button class="outlined"></button>');
    $('#key-row').innerHTML=toggle(state.hasKey,'Passkey');
    $('#key-row button').textContent=keyAction;
    $('#key-row button').onclick=()=>promptAction(keyAction+' Passkey',verify(),async values=>{
      if(state.hasKey){await api('removeKey',values);return}
      const {options}=await api('registerStart',values);
      const response=await passkey(options,true);
      if(modal.open)await api('registerFinish',response);
    });
    $('#mfa-row').innerHTML=toggle(state.mfa,'MFA');
    $('#mfa-row button').textContent=mfaAction;
    $('#mfa-row button').onclick=()=>promptAction(mfaAction,verify(),async values=>{
      if(state.mfa){await api('mfaDisable',values);return}
      const result=await api('mfaStart',values);
      promptAction(mfaAction,`<small>${t('สแกน QR หรือกรอกคีย์ในแอป Authenticator แล้วใส่รหัสภายใน 5 นาที','Scan the QR or enter the key in your authenticator. Confirm within 5 minutes.')}</small>
        <img class="otp-qr" alt="Authenticator QR"><code></code>${code}`,async payload=>{await api('mfaEnable',payload)});
      $('.otp-qr').src=result.qr;
      $('.setting-dialog code').textContent=result.secret;
      return true;
    });
    const pass=$('#password-form');
    pass.innerHTML=verify()+passwordField('password',t('รหัสผ่านใหม่','New password'))+
      passwordField('confirm',t('ยืนยันรหัสผ่านใหม่','Confirm new password'))+
      `<small>${t('อย่างน้อย 8 ตัวอักษร อุปกรณ์อื่นจะออกจากระบบ','At least 8 characters. Other devices will sign out.')}</small><button class="primary">${passwordTitle}</button>`;
    pass.onsubmit=e=>{
      e.preventDefault();
      task($('#security'),async()=>{
        const payload=Object.fromEntries(new FormData(pass));
        if(payload.password!==payload.confirm)throw Error('confirm');
        await api('changePassword',payload);
        pass.reset();notice($('#security'),t('เปลี่ยนรหัสผ่านสำเร็จ','Password changed'));
        state=await api('settings');devices();
      });
    };
  }
  function devices(){
    const list=$('.device-list');
    list.replaceChildren();
    for(const device of state.devices){
      const el=document.createElement('div');
      el.className='pref-row';
      el.innerHTML='<div><span></span><small></small></div>';
      el.querySelector('span').textContent=device.label;
      el.querySelector('small').textContent=t('หมดเวลา ','Expires ')+new Date(device.expires*1000).toLocaleString(language);
      if(Number(device.isCurrent)){
        const tag=document.createElement('span');
        tag.className='here';tag.textContent=t('เครื่องนี้','This device');el.append(tag);
      }else{
        const btn=document.createElement('button');btn.className='outlined';
        btn.textContent=t('ออกจากระบบ','Sign out');
        btn.onclick=()=>task($('#device-card'),async()=>{
          await api('revoke',{id:device.id});el.remove();
        });
        el.append(btn);
      }
      list.append(el);
    }
  }
  security();devices();
  const bot=$('#bot-form');
  function fillBot(){
    bot.elements.url.value=state.botUrl;
    bot.elements.apiKey.value='';
    bot.elements.apiKey.placeholder=state.hasBotKey?t('บันทึกคีย์แล้ว','Key saved'):t('ระบุคีย์ถ้ามี','Optional key');
    bot.elements.clearKey.checked=false;
    $('.clear-key').hidden=!state.hasBotKey;
  }
  fillBot();
  function botAction(test){
    task(bot,async()=>{
      const values=Object.fromEntries(new FormData(bot));
      values.url=values.url.trim();
      if(!values.url&&(test||values.apiKey||!state.botUrl)){
        notice(bot,t('กรุณากรอก Bot URL','Enter a Bot URL.'),true);
        bot.elements.url.focus();return;
      }
      const result=await api(test?'botTest':'botSave',values);
      if(test)notice(bot,t('เชื่อมต่อสำเร็จ','Connected')+' · HTTP '+result.status);
      else{state=await api('settings');fillBot();notice(bot,saved)}
    });
  }
  $('#bot-test').onclick=()=>botAction(true);
  bot.onsubmit=e=>{e.preventDefault();botAction(false)};
  $('.danger-btn').onclick=()=>promptAction(remove,
    `<small>${t('ยืนยันด้วยอีเมลและรหัสผ่านของคุณ การลบไม่สามารถย้อนกลับได้','Confirm your email and password. This cannot be undone.')}</small>
    <label>${t('อีเมล','Email')}<input type="email" name="email" required autocomplete="username"></label>`+verify(),
    async values=>{
      if(!confirm(t('ลบบัญชีและรูปทั้งหมดของคุณอย่างถาวรหรือไม่','Permanently delete your account and photos?')))return true;
      await api('deleteAccount',values);
      clearQueue();location.replace('#/');return true;
    },remove);
}
