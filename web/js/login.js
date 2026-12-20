import {passkey} from './passkeys.js';
let method, email, user, demoCode, generation=0;
export function leaveLogin(){
  generation++;
}

export function loginPage(panel,t,entering){
  const find=s=>panel.querySelector(s);
  document.querySelector('.slogan').textContent=t('ส่งรูปไปเลยๆ แล้วปั๊มที่รู้ได้เลย แล้วแยกให้เราเอง','Send your photos. PhotoSort takes care of the filing.');
  if(entering){
    method='password';
    email='';
    user=demoCode=null;
  }
  const errors={
    noKey:t('บัญชีนี้ยังไม่มี Passkey กรุณาเข้าสู่ระบบด้วยรหัสผ่าน','No passkey enrolled. Use your password.'),
    localhost:t('เปิดผ่าน localhost เพื่อใช้ Passkey','Open via localhost to use a passkey.'),
    passkey:t('ยกเลิกหรือยืนยัน Passkey ไม่สำเร็จ','Passkey cancelled or could not be verified.'),
    domain:t('กรุณากรอกอีเมลพร้อมโดเมนที่ถูกต้อง','Enter an email address with a valid domain.'),
    account:t('กรุณาใช้บัญชีทดลองที่แสดงด้านล่าง','Use one of the demo accounts below.'),
    password:t('อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาลองอีกครั้ง','Incorrect email or password. Try again.'),
    code:t('รหัสยืนยันไม่ถูกต้อง กรุณาลองอีกครั้ง','Incorrect verification code. Try again.'),
    expired:t('รหัสหมดอายุหรือใส่ผิดครบ 5 ครั้ง กรุณาเริ่มใหม่','Code expired or five attempts reached. Start again.'),
    server:t('เชื่อมต่อไม่ได้ กรุณาตรวจสอบ Apache และ MySQL ใน XAMPP','Check Apache and MySQL in XAMPP.'),
    local:t('กรุณาเปิดผ่าน http://localhost/photosort/#/login','Open http://localhost/photosort/#/login')
  };
  const alert='<div role="alert"></div>';
  const password=t('รหัสผ่าน','Password');
  const signIn=t('เข้าสู่ระบบ','Sign in');
  const back=t('กลับไปเข้าสู่ระบบ','Back to sign in');
  function showError(key){
    find('[role=alert]').textContent=errors[key]||errors.server;
  }
  async function request(action,extra={}){
    const id=++generation;
    panel.setAttribute('aria-busy','true');
    try{
      const response=await fetch('api/auth.php',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action,...extra}),signal:AbortSignal.timeout(10000)});
      const result=await response.json();
      if(id!==generation)return;
      if(result.error){
        if(result.error==='expired'){demoCode=null;draw()}
        showError(result.error);
        return;
      }
      if(result.options){
        const assertion=await passkey(result.options,false);
        if(id===generation)return request('passkeyFinish',{email,...assertion});
        return;
      }
      if(result.mfa)demoCode='mfa';
      else if(result.demoCode)demoCode=result.demoCode;
      else {user=result.user;demoCode=null}
      draw();
      find('#otp')?.focus();
    }catch{
      if(id===generation)showError(action==='passkeyStart'?'passkey':'server');
    }finally{
      if(id===generation)panel.removeAttribute('aria-busy');
    }
  }
  function draw(){
    if(user){
      location.replace(user.onboarded?'#/app':'#/app/welcome');
      return;
    }
    if(demoCode){
      panel.innerHTML=`<div class="step">${t('ขั้นตอนที่ 2 จาก 2','Step 2 of 2')}</div>
        <h1>${t('ยืนยันตัวตน','Verify your sign-in')}</h1><div class="identity"></div>
        <div class="sample">${t('รหัสเดโม ใช้ได้ 5 นาที ไม่มีการส่งอีเมล','Demo code valid for 5 minutes. No email sent.')}<output></output></div>
        <form><label for="otp">${t('รหัสยืนยัน 6 หลัก','6-digit verification code')}</label>
        <input id="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required>
        ${alert}<button class="primary">${t('ยืนยันรหัส','Verify code')}</button></form>
        <button class="secondary">${back}</button>`;
      if(demoCode==='mfa')find('.sample').textContent=t('กรอกรหัสปัจจุบันจากแอป Authenticator','Enter the current code from your authenticator app.');
      else find('output').textContent=demoCode;
      find('.identity').textContent=email;
      find('form').onsubmit=e=>{e.preventDefault();request('verify',{code:find('#otp').value})};
      find('.secondary').onclick=()=>{demoCode=null;draw()};
      return;
    }
    const pass=method==='password';
    panel.innerHTML=`<h1>${signIn}</h1>
      <div class="methods">${[['password',password],['key','Passkey'],['email',t('Google / อีเมล','Google / Email')]].map(([key,name])=>
      `<button data-method="${key}" aria-pressed="${key===method}">${name}</button>`).join('')}</div>
      ${method==='key'?`
        <form><label for="key-email">${t('อีเมลที่ลงทะเบียน Passkey','Passkey account email')}</label>
        <input id="key-email" type="email" autocomplete="username" required>
        ${alert}<button class="primary">${t('เข้าสู่ระบบด้วย Passkey','Sign in with a passkey')}</button></form>`:`
        ${pass?'':`<button class="google"><b>G</b>${t('ทดลอง Google ด้วยบัญชี Member','Simulate Google with Member')}</button>
        <div class="divider">${t('หรือใช้รหัสครั้งเดียว','Or use a one-time code')}</div>`}
        <form>
          <label for="email">${t('อีเมล','Email')}</label>
          <input type="email" id="email" autocomplete="username" placeholder="member@example.test" required maxlength="254">
          ${pass?`<div class="row"><label for="password">${password}</label><a href="#/forgot">${t('ลืมรหัสผ่าน?','Forgot password?')}</a></div>
          <div class="secret"><input id="password" type="password" autocomplete="current-password" required maxlength="128">
          <button type="button" id="reveal">${t('แสดง','Show')}</button></div>`:''}
          ${alert}<button class="primary">${pass?signIn:t('รับรหัสเดโม','Get demo code')} →</button>
        </form>
        <div class="sample">${t('เลือกบัญชีทดลอง','Choose a demo account')}${pass?t(' · รหัสเริ่มต้น PhotoSort!26',' · Initial password PhotoSort!26'):''}
        <div class="row"><button data-account="member">Member</button><button data-account="admin">Admin</button></div></div>`}
      <div class="join">${t('ยังไม่มีบัญชี?','New here?')} <a href="#/signup">${t('สร้างบัญชีฟรี','Create free account')}</a></div>`;
    panel.querySelectorAll('[data-method]').forEach(btn=>btn.onclick=()=>{method=btn.dataset.method;draw()});
    if(method==='key'){
      find('#key-email').value=email;
      find('form').onsubmit=e=>{
        e.preventDefault();
        email=find('#key-email').value.trim();
        request('passkeyStart',{email});
      };
      return;
    }
    find('#email').value=email;
    find('#email').oninput=e=>email=e.target.value.trim();
    if(pass)find('#reveal').onclick=e=>{
      const input=find('#password');
      const show=input.type==='password';
      input.type=show?'text':'password';
      e.target.textContent=show?t('ซ่อน','Hide'):t('แสดง','Show');
    };
    else find('.google').onclick=()=>{
      email='member@example.test';
      request('google-demo',{email});
    };
    panel.querySelectorAll('[data-account]').forEach(btn=>btn.onclick=()=>{
      find('#email').value=email=btn.dataset.account+'@example.test';
      if(pass)find('#password').value='PhotoSort!26';
      find('[role=alert]').textContent='';
    });
    find('form').onsubmit=e=>{
      e.preventDefault();
      email=find('#email').value.trim();
      if(!/^[^@\s]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(email))return showError('domain');
      if(!pass&&!/^(member|admin)@example\.test$/i.test(email))return showError('account');
      request(method,{email,password:find('#password')?.value});
    };
    find('#email').oninvalid=e=>{e.preventDefault();showError('domain')};
  }
  draw();
  if(entering)request('status');
}
