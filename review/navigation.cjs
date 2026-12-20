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
await p.setViewportSize({width:390,height:844});
await p.goto(url+'#/');await p.waitForTimeout(3000);await snap('mobile');
for(const n of [1,2,3,4]){
 await p.evaluate(i=>document.querySelectorAll('.chapters article')[i].scrollIntoView({block:'center'}),n);
 await snap('mobile'+n);
}
await p.evaluate(()=>scrollTo(0,0));await p.click('#lang');
await p.setViewportSize({width:360,height:800});await snap('english');
await p.click('#menu');await p.click('nav .login');
await p.waitForSelector('#panel input');console.log('mobile menu',p.url());
await p.goto(url+'#/');await p.addInitScript(()=>{
const get=HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext=function(k,...args){return k==='webgl2'?null:get.call(this,k,...args)};
});
await p.reload();await p.waitForSelector('#city canvas');await p.click('#rotate');await p.click('#explode');await snap('fallback');
console.log('fallback',await p.evaluate(()=>[!!document.querySelector('#city canvas').getContext('2d'),document.querySelector('#explode').ariaPressed]));
}finally{await b.close()}
})();
