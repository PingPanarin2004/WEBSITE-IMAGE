export function signupPage(panel,t){
  const title=t('สร้างบัญชีฟรี','Create free account');
  document.title=title+' | PhotoSort';
  document.querySelector('.slogan').textContent=t('จัดรูปงานระบบไฟให้เข้าที่ ตั้งแต่รูปแรก','Organize commissioning photos from day one.');
  const previous=panel.querySelector('form');
  const values=previous?new FormData(previous):null;
  const done=panel.querySelector('.created');
  const login=t('เข้าสู่ระบบ','Sign in');
  function success(){
    panel.innerHTML=`<div class="seal created">✓</div><h1>${t('สร้างบัญชีสำเร็จ','Account created')}</h1>
      <div class="identity">${t('เข้าสู่ระบบด้วยอีเมลและรหัสผ่านที่คุณตั้งไว้','Sign in with your email and password.')}</div>
      <a class="primary" href="#/login">${login} →</a>`;
  }
  if(done)return success();
  const field=(key,label,auto,type='text')=>`
    <div class="entry"><label for="reg-${key}">${label}</label>
    <input id="reg-${key}" name="${key}" type="${type}" autocomplete="${auto}" required
      maxlength="${type==='email'?254:type==='password'?72:80}" aria-describedby="err-${key}">
    <small id="err-${key}" aria-live="polite"></small></div>`;
  panel.innerHTML=`<h1>${title}</h1>
    <form id="register" novalidate method="post">
      <div class="names">${field('firstName',t('ชื่อ','First name'),'given-name')}${field('lastName',t('นามสกุล','Last name'),'family-name')}</div>
      ${field('email',t('อีเมล','Email'),'username','email')}
      ${field('password',t('รหัสผ่าน','Password'),'new-password','password')}
      <div class="strength"><meter min="0" max="4" value="0"></meter><small aria-live="polite"></small></div>
      ${field('confirm',t('ยืนยันรหัสผ่าน','Confirm password'),'new-password','password')}
      <details><summary>${t('ข้อกำหนดการใช้งาน','Terms of use')}</summary>
        ${t('บัญชีนี้ใช้สำหรับทดลองบนเครื่องนี้ โปรดใช้อีเมลที่คุณมีสิทธิ์ใช้และรหัสผ่านที่ไม่ซ้ำกับบริการอื่น ข้อมูลบัญชีจะถูกเก็บใน MySQL บนเครื่องนี้','This account is for local testing. Use an email you control and a unique password. Account data is stored in local MySQL.')}</details>
      <div class="agree"><input type="checkbox" name="terms" id="agree" required aria-describedby="err-terms">
        <label for="agree">${t('ฉันยอมรับข้อกำหนดและอ่าน','I accept the terms and have read the')} <a href="#/privacy" target="_blank" rel="noopener">${t('นโยบายความเป็นส่วนตัว','privacy policy')} ↗</a></label></div>
      <small id="err-terms" aria-live="polite"></small>
      <div role="alert"></div>
      <button class="primary">${title} →</button>
    </form>
    <div class="join">${t('มีบัญชีแล้ว?','Already registered?')} <a href="#/login">${login}</a></div>`;
  const form=panel.querySelector('form');
  const fields=form.elements;
  if(values){
    for(const [name,value] of values){
      if(name==='terms')fields.terms.checked=true;
      else fields[name].value=value;
    }
  }
  const messages={
    firstName:t('กรุณากรอกชื่อ','Enter your first name.'),
    lastName:t('กรุณากรอกนามสกุล','Enter your last name.'),
    email:t('กรุณากรอกอีเมลที่ถูกต้อง','Enter a valid email address.'),
    duplicate:t('อีเมลนี้ถูกใช้งานแล้ว','This email is already registered.'),
    password:t('ใช้รหัสผ่านอย่างน้อย 8 ตัวอักษร ไม่เกิน 72 ไบต์','Use at least 8 characters and at most 72 bytes.'),
    confirm:t('รหัสผ่านไม่ตรงกัน','Passwords do not match.'),
    terms:t('กรุณายอมรับข้อกำหนดก่อนสมัคร','Accept the terms to continue.')
  };
  function error(key,invalid){
    const name=key==='duplicate'?'email':key;
    fields[name].setAttribute('aria-invalid',String(invalid));
    form.querySelector('#err-'+name).textContent=invalid?messages[key]:'';
  }
  function strength(){
    const p=fields.password.value;
    const length=[...p].length;
    const classes=[/[a-z]/,/[A-Z]/,/\d/,/[^a-zA-Z0-9]/].filter(re=>re.test(p)).length;
    const score=!length?0:length<8?1:Math.min(4,1+Number(length>=12)+Number(classes>=2)+Number(classes>=3));
    form.querySelector('meter').value=score;
    form.querySelector('.strength small').textContent=[
      t('อย่างน้อย 8 ตัวอักษร','8+ characters'),t('สั้นเกินไป','Too short'),t('พอใช้','Fair'),t('ดี','Good'),t('ดีมาก','Strong')
    ][score];
  }
  strength();
  form.oninput=e=>{
    error(e.target.name,false);
    if(e.target===fields.password)strength();
    if(['password','confirm'].includes(e.target.name)&&fields.confirm.value)
      error('confirm',fields.password.value!==fields.confirm.value);
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    const btn=form.querySelector('button');
    if(btn.disabled)return;
    const body=Object.fromEntries(new FormData(form));
    body.action='signup';
    body.terms=fields.terms.checked;
    const invalid={
      firstName:!body.firstName.trim(),lastName:!body.lastName.trim(),
      email:!fields.email.validity.valid||!/@.+\.[a-z]{2,}$/i.test(body.email),
      password:[...body.password].length<8||new TextEncoder().encode(body.password).length>72,
      confirm:body.password!==body.confirm||!body.confirm,terms:!body.terms
    };
    for(const [name,bad] of Object.entries(invalid))error(name,bad);
    const first=form.querySelector('[aria-invalid=true]');
    if(first)return first.focus();
    const alert=form.querySelector('[role=alert]');
    alert.textContent='';
    btn.disabled=true;
    try{
      const response=await fetch('api/auth.php',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
      const result=await response.json();
      if(!form.isConnected)return;
      if(response.ok&&result.created)return success();
      if(!Object.hasOwn(messages,result.error))throw Error();
      error(result.error,true);
      form.querySelector('[aria-invalid=true]').focus();
    }catch{
      alert.textContent=t('สมัครไม่สำเร็จ กรุณาตรวจสอบ Apache และ MySQL แล้วลองอีกครั้ง','Check Apache and MySQL and try again.');
    }finally{btn.disabled=false}
  };
}
