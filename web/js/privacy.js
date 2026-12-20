export function privacyPage(root, t) {
  const topics = [
    [t('การตั้งค่าและอุปกรณ์','Preferences and devices'),
      t('เบราว์เซอร์จำธีมและภาษาไว้จนกว่าจะเปลี่ยนหรือลบค่า MySQL เก็บชื่อเบราว์เซอร์ ระบบปฏิบัติการ และเวลาหมดอายุของเซสชัน ระบบเก็บกุญแจสาธารณะของ Passkey และเข้ารหัสคีย์ MFA กับ API key ในเครื่อง เมื่อกดทดสอบ LINE Bot ระบบจะส่ง API key ไปยัง Bot URL ที่ระบุ คุณลบบัญชีและรูปที่หน้า ตั้งค่า ได้',
        'Your browser remembers language and theme until changed or cleared. MySQL stores browser and OS labels and session expiry. PhotoSort stores passkey public keys and encrypts MFA secrets and API keys locally. Testing LINE sends the API key to the specified bot URL. Settings lets you delete your account and photos.')],
    [t('ข้อมูลที่เก็บ', 'Data collected'),
      t('PhotoSort จำภาษาที่เลือกและใช้คุกกี้เซสชันเมื่อเข้าสู่ระบบ ฐานข้อมูลเก็บชื่อ อีเมล บทบาท และรหัสผ่านที่ผ่านการแฮชของบัญชีที่สมัครและบัญชีเดโม รวมถึงรหัสบัญชี เวลา วิธี และผลการเข้าสู่ระบบ Apache บันทึก IP เวลา ไฟล์ที่เรียก และข้อมูลเบราว์เซอร์',
        'PhotoSort remembers your language and uses a sign-in session cookie. The database stores registered and demo account names, emails, roles, password hashes and sign-in records (account ID, time, method and outcome). Apache logs IP addresses, times, requested files and browser information.')],
    [t('รูปที่อัปโหลด','Uploaded photos'),
      t('เมื่อเลือกรูป ระบบจะส่งชื่อไฟล์ รหัส และพอยต์ไปยัง XAMPP เพื่อคำนวณโฟลเดอร์ เมื่อกดอัปโหลด ระบบจะเก็บไฟล์ต้นฉบับใน photo-storage แยกตามบัญชี และเก็บรายละเอียดใน MySQL จนกว่าจะลบออก',
        'Selecting photos sends filenames, codes and points to local XAMPP for classification. Uploading saves original files by account in photo-storage and metadata in MySQL until removed.')],
    [t('การเข้าชมและการดูแลระบบ','Page views and administration'),
      t('เมื่อเข้าสู่ระบบ ระบบจะบันทึกหน้าที่เข้าชมและเวลาใน MySQL ผู้ดูแลระบบดูประวัติการใช้งาน จัดการแผนกและสิทธิ์ สำรองข้อมูลและรูปของทุกบัญชีได้ ระบบบันทึกการเปลี่ยนสิทธิ์ การแก้กฎ และการสำรองข้อมูลเพื่อตรวจสอบย้อนหลัง',
        'MySQL records signed-in page visits and times. Administrators can review activity, manage departments and roles, and back up account metadata and photos. Changes to roles and rules and backup actions are logged.')],
    [t('ประวัติกิจกรรม','Account activity'),
      t('ระบบเก็บประวัติการสมัคร การเริ่มใช้งาน การตั้งรหัสผ่านใหม่ การจัดการรูป และการสร้าง ZIP ใน MySQL เพื่อให้คุณตรวจสอบการใช้งานได้ ชื่อไฟล์อาจยังปรากฏในประวัติหลังลบรูปจนกว่าจะลบประวัติ ดาวน์โหลดข้อมูลบัญชีและประวัติได้ที่หน้าโปรไฟล์',
        'MySQL stores registration, onboarding, password resets, photo changes and ZIP creation for your account history. Filenames may remain in the history after photo deletion until the history is removed. Export your account data and history from Profile.')],
    [t('วัตถุประสงค์', 'Why we use it'),
      t('เราใช้ค่าภาษาเพื่อเปิดเว็บในภาษาที่คุณเลือก ใช้ข้อมูลบัญชีเพื่อยืนยันตัวตน และใช้ประวัติการเข้าสู่ระบบกับบันทึกการเข้าถึงเพื่อตรวจสอบปัญหาและดูแลความปลอดภัย',
        'We use your language preference to display the site, account information to verify sign-ins, and sign-in and access logs for troubleshooting and security.')],
    [t('สถานที่และระยะเวลาจัดเก็บ', 'Storage and retention'),
      t('เบราว์เซอร์เก็บ ps.lang จนกว่าคุณจะเปลี่ยนหรือลบค่า เซสชันมีอายุ 30 นาทีหรือสิ้นสุดเมื่อออกจากระบบ บัญชีและประวัติเข้าสู่ระบบอยู่ใน MySQL จนกว่าผู้ดูแลจะลบ บันทึก Apache อยู่จนกว่าจะถูกลบหรือหมุนเวียน รหัสตั้งรหัสผ่านใหม่ของสมาชิกเก็บในไฟล์ reset-mail บนเครื่อง XAMPP ใช้ได้ 5 นาที ระบบลบไฟล์เมื่อใช้สำเร็จหรือเมื่อมีคำขอใหม่หลังหมดอายุ',
        'The browser retains ps.lang until changed or removed. Sessions last 30 minutes or until sign-out. MySQL accounts and login history remain until removed. Apache logs remain until deleted or rotated. Local reset-mail files contain member reset codes valid for 5 minutes. Files are deleted after successful use or on the next request after expiry.')],
    [t('สิทธิของคุณตาม PDPA', 'Your rights under the PDPA'),
      t('ตามเงื่อนไขที่กฎหมายกำหนด คุณอาจขอเข้าถึงหรือรับสำเนา แก้ไข ลบ โอน ระงับการใช้ หรือคัดค้านการประมวลผลข้อมูลได้ หากใช้ความยินยอมเป็นฐาน คุณสามารถถอนความยินยอมได้ และมีสิทธิร้องเรียนต่อหน่วยงานที่เกี่ยวข้อง',
        'Subject to legal conditions, you may request access, a copy, correction, deletion, transfer or restriction of your data, or object to processing. You may withdraw consent where it applies and lodge a complaint with the relevant authority.')],
    [t('ดาวน์โหลดหรือลบข้อมูล', 'Download or delete data'),
      t('ดาวน์โหลดค่าภาษาเป็นไฟล์ JSON หรือลบค่าเพื่อกลับไปใช้ภาษาไทย ปุ่มเหล่านี้มีผลเฉพาะเว็บไซต์นี้ในเบราว์เซอร์นี้ หากต้องการใช้สิทธิเกี่ยวกับบันทึกการเข้าถึง โปรดติดต่อผู้ดูแลเครื่อง XAMPP ที่ให้บริการเว็บไซต์นี้ พร้อมแจ้งวันและเวลาโดยประมาณที่เข้าชม',
        'Download the language setting as JSON or delete it to return to Thai. These controls affect only this site in this browser. For requests about access logs, contact the administrator of the XAMPP host and provide the approximate date and time of your visit.')]
  ];
  root.innerHTML = `
    <a href="#/" class="back">← &nbsp;${t('กลับหน้าแรก','Back home')}</a>
    <h1>${t('นโยบายความเป็นส่วนตัว','Privacy policy')}</h1>
    <div class="notice"><i></i>${t('โหมดเดโม · บัญชีและรูปที่อัปโหลดเก็บบนเครื่องที่รัน XAMPP','Demo mode · Accounts and uploaded photos are stored on the XAMPP computer.')}</div>
    <div class="policy">
      <aside>${topics.map(([name],i)=>`<button data-topic="${i}">0${i+1} &nbsp; ${name}</button>`).join('')}</aside>
      <div class="content">
        ${topics.map(([name,body],i)=>`<div class="topic"><h2 tabindex="-1"><span>0${i+1}</span>${name}</h2><p>${body}</p></div>`).join('')}
        <div class="tools">
          <button class="primary" id="export-pref">${t('ดาวน์โหลด JSON','Download JSON')}</button>
          <button id="clear-pref" ${localStorage.getItem('ps.lang')===null?'disabled':''}>${t('ลบค่าภาษา','Delete language setting')}</button>
        </div>
        <div role="status"></div>
        <a class="source" href="https://www.ipthailand.go.th/wp-content/uploads/2026/11/PDPA_Guideline_v_1.pdf#page=24" target="_blank" rel="noopener noreferrer">${t('คู่มือ PDPA ของกรมทรัพย์สินทางปัญญา','PDPA guide from the Department of Intellectual Property')} (PDF) ↗</a>
      </div>
    </div>`;
  root.querySelectorAll('[data-topic]').forEach(button=>{
    button.onclick=()=>{
      const heading=root.querySelectorAll('h2')[button.dataset.topic];
      heading.focus({preventScroll:true});
      heading.scrollIntoView({block:'start'});
    };
  });
  root.querySelector('#export-pref').onclick=()=>{
    const link=document.createElement('a');
    const value=localStorage.getItem('ps.lang');
    const json=JSON.stringify(value===null?{}:{'ps.lang':value},null,2);
    link.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));
    link.download='photosort-preferences.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  root.querySelector('#clear-pref').onclick=()=>{
    if(!confirm(t('ลบค่าภาษาที่บันทึกไว้และกลับไปใช้ภาษาไทยหรือไม่','Delete your saved language and return to Thai?')))return;
    localStorage.removeItem('ps.lang');
    window.dispatchEvent(new Event('photosort:language-reset'));
    root.querySelector('[role=status]').textContent='ลบค่าภาษาแล้ว';
  };
}

