from pathlib import Path
def edit(name,*pairs):
 p=Path('web')/name
 s=(Path('review/original')/name).read_text(encoding='utf8')
 for a,b in pairs:
  assert a in s,a
  s=s.replace(a,b)
 p.write_text(s,encoding='utf8')
for name in ('index.html','lab.html'):
 edit(name,('<script type="module"', '<link rel="stylesheet" href="studio.css">\n<script type="module"') if name=='lab.html' else ('<script type="importmap">','<link rel="stylesheet" href="studio.css">\n<script type="importmap">'),*( [('<body>','<body class="sql-lab">')] if name=='lab.html' else [('<article>','<div class="chapters"><article>'),('</article>','</article><div id="story"></div></div>'),('<div id="feed"><strong></strong><div id="files"></div></div>',''),('<div id="stats"></div>','')]))
edit('js/city.js',('export function initCity','export function fallbackCity'),('  function loop(now){','  let raf;\n  function loop(now){\n    raf=0; if(!host.offsetWidth||document.hidden)return;'),('    requestAnimationFrame(loop);','    if(rotate.ariaPressed==="true"||gap!==(explode.ariaPressed==="true"?5:0))wake();'),('  requestAnimationFrame(loop);','  function wake(){if(!raf)raf=requestAnimationFrame(loop)}\n  new ResizeObserver(wake).observe(host);\n  document.addEventListener("visibilitychange",wake);wake();'),('requestAnimationFrame(frame);','last=0; wake();'))
s=Path('review/original/js/main.js').read_text(encoding='utf8')
edit('js/main.js',("from './city.js'","from './atrium.js'"),("icon('sparkle')+t('ระบบจัดรูปงาน Commissioning ระบบไฟอาคาร','Electrical commissioning photo organizer')","'PhotoSort AI &nbsp; / &nbsp; Commissioning'"),("ทุกชั้น ทุกรูป<span>เข้าที่ของมันเอง","ทุกภาพ<span>มีที่ของมัน"),("Every floor.<span>Every photo in place.","Every photo.<span>In its place."),(s[s.index("  fill('strong'"):s.index("  route();")],"""  fill('#story',`
    <article><small>02　/　FLOORS</small><h2>${t('จากอาคาร<br>ถึงแต่ละชั้น','Floor by floor')}</h2>
    <p>${t('รหัสในชื่อไฟล์ช่วยระบุอาคารและชั้น เพื่อเปิดดูภาพทดสอบในพื้นที่เดียวกันได้ทันที','Filename codes bring test photos from the same building and floor together.')}</p></article>
    <article><small>03　/　INDEX CODE</small><h2>${t('แยกชั้นให้เห็น<br>ถึงอุปกรณ์','Down to each device')}</h2>
    <p>Building → Floor → Equipment → Index Code</p>
    <div id="feed"><strong></strong><div id="files"></div></div></article>
    <article><small>04　/　GALLERY</small><h2>${t('ภาพงานระบบ<br>แยกตามหมวด','One gallery.<br>Three categories.')}</h2>
    <div id="stats">${['Graphic','Onsite','IVIVA'].map((cat,i)=>`<figure><svg viewBox="0 0 120 95" aria-hidden="true">${[
    '<path d="M12 15H108V80H12ZM44 15V52H80V15M12 60H44M80 65H108M24 30H34M92 30H102M60 52V80"/><path stroke="#fac580" d="M28 35V57H57V30H95"/>',
    '<path d="M24 10H96V85H24ZM60 10V85M31 19H52V31H31ZM68 19H89V31H68ZM51 47V59M69 47V59M29 71H54M66 71H91M29 76H54M66 76H91"/><circle fill="#ffd397" cx="41" cy="42" r="3"/>',
    '<path d="M12 15H108V80H12ZM12 28H108M39 28V80M20 39H30M20 49H30M20 59H30M49 69H99"/><path stroke="#8ee3ce" d="M48 58L59 46L67 53L79 37L90 48L99 42"/>'
    ][i]}</svg>${cat}</figure>`).join('')}</div></article>
    <article><small>05　/　PHOTOSORT AI</small><h2>${t('จัดการทุกภาพ<br>ในอาคารของคุณ','Your building.<br>Every photo.')}</h2>
    <a class="primary" href="#/login">${t('เข้าสู่ระบบ','Sign in')}${icon('arrow')}</a></article>`);
  fill('#feed strong',t('ตัวอย่างการจัดหมวดหมู่','Classification examples'));
"""+s[s.index("  fill('#files'"):s.index("  fill('#stats'")]))
edit('js/tower-scene.js',('0xd7eaff,2.2','0xffebce,2.45'),('0x526cc7,1.65','0x51657c,1.8'),('0x63ffcf','0x72dfff'),('new T.MeshLambertMaterial({map','new T.MeshStandardMaterial({roughness:.32,metalness:.18,map'),('const pitch=.38+.24','const pitch=.38+.32'))

