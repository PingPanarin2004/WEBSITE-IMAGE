from pathlib import Path
def patch(name,*replacements):
 p=Path('web')/name
 s=p.read_text(encoding='utf-8-sig')
 for a,b in replacements:
  assert a in s,a
  s=s.replace(a,b)
 p.write_text(s,encoding='utf-8')
patch('index.html',('<title>', '<link rel="preload" href="vendor/thai.ttf" as="font" type="font/ttf" crossorigin>\n<title>'))
patch('lab.html',('<script type="module" src="js/lab.js">','<script type="module" src="js/theme.js"></script>\n<script type="module" src="js/lab.js">'))
patch('js/main.js',("import {initCity} from './atrium.js';",""),("initCity($('#city'),$('#explode'),$('#rotate'));","""// Keep the initial form and text independent of the WebGL module.
const cityObserver=new IntersectionObserver(entries=>{
  if(!entries.some(entry=>entry.isIntersecting))return;
  cityObserver.disconnect();
  import('./atrium.js').then(({initCity})=>initCity($('#city'),$('#explode'),$('#rotate')));
});
cityObserver.observe($('#city'));

// Display the existing dashboard totals without changing their accessible value.
const totals=new MutationObserver(records=>{
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  for(const record of records)for(const node of record.addedNodes){
    if(node.nodeType!==1)continue;
    for(const item of node.querySelectorAll('.metrics button>div:first-of-type')){
      const n=Number(item.textContent);
      if(Number.isInteger(n)&&n>0){
        item.style.setProperty('--total',n);
        item.classList.add('count-in');
      }
    }
  }
});
totals.observe($('#dashboard'),{childList:true,subtree:true});"""))
patch('js/atrium.js',('resize.observe(host);','resize.observe(canvas);resize.observe(host);'),('const radius=(118','const radius=(124'),('5+intro*22','5+intro*23'),('11-intro*7','11-intro*9'),('0x8e9da2','0x536574'),('0x607d90','0x435766'),('const dusk=night+(1-night)*(dark?.56:0);','const dusk=night+(1-night)*(dark ? .63 : 0);'),('auth?.000022:.000044','auth ? .000022 : .000044'),('    const w=canvas.clientWidth','    const w=canvas.clientWidth'))
patch('js/tower-scene.js',('3.1,235','3.1,205'),('2.95,262','2.95,184'),('3.45,209','3.45,222'),('devicePixelRatio,2','devicePixelRatio,host.clientWidth<640?1.25:1.65'),('  function select(b){','''  let focusFrame=0;
  function stopFocus(){cancelAnimationFrame(focusFrame)}
  controls.addEventListener('start',stopFocus);
  function select(b){
    stopFocus();'''),('camera.zoom=1;\n    layout();','''camera.zoom=1;
    layout();
    if(!b||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const start=performance.now();
    function focusTower(now){
      if(disposed)return;
      const u=Math.min(1,(now-start)/420);
      camera.zoom=1+.09*u*u*(3-2*u);
      camera.updateProjectionMatrix();render();
      if(u<1)focusFrame=requestAnimationFrame(focusTower);
    }
    focusFrame=requestAnimationFrame(focusTower);'''),('disposed=true;cancelAnimationFrame','disposed=true;stopFocus();cancelAnimationFrame'),('zoom(factor){','zoom(factor){\n    stopFocus();'))
patch('studio.css',('body.sql-lab{\n --paper',':root[data-theme=light] body.sql-lab{\n --paper'),('#home{width:100%}', 'main#home{width:100%}'),('aria-selected=true','aria-pressed=true'),(' 30%,transparent 63%', ' 43%,transparent 65%'),('left:43%;width:57%;top:0','left:43%;width:57%;top:-4%;mask-image:linear-gradient(90deg,transparent,#000 21%)'),('height:53%;top:47%','height:50%;top:43%;mask-image:none'),('bottom:6%;justify-content','bottom:5%;justify-content'),('height:calc(100svh - 64px);position:sticky','height:calc(100svh - 64px);position:sticky'))

