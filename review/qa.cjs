const {chromium}=require(process.env.PW);
(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
const p=await b.newPage({viewport:{width:1440,height:900}});
p.on('pageerror',e=>console.log(e.message));
p.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(0,130))});
p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url().split('?')[0])});
const url='http://localhost/photosort/';
const snap=async name=>{await p.waitForTimeout(850);await p.screenshot({path:'review/'+process.argv[2]+name+'.png'})};
const user={id:1,firstName:'Test',lastName:'Studio',role:'admin',email:'studio@example.invalid',onboarded:true};
const photos=[{id:1,buildingFolder:'O02',floor:2,indexCode:'002-002-CR33',fileName:'002-002-CR33.jpg',category:'Graphic',confidence:1,ts:1700000000}];
let otp=false;
await p.route('**/api/**',r=>{
 const a=r.request().postDataJSON()?.action;
 if(a==='photo')return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160"><rect width="240" height="160" fill="#38667a"/></svg>'});
 return r.fulfill({json:a==='status'?otp?{mfa:true}:p.url().includes('welcome')?{user}:{}:{user,users:[user],photos,activity:[],logins:[],audit:[],grouping:{rules:[]},columns:[],rows:[],counts:{users:1,photos:1,activity:0,logins:0,audit:0},sql:'',devices:[],botUrl:'',passkeys:[]}});
});
await p.addInitScript(()=>{
 window.cls=0;window.lcp=0;
 new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput){window.cls+=e.value;if(e.value>.01)console.log('shift',e.sources.map(s=>s.node?.nodeName))}})).observe({type:'layout-shift',buffered:true});
 new PerformanceObserver(l=>window.lcp=l.getEntries().at(-1).startTime).observe({type:'largest-contentful-paint',buffered:true});
});
p.on('console',e=>{if(e.text().includes('shift'))console.log(e.text())});await p.goto(url+'#/');await p.waitForTimeout(2750);
await snap('home');
console.log('performance',await p.evaluate(async()=>{
 const begin=performance.now();let frames=0;
 while(performance.now()-begin<2000){await new Promise(requestAnimationFrame);frames++}
 return {lcp,cls,fps:frames*1000/(performance.now()-begin),canvas:document.querySelector('canvas').width};
}));
for(const n of [1,2,3,4,0]){
 await p.evaluate(n=>scrollTo(0,32+n*(innerHeight-64)),n);
 await snap('scene'+n);
}
await p.click('#rotate');await p.click('#explode');await snap('manual');await p.click('#explode');
await p.goto(url+'#/login');await snap('login');await p.goto(url+'#/');await p.emulateMedia({reducedMotion:'reduce'});
const sizes=[[1440,900],[390,844],[1920,1080],[1366,768],[1024,768],[768,1024],[430,932],[375,812],[360,800]];
for(const route of ['','login','signup','forgot','otp','guide','help','privacy','app/welcome','app','app/admin','app/admin?tab=activity','app/buildings','app/browse','app/upload','app/profile','app/settings','account','404','lab']){
 otp=route==='otp';
 await p.setViewportSize({width:1440,height:900});
 await p.goto(url+(route==='lab'?'lab.html':'#/'+(otp?'login':route)));
 await p.waitForTimeout(350);
 const name=route.replace(/[^a-z0-9]/g,'')||'hero';
 const errors=[];
 for(const theme of ['dark','light']){
 await p.evaluate(async t=>{(await import('./js/theme.js')).setTheme(t)},theme);
 for(const [width,height] of sizes){
 await p.setViewportSize({width,height});
 const diff=await p.evaluate(async()=>{await new Promise(requestAnimationFrame);return document.documentElement.scrollWidth-innerWidth});
 if(diff>1)errors.push(theme+width+'+'+diff);
 if(width===390||width===1440)await p.screenshot({path:'review/'+name+theme+width+'.png'});
 }}
 if(route==='app/browse'){await p.locator('.photo-card').first().click({timeout:3000});await snap('modal');await p.keyboard.press('Escape')}
 console.log(name,await p.evaluate(()=>[location.hash,document.querySelector('main:not([hidden]) h1')?.innerText,document.querySelectorAll('#otp,.photo-card,.metrics,.admin-page').length]),errors);
}
}finally{await b.close()}
})();
