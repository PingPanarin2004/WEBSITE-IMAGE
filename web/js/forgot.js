let state;

export function forgotPage(panel,t,entering){
  if(entering)state={email:''};
  const current=state;
  const title=t('ลืมรหัสผ่าน','Forgot password');
  const reset=t('ตั้งรหัสผ่านใหม่','Reset password');
  document.title=title+' | PhotoSort';
  document.querySelector('.slogan').textContent=t('กลับมาจัดรูปงานของคุณต่อ','Get back to organizing your photos');
  const messages={
    email:t('กรุณากรอกอีเมลที่ถูกต้อง','Enter a valid email address.'),
    password:t('รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร และไม่เกิน 72 ไบต์','Use at least 8 characters and at most 72 bytes.'),
    confirm:t('รหัสผ่านไม่ตรงกัน','Passwords do not match.'),
    code:t('รหัสยืนยันไม่ถูกต้อง กรุณาตรวจสอบรหัส 6 หลัก','Check your 6-digit verification code.'),
    same:t('กรุณาใช้รหัสผ่านที่ต่างจากรหัสเดิม','Choose a different password.'),
    expired:t('รหัสใช้ไม่ได้แล้ว กรุณาขอรหัสใหม่','This code is no longer valid. Request another.'),
    wait:t('กรุณารอ 30 วินาทีหลังขอรหัสครั้งล่าสุด','Wait 30 seconds after your last request.'),
    server:t('เชื่อมต่อไม่ได้ กรุณาตรวจสอบ XAMPP','Unable to connect. Check XAMPP.')
  };
  const find=s=>panel.querySelector(s);
  const back=`<a href="#/login" class="secondary">← ${t('กลับไปเข้าสู่ระบบ','Back to sign in')}</a>`;
  const input=(name,label,attrs)=>`<label for="reset-${name}">${label}</label>
    <input id="reset-${name}" name="${name}" ${attrs} required>`;
  function draw(){
    if(current.done){
      panel.innerHTML=`<div class="seal">✓</div><h1>${t('เปลี่ยนรหัสผ่านสำเร็จ','Password changed')}</h1>
        <div class="identity">${t('ใช้รหัสผ่านใหม่เพื่อเข้าสู่ระบบ','Sign in with your new password.')}</div>
        <a class="primary" href="#/login">${t('เข้าสู่ระบบ','Sign in')} →</a>`;
      return;
    }
    const step=!!current.ticket;
    panel.innerHTML=`<div class="step">${t('ขั้นตอนที่','Step')} ${step?2:1} ${t('จาก','of')} 2</div>
      <h1>${step?reset:title}</h1>
      ${step?`<div class="identity"></div><div class="sample">${current.demoCode?
        t('รหัสเดโม ใช้ได้ 5 นาที','Demo code valid for 5 minutes'):
        t('หากมีบัญชีนี้ ให้เปิดไฟล์บนเครื่อง XAMPP ภายใน 5 นาที ไม่มีการส่งอีเมล','If registered, open this file on the XAMPP computer within 5 minutes. No email is sent.')}
        <div class="delivery"></div></div>`:
        `<div class="identity">${t('กรอกอีเมลที่ใช้สมัครเพื่อขอรหัส 6 หลัก โหมดเดโมจะบันทึกรหัสลงไฟล์ในเครื่องแทนการส่งอีเมล','Enter your account email for a 6-digit code. This demo saves it locally instead of sending email.')}</div>`}
      <form id="recovery" method="post" novalidate>
        ${step?
          input('code',t('รหัสยืนยัน 6 หลัก','6-digit code'),'inputmode="numeric" autocomplete="one-time-code" maxlength="6"')+
          input('password',t('รหัสผ่านใหม่','New password'),'type="password" autocomplete="new-password" maxlength="72"')+
          input('confirm',t('ยืนยันรหัสผ่านใหม่','Confirm new password'),'type="password" autocomplete="new-password" maxlength="72"'):
          input('email',t('อีเมล','Email'),'type="email" autocomplete="username" maxlength="254" placeholder="member@example.test"')}
        <div role="alert"></div>
        <button class="primary">${step?reset:t('ขอรหัสยืนยัน','Request code')} →</button>
      </form>
      ${step?`<button id="restart" class="secondary">${t('ขอรหัสใหม่หรือเปลี่ยนอีเมล','Request another code or change email')}</button><br>`:''}${back}`;
    const form=find('form');
    if(step){
      find('.identity').textContent=current.email;
      find('.delivery').textContent=current.demoCode||'PhotoSort-AI-main / reset-mail / reset-'+current.ticket+'.txt';
      find('#restart').onclick=()=>{delete current.ticket;delete current.demoCode;draw()};
    }else{
      form.elements.email.value=current.email;
      form.elements.email.oninput=e=>current.email=e.target.value.trim();
    }
    const error=key=>{
      find('[role=alert]').textContent=messages[key]||messages.server;
      form.elements[key==='same'?'password':key]?.focus();
    };
    form.onsubmit=async e=>{
      e.preventDefault();
      if(current.busy)return;
      const data=Object.fromEntries(new FormData(form));
      if(step){
        if(!/^\d{6}$/.test(data.code))return error('code');
        if([...data.password].length<8||new TextEncoder().encode(data.password).length>72)return error('password');
        if(data.password!==data.confirm)return error('confirm');
      }else{
        if(!form.elements.email.validity.valid||!/@.+\.[a-z]{2,}$/i.test(data.email))return error('email');
        current.email=data.email;
      }
      current.busy=true;
      form.querySelector('button').disabled=true;
      if(step)find('#restart').disabled=true;
      try{
        const response=await fetch('api/auth.php',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({...data,action:step?'resetPassword':'requestReset',ticket:current.ticket}),
          signal:AbortSignal.timeout(10000)});
        const result=await response.json();
        if(current!==state||location.hash!=='#/forgot')return;
        if(!response.ok)return error(result.error);
        if(step)current.done=true;
        else {current.ticket=result.ticket;current.demoCode=result.demoCode}
        draw();
        find('#reset-code')?.focus();
      }catch{
        if(form.isConnected)error('server');
      }finally{
        current.busy=false;
        if(form.isConnected){
          form.querySelector('button').disabled=false;
          if(step)find('#restart').disabled=false;
        }
      }
    };
  }
  draw();
}
