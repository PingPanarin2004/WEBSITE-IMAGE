const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const roles=['admin','member','viewer'];

export function adminPage(root,user,t,icon,signal){
  const $=s=>root.querySelector(s);
  const title=t('หลังบ้าน','Admin');
  document.title=title+' | PhotoSort';
  function denied(){
    document.title='403 | PhotoSort';
    root.innerHTML=`<div class="db-box denied"><div>403</div><h1>${t('ไม่มีสิทธิ์เข้าถึงหน้านี้','Access denied')}</h1>
      <p>${t('หน้านี้สำหรับผู้ดูแลระบบเท่านั้น','Only administrators can open this page.')}</p>
      <a class="primary" href="#/app">← ${t('กลับไปหน้าภาพรวม','Back to overview')}</a></div>`;
  }
  if(user.role!=='admin')return denied();
  const tabs=[
    ['users',t('ผู้ใช้&สิทธิ์','Users & roles')],['logins',t('ประวัติผู้ใช้งาน','Login history')],
    ['activity',t('กิจกรรม/การเข้าชม','Activity & visits')],['audit',t('บันทึกการแก้ไข','Audit log')],
    ['stats',t('สถิติ','Statistics')],['rules',t('กฎจัดกลุ่ม','Grouping rules')],['backup',t('สำรองข้อมูล','Backup')]
  ];
  const messages={
    lastAdmin:t('ต้องมีผู้ดูแลระบบอย่างน้อยหนึ่งคน','At least one administrator is required.'),
    stale:t('ข้อมูลมีการเปลี่ยนแปลง กรุณาโหลดใหม่','Data changed. Refresh to continue.'),
    rules:t('กรอกรหัสและชื่ออาคารให้ครบ รหัสต้องไม่ซ้ำกัน','Enter valid, unique prefixes and building names.'),
    invalid:t('ข้อมูลไม่ถูกต้อง','Invalid input.'),
    missing:t('ไม่พบไฟล์ต้นฉบับบางรายการ จึงยังสร้าง ZIP ไม่ได้','Some originals are missing. ZIP was not created.'),
    server:t('ทำรายการไม่สำเร็จ โปรดลองอีกครั้ง','Request failed. Please try again.')
  };
  const loginLabel=t('เข้าสู่ระบบ','Sign-in');
  const labels={signup:t('สมัครสมาชิก','Registration'),upload:t('อัปโหลดรูป','Upload'),move:t('ย้ายรูป','Move'),edit:t('แก้ไขรูป','Edit'),delete:t('ลบรูป','Delete'),page:t('เข้าชมหน้า','Page view'),
    bot:'LINE Bot',reset:t('ตั้งรหัสผ่านใหม่','Password reset'),password:t('เปลี่ยนรหัสผ่าน','Password changed'),zip:'ZIP',
    role:t('เปลี่ยนสิทธิ์','Change role'),department:t('เปลี่ยนแผนก','Department'),rules:tabs[5][1],backupJson:t('สำรองข้อมูล JSON','JSON backup'),backupZip:t('สำรองรูป ZIP','ZIP backup')};
  const format=new Intl.DateTimeFormat(document.documentElement.lang,{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const date=ts=>ts?format.format(ts*1000):'—';
  const save=t('บันทึก','Save');
  const success=t('สำเร็จ','Success'),failure=t('ไม่สำเร็จ','Failed');
  const when=t('วันและเวลา','Date and time'),name=t('ชื่อผู้ใช้','User'),dept=t('แผนก','Department'),role=t('สิทธิ์','Role');
  const empty=t('ยังไม่มีรายการ','No records');
  const selected=new URLSearchParams(location.hash.split('?')[1]).get('tab');
  let tab=tabs.find(([key])=>key===selected)?.[0]||'users';
  let data,users,dirty=false,busy=false;
  root.innerHTML=`<div class="db-heading"><h1>${title}</h1><a class="ad-btn" href="lab.html">SQL Lab ↗</a><button class="ad-btn" id="ad-reload">${icon('rotate')}${t('โหลดใหม่','Refresh')}</button></div>
    <div class="admin-tabs">${tabs.map(([key,text])=>`<button data-tab="${key}">${escape(text)}</button>`).join('')}</div>
    <div class="ad-status" role="status"></div><div class="ad-body"></div>`;
  const body=$('.ad-body'),status=$('.ad-status');
  const say=(value='',bad=false)=>{status.textContent=value;status.classList.toggle('bad',bad)};
  async function api(action,extra={}){
    const response=await fetch('api/auth.php',{method:'POST',headers:{'Content-Type':'application/json'},signal,
      body:JSON.stringify({action,owner:user.id,...extra})});
    if(response.status===401){location.replace('#/login');throw Error()}
    if(response.status===403){denied();throw Error()}
    if(!response.ok){
      const err=await response.json();
      throw Error((messages[err.error]||messages.server)+(err.line?' · '+t('แถว ','Row ')+err.line:''));
    }
    return action==='adminZip'?response.blob():response.json();
  }
  async function run(fn){
    if(busy)return;
    busy=true;root.inert=true;say(t('กำลังดำเนินการ…','Working…'));
    try{await fn()}catch(e){if(!signal.aborted)say(e.message||messages.server,true)}
    finally{busy=false;root.inert=false}
  }
  async function reload(message=''){
    data=await api('adminData');
    if(signal.aborted)return;
    users=new Map(data.users.map(u=>[u.id,u]));
    draw();say(message);
  }
  const full=u=>u.firstName+' '+u.lastName;
  const who=id=>users.has(id)?full(users.get(id))+' (#'+id+')':'#'+id;
  const statCards=items=>`<div class="ad-stats">${items.map(([label,n])=>`<div class="db-box"><small>${label}</small><div>${Number(n).toLocaleString()}</div></div>`).join('')}</div>`;
  function table(headers,items,values,paint,bind){
    const box=document.createElement('div');
    box.className='ad-table db-box';
    box.innerHTML=`<div class="ad-tools"><input type="search" placeholder="${t('ค้นหาในรายการ','Search records')}" aria-label="${t('ค้นหาในรายการ','Search records')}"><small></small></div>
      <div class="ad-scroll"><table><thead><tr>${headers.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody></tbody></table></div>
      <div class="ad-pager"><button>← ${t('ก่อนหน้า','Previous')}</button><span></span><button>${t('ถัดไป','Next')} →</button></div>`;
    body.append(box);
    const find=s=>box.querySelector(s);
    const input=find('input'),prev=find('.ad-pager button'),next=find('.ad-pager button:last-child');
    let index=0;
    function render(){
      const q=input.value.trim().toLowerCase();
      const filtered=q?items.filter(row=>values(row).join(' ').toLowerCase().includes(q)):items;
      const count=filtered.length;
      const entries=filtered.slice(index,index+12);
      find('small').textContent=count+t(' รายการ',' records');
      find('tbody').innerHTML=entries.length?entries.map(item=>'<tr>'+ (paint?paint(item):values(item).map(v=>'<td>'+escape(v)+'</td>').join(''))+'</tr>').join(''):
        `<tr><td colspan="${headers.length}">${empty}</td></tr>`;
      for(const cell of box.querySelectorAll('td'))cell.dataset.label=headers[cell.cellIndex];
      if(bind)box.querySelectorAll('tbody tr').forEach((tr,i)=>{if(entries[i])bind(tr,entries[i])});
      find('.ad-pager').hidden=count<=12;
      prev.disabled=!index;next.disabled=index+12>=count;
      find('.ad-pager span').textContent=(index+1)+'–'+Math.min(index+12,count)+' / '+count;
    }
    prev.onclick=()=>{index-=12;render()};next.onclick=()=>{index+=12;render()};
    input.oninput=()=>{index=0;render()};render();
  }
  function userTable(){
    table([name,dept,role,t('รูป','Photos'),loginLabel,t('ล่าสุด','Last seen'),save],data.users,
      u=>[full(u),u.email,u.role,u.department,u.id],u=>`
        <td>${escape(full(u))}${user.id===u.id?' · '+t('คุณ','You'):''}<small>${escape(u.email)}</small></td>
        <td><input aria-label="${dept}" maxlength="100" value="${escape(u.department)}" placeholder="—"></td>
        <td><select aria-label="${role}">${roles.map(r=>`<option ${r===u.role?'selected':''}>${r}</option>`).join('')}</select></td>
        <td>${u.photos}</td><td>${u.logins}</td><td>${date(u.lastSeen)}</td><td><button class="ad-btn" disabled>${save}</button></td>`,
      (tr,u)=>{
        const button=tr.querySelector('button'),input=tr.querySelector('input'),select=tr.querySelector('select');
        tr.oninput=tr.onchange=()=>button.disabled=select.value===u.role&&input.value.trim()===u.department;
        button.onclick=()=>{
          if(select.value!==u.role&&!confirm(t('เปลี่ยนสิทธิ์ของ ','Change role for ')+u.email+' · '+u.role+' → '+select.value+'?'))return;
          run(async()=>{
            await api('adminUser',{target:u.id,oldRole:u.role,oldDept:u.department,role:select.value,department:input.value});
            if(user.id===u.id&&select.value!=='admin'){location.replace('#/app');return}
            await reload(t('บันทึกข้อมูลผู้ใช้แล้ว','User saved.'));
          });
        };
      });
  }
  function activity(){
    const pages=data.activity.filter(e=>e.type==='page'),top=new Map();
    for(const e of pages)top.set(e.detail,(top.get(e.detail)||0)+1);
    const ok=data.logins.filter(e=>Number(e.success)).length;
    body.innerHTML=statCards([[t('ยอดเข้าชม','Page views'),pages.length],[t('ผู้เข้าชมไม่ซ้ำ','Unique visitors'),new Set(pages.map(e=>e.uid)).size],
      [t('อัปโหลด','Uploads'),data.activity.filter(e=>e.type==='upload').length],[t('เข้าสู่ระบบสำเร็จ','Successful sign-ins'),ok],[t('เข้าสู่ระบบไม่สำเร็จ','Failed sign-ins'),data.logins.length-ok]])+
      `<div class="db-box top-pages"><h2>${t('หน้าที่เข้าชมบ่อย','Top pages')}</h2>${[...top].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([page,n])=>`<div><span>${escape(page)}</span><div><div style="width:${n/Math.max(...top.values())*100}%"></div></div>${n}</div>`).join('')||empty}</div>
      <h2>${t('เหตุการณ์ล่าสุด','Event feed')}</h2>`;
    const events=[...data.activity,...data.logins.map(e=>({...e,type:'login',detail:e.method+' · '+(Number(e.success)?success:failure)}))].sort((a,b)=>b.ts-a.ts);
    table([when,name,t('กิจกรรม','Event'),t('รายละเอียด','Details')],events,e=>[date(e.ts),who(e.uid),e.type==='login'?loginLabel:labels[e.type]||e.type,e.detail]);
  }
  function stats(){
    const s=data.stats;
    const days=Array.from({length:14},(_,i)=>{
      const day=new Date();day.setHours(0,0,0,0);day.setDate(day.getDate()+i-13);
      return {day,n:0};
    });
    for(const e of data.activity)if(e.type==='upload'){
      const d=days.find(x=>x.day.toDateString()===new Date(e.ts*1000).toDateString());
      if(d)d.n++;
    }
    const max=Math.max(1,...days.map(d=>d.n));
    body.innerHTML=statCards([[t('ผู้ใช้','Users'),users.size],[t('รูปทั้งหมด','Photos'),s.photos],[t('อาคาร','Buildings'),s.buildings],[t('หมวดหมู่','Categories'),s.categories],[t('รอตรวจสอบ','Pending review'),s.pending]])+
      `<div class="db-box"><h2>${t('ยอดอัปโหลด 14 วันล่าสุด','Uploads in the last 14 days')}</h2>
      <div class="ad-chart">${days.map(({day,n})=>`<div title="${day.toLocaleDateString()} · ${n}"><span>${n}</span><div style="height:${n/max*80}%"></div><small>${day.getDate()}/${day.getMonth()+1}</small></div>`).join('')}</div>
      <small>${t('นับจากการอัปโหลดจริง ไม่รวมรูปตัวอย่าง','Recorded uploads only. Sample photos are excluded.')}</small></div>`;
  }
  function rules(){
    body.innerHTML=`<div class="db-box rule-box"><h2>${tabs[5][1]}</h2>
      <small>${t('ใช้เมื่ออัปโหลดหรือแก้ไขรูป ไม่ย้ายไฟล์เดิมย้อนหลัง','Applied when uploading or editing. Existing files stay in place.')}</small>
      <div class="rule-line"><span>${t('คำนำหน้า','Prefix')}</span><span>${t('อาคาร','Building')}</span></div>
      <div id="rule-lines"></div>
      <div class="rule-actions"><button class="ad-btn" id="add-rule">+ ${t('เพิ่มแถว','Add row')}</button>
      <button class="ad-btn" id="reset-rules">${t('คืนค่าเริ่มต้น','Restore defaults')}</button>
      <button id="save-rules" class="primary">${t('บันทึกกฎ','Save rules')}</button></div></div>`;
    const lines=$('#rule-lines');
    function add(prefix='',building=''){
      const row=document.createElement('div');
      row.className='rule-line';
      row.innerHTML=`<input maxlength="32" aria-label="Prefix" placeholder="LAB"><input maxlength="60" aria-label="${t('อาคาร','Building')}" placeholder="QA Tower"><button aria-label="${t('ลบแถว','Remove row')}">×</button>`;
      row.children[0].value=prefix;row.children[1].value=building;
      row.oninput=()=>{dirty=true};
      row.querySelector('button').onclick=()=>{row.remove();dirty=true};
      lines.append(row);
    }
    function load(obj){lines.replaceChildren();Object.entries(obj).forEach(pair=>add(...pair))}
    load(data.grouping.rules);
    $('#add-rule').onclick=()=>{add();dirty=true;lines.lastChild.firstChild.focus()};
    $('#reset-rules').onclick=()=>{
      if(!confirm(t('แทนที่รายการด้วยค่าเริ่มต้นและบันทึกทันทีหรือไม่','Restore and save the default rules now?')))return;
      load(data.defaults);dirty=true;$('#save-rules').click();
    };
    $('#save-rules').onclick=()=>run(async()=>{
      const rows=Array.from(lines.children,r=>({prefix:r.children[0].value,building:r.children[1].value}));
      await api('adminRules',{rows,revision:data.grouping.revision});
      dirty=false;await reload(t('บันทึกกฎแล้ว','Rules saved.'));
    });
  }
  function backup(){
    body.innerHTML=`<div class="ad-backups">${[
      ['JSON','layers',t('ข้อมูลระบบ','Metadata'),t('ผู้ใช้ รายละเอียดรูป ประวัติ กิจกรรม และกฎ ไม่รวมรหัสผ่านหรือคีย์ลับ','Users, photo metadata, history, activity and rules. Excludes passwords and secret keys.')],
      ['ZIP','folder',t('รูปทั้งหมด','All photos'),t('ไฟล์ต้นฉบับทุกบัญชี แยกตามรหัสผู้ใช้และโฟลเดอร์งาน','Original files organized by user ID and project folder.')]
    ].map(([ext,k,heading,description])=>`<div class="db-box"><div class="tile">${icon(k)}</div><h2>${heading}</h2><small>${description}</small>
      <button class="primary" data-format="${ext}">${t('ดาวน์โหลด','Download')} ${ext}</button></div>`).join('')}</div>`;
    body.querySelectorAll('[data-format]').forEach(btn=>btn.onclick=()=>run(async()=>{
      const json=btn.dataset.format==='JSON';
      const result=await api(json?'adminExport':'adminZip');
      const url=URL.createObjectURL(json?new Blob([JSON.stringify(result,null,2)],{type:'application/json'}):result);
      const a=document.createElement('a');a.href=url;a.download='PhotoSort-'+new Date().toISOString().slice(0,10)+(json?'.json':'.zip');a.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      say(t('สร้างไฟล์แล้ว โปรดเก็บไว้เป็นส่วนตัว','File ready. Keep this backup private.'));
    }));
  }
  function draw(){
    body.replaceChildren();
    root.querySelectorAll('[data-tab]').forEach(btn=>btn.ariaPressed=String(btn.dataset.tab===tab));
    if(tab==='users')userTable();
    if(tab==='logins')table([when,name,t('อีเมล','Email'),t('วิธีเข้าสู่ระบบ','Method'),t('ผล','Result')],data.logins,
      e=>[date(e.ts),who(e.uid),users.get(e.uid)?.email,e.method,Number(e.success)?success:failure]);
    if(tab==='activity')activity();
    if(tab==='audit')table([when,name,t('การแก้ไข','Action'),t('รายการ','Target'),t('ก่อน','Before'),t('หลัง','After')],data.audit,
      e=>[date(e.ts),who(e.uid),labels[e.action]||e.action,e.target,e.previousValue||'—',e.newValue||'—']);
    if(tab==='stats')stats();
    if(tab==='rules')rules();
    if(tab==='backup')backup();
  }
  function discard(){
    if(dirty&&!confirm(t('ละทิ้งกฎที่ยังไม่บันทึกหรือไม่','Discard unsaved rules?')))return false;
    dirty=false;return true;
  }
  root.querySelectorAll('[data-tab]').forEach(btn=>btn.onclick=()=>{
    if(!data||tab===btn.dataset.tab||!discard())return;
    tab=btn.dataset.tab;
    history.replaceState(null,'','#/app/admin?tab='+tab);
    say();draw();
  });
  $('#ad-reload').onclick=()=>{if(discard())run(()=>reload())};
  run(()=>reload());
}
