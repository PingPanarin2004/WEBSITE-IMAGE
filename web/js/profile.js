const iso=ts=>new Date(Number(ts)*1000).toISOString();

// Explicitly select the fields intended for the personal download.
function personalData({user,photos,logins,activity}){
  const {id,firstName,lastName,email,role,onboarded}=user;
  return {
    exportedAt:new Date().toISOString(),
    user:{id,firstName,lastName,email,role,onboarded},
    language:document.documentElement.lang,theme:localStorage.getItem('ps.theme')||'dark',
    logins:logins.map(({method,success,ts})=>({method,success:!!Number(success),ts:iso(ts)})),
    activity:activity.map(({type,detail,ts})=>({type,detail,ts:iso(ts)})),
    photos:photos.map(({id,fileName,indexCode,point,category,folderPath,buildingFolder,confidence,ts,sample})=>({
      id,fileName,indexCode,point,category,folderPath,buildingFolder,confidence:Number(confidence),uploadedAt:iso(ts),sample:!!Number(sample)
    }))
  };
}

export function profilePage(root,{user,photos,logins,activity},t,icon,request,signal){
  const $=selector=>root.querySelector(selector);
  const lang=document.documentElement.lang;
  const format=new Intl.DateTimeFormat(lang,{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const date=ts=>format.format(ts*1000);
  const roles={admin:t('ผู้ดูแลระบบ','Admin'),member:t('สมาชิก','Member'),viewer:t('ผู้ดู','Viewer')};
  const methods={password:t('รหัสผ่าน','Password'),passkey:'Passkey',email:t('รหัสครั้งเดียว','One-time code'),'google-demo':t('Google จำลอง','Google demo')};
  const actions={
    page:['grid',t('เข้าชมหน้า','Page viewed')],
    password:['admin',t('เปลี่ยนรหัสผ่าน','Password changed')],
    passkey:['admin',t('ลงทะเบียน Passkey','Passkey registered')],
    removeKey:['admin',t('นำ Passkey ออก','Passkey removed')],
    mfaEnable:['admin',t('เปิด MFA','MFA enabled')],
    mfaDisable:['admin',t('ปิด MFA','MFA disabled')],
    bot:['chat',t('ตั้งค่า LINE Bot','LINE bot settings saved')],
    signup:['person',t('สร้างบัญชี','Account created')],
    welcome:['check',t('ผ่านหน้าแนะนำการใช้งาน','Welcome completed')],
    reset:['admin',t('ตั้งรหัสผ่านใหม่','Password reset')],
    upload:['upload',t('อัปโหลดรูป','Photo uploaded')],
    move:['folder',t('ย้ายรูป','Photo moved')],
    edit:['image',t('แก้ไขรายละเอียดรูป','Photo details changed')],
    delete:['image',t('ลบรูป','Photo deleted')],
    zip:['folder',t('สร้างไฟล์ ZIP','ZIP created')]
  };
  const successes=logins.filter(item=>Number(item.success));
  const stats=[
    [photos.length,t('รูปทั้งหมด','Total photos')],
    [successes.length,t('เข้าสู่ระบบสำเร็จ','Successful logins')],
    [activity.length,t('กิจกรรม','Activities')]
  ];
  root.innerHTML=`
    <div class="db-heading"><h1>${t('โปรไฟล์','Profile')}</h1>
      <button class="primary" id="export-account"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4"/></svg>${t('ดาวน์โหลดข้อมูลของฉัน','Download my data')}</button>
    </div>
    <div role="status" class="export-message"></div>
    <div class="db-box profile-card">
      <div class="profile-id">
        <div class="monogram" aria-hidden="true"></div>
        <div class="profile-info"><h2></h2><div class="profile-email"></div><span>${roles[user.role]}</span></div>
      </div>
      <div class="profile-stats">${stats.map(([n,label])=>`<div>${n}<small>${label}</small></div>`).join('')}</div>
    </div>
    <div class="histories">
      <div class="db-box login-history">
        <div class="history-head"><h2>${icon('clock')}${t('ประวัติการเข้าสู่ระบบ','Login history')}</h2>
          <select aria-label="${t('กรองผลการเข้าสู่ระบบ','Filter login results')}">
            <option value="">${t('ทั้งหมด','All')}</option>
            <option value="1">${t('สำเร็จ','Successful')}</option>
            <option value="0">${t('ไม่สำเร็จ','Failed')}</option>
          </select>
        </div>
        <ul></ul><button class="more"></button>
      </div>
      <div class="db-box account-history">
        <div class="history-head"><h2>${icon('layers')}${t('กิจกรรมบัญชี','Account activity')}</h2>
          <select aria-label="${t('กรองกิจกรรม','Filter activity')}">
            <option value="">${t('ทั้งหมด','All')}</option>
            <option value="account">${t('บัญชี','Account')}</option>
            <option value="photos">${t('รูปภาพ','Photos')}</option>
          </select>
        </div>
        <ul></ul><button class="more"></button>
      </div>
    </div>
    <div class="export-hint">${t('ไฟล์ JSON มีข้อมูลบัญชี ประวัติการเข้าสู่ระบบ กิจกรรม และรายละเอียดรูป ดาวน์โหลดรูปต้นฉบับได้ที่','The JSON includes account details, login history, activity and photo metadata. Download originals in')}
      <a href="#/app/browse">${t('โฟลเดอร์รูป','Photo folders')} →</a>
    </div>`;
  $('.monogram').textContent=[user.firstName,user.lastName].map(name=>Array.from(name||'')[0]).join('').toUpperCase();
  $('.profile-info h2').textContent=user.firstName+' '+user.lastName;
  $('.profile-email').textContent=user.email;
  function history(panel,items,isLogin){
    const list=panel.querySelector('ul'),filter=panel.querySelector('select'),more=panel.querySelector('.more');
    let rows,shown;
    function append(){
      for(const event of rows.slice(shown,shown+6)){
        const li=document.createElement('li');
        const success=!!Number(event.success);
        const [symbol,title]=isLogin?['person',methods[event.method]||event.method]:actions[event.type]||['clock',event.type];
        li.innerHTML=`<div class="tile">${icon(symbol)}</div><div class="event-body"><div></div><small></small><time datetime="${iso(event.ts)}">${date(event.ts)}</time></div>`;
        li.querySelector('.event-body div').textContent=title;
        if(isLogin){
          const result=document.createElement('span');
          result.className=success?'passed':'failed';
          result.textContent=success?t('สำเร็จ','Success'):t('ไม่สำเร็จ','Failed');
          li.append(result);
        }else{
          li.querySelector('small').textContent=event.type==='zip'?event.detail+t(' รูป',' photos'):event.detail;
        }
        list.append(li);
      }
      shown=list.children.length;
      if(!shown)list.textContent=t('ยังไม่มีรายการ','No records');
      more.hidden=shown>=rows.length;
      more.textContent=t('ดูเพิ่มเติม','Show more')+' ('+(rows.length-shown)+')';
    }
    filter.onchange=()=>{
      rows=items.filter(event=>{
        if(!filter.value)return true;
        if(isLogin)return Number(event.success)===Number(filter.value);
        return ['upload','move','edit','delete','zip'].includes(event.type)===(filter.value==='photos');
      });
      shown=0;
      list.replaceChildren();
      append();
    };
    more.onclick=append;
    filter.onchange();
  }
  history($('.login-history'),logins,true);
  history($('.account-history'),activity,false);

  const button=$('#export-account'),message=$('.export-message');
  button.onclick=async()=>{
    button.disabled=true;
    message.textContent=t('กำลังเตรียมไฟล์…','Preparing download…');
    try{
      const current=await request('profile');
      if(signal.aborted)return;
      if(!current.user||current.user.id!==user.id){
        location.replace('#/login');
        return;
      }
      const blob=new Blob([JSON.stringify(personalData(current),null,2)],{type:'application/json;charset=utf-8'});
      const link=document.createElement('a');
      link.href=URL.createObjectURL(blob);
      link.download='PhotoSort-profile-'+new Date().toISOString().slice(0,10)+'.json';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      message.textContent=t('สร้างไฟล์แล้ว กรุณาเก็บไฟล์นี้ไว้เป็นส่วนตัว','File ready. Keep this download private.');
    }catch{
      message.textContent=t('ดาวน์โหลดไม่สำเร็จ กรุณาลองอีกครั้ง','Download failed. Please try again.');
    }finally{button.disabled=false}
  };
}
