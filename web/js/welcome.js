export function missingPage(root,t,previous){
  const title=t('ไม่พบหน้านี้','Page not found');
  document.title='404 · '+title+' | PhotoSort';
  root.innerHTML=`
    <div class="lost" aria-label="404">4<svg viewBox="0 0 150 150" aria-hidden="true">
      <path d="M12 112V42Q12 32 23 32H57L73 46H125Q136 46 136 58V112Z" fill="#514ac7"/>
      <g transform="rotate(-12 76 56)">
        <rect x="45" y="14" width="67" height="79" rx="9" fill="#c8d7ff"/>
        <path d="M55 70L71 51L82 61L92 47L103 70Z" fill="#7978ed"/>
        <circle cx="68" cy="34" r="7" fill="#837ffa"/>
      </g>
      <path d="M8 68Q7 59 18 59H131Q143 59 141 71L134 116Q133 125 123 125H27Q17 125 16 116Z" fill="url(#g)"/>
      <circle cx="78" cy="89" r="15" stroke="#fff" stroke-width="6"/>
      <path d="M89 100L102 113" stroke="white" stroke-width="6" stroke-linecap="round"/>
    </svg>4</div>
    <h1>${title}</h1>
    <p>${t('ลิงก์อาจไม่ถูกต้อง หรือหน้านี้ถูกย้ายไปแล้ว','The link may be incorrect or the page may have moved.')}</p>
    <a class="primary" href="#/${previous}">← ${previous?t('ย้อนกลับ','Go back'):t('กลับหน้าแรก','Back home')}</a>`;
}

async function session(action){
  const response=await fetch('api/auth.php',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action}),signal:AbortSignal.timeout(10000)});
  if(response.status===401)return null;
  if(!response.ok)throw Error();
  return (await response.json()).user;
}

export async function welcomePage(root,t,icon){
  document.title=t('ยินดีต้อนรับ','Welcome')+' | PhotoSort';
  const view=document.createElement('div');
  root.replaceChildren(view);
  view.textContent=t('กำลังตรวจสอบบัญชี…','Checking your session…');
  const failure=t('เชื่อมต่อไม่ได้ กรุณาตรวจสอบ XAMPP แล้วลองอีกครั้ง','Check XAMPP and try again.');
  let user;
  try{
    user=await session('status');
  }catch{
    view.innerHTML=`<p role="alert">${failure}</p><button class="primary">${t('ลองอีกครั้ง','Retry')}</button>`;
    view.querySelector('button').onclick=()=>welcomePage(root,t,icon);
    return;
  }
  if(!view.isConnected)return;
  if(!user)return location.replace('#/login');
  const steps=[
    ['image',t('เลือกรูป','Choose photos'),t('เลือกไฟล์หรือโฟลเดอร์ที่ต้องการจัดเก็บ ใช้ชื่อไฟล์ที่มีรหัสงาน เช่น 002-026-CR33.jpg','Choose files or a folder. Include a job code in the filename, such as 002-026-CR33.jpg.')],
    ['target',t('ตรวจสอบรหัส','Check the code'),t('ตรวจอาคาร ชั้น และหมวดหมู่ที่ระบบอ่านได้ หากชื่อไฟล์ไม่มีรหัส ให้กรอก Index code เอง','Review the building, floor and category. Enter the index code if the filename is missing one.')],
    ['folder',t('ค้นหารูปตามชั้น','Find photos by floor'),t('หลังอัปโหลด เปิดโฟลเดอร์รูปหรือเลือกชั้นบนอาคาร 3 มิติ เช่น อาคาร O02 ชั้น 26','After uploading, browse your folders or select a floor in the 3D view, such as O02, floor 26.')]
  ];
  view.innerHTML=`
    <div class="account-strip"><span class="who"></span><button id="logout">${t('ออกจากระบบ','Sign out')}</button></div>
      <div class="pill">${icon('sparkle')} ${t('เริ่มต้นกับ PhotoSort','Getting started with PhotoSort')}</div>
      <h1>${t('สวัสดี','Hello')} <bdi></bdi> ${t('พร้อมเริ่มแล้ว','— let’s get started')}</h1>
      <p>${t('จัดรูปงาน Commissioning ตามอาคารและชั้นใน 3 ขั้นตอน','Organize commissioning photos by building and floor in three steps.')}</p>
      <ol>${steps.map(([key,title,copy],i)=>`<li><div class="step-icon">${icon(key)}</div>
        <span>0${i+1}</span><h2>${title}</h2><p>${copy}</p></li>`).join('')}</ol>
      <div class="welcome-actions"><button id="skip">${t('ข้าม','Skip')}</button>
        <button class="primary" id="begin">${t('เริ่มใช้งาน','Get started')}${icon('arrow')}</button></div>
    <div role="alert"></div>`;
  view.querySelector('.who').textContent=user.firstName+' · '+user.role;
  view.querySelector('bdi').textContent=user.firstName;
  async function act(action){
    const buttons=view.querySelectorAll('button');
    buttons.forEach(btn=>btn.disabled=true);
    try{
      const account=await session(action);
      if(view.isConnected)location.replace(account?'#/app':'#/login');
    }catch{
      view.querySelector('[role=alert]').textContent=failure;
      buttons.forEach(btn=>btn.disabled=false);
    }
  }
  view.querySelector('#logout').onclick=()=>act('logout');
  view.querySelectorAll('.welcome-actions button').forEach(button=>button.onclick=()=>act('finishWelcome'));
}
