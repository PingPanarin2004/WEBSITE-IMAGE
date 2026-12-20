(async()=>{const b=await require(process.env.PW).chromium.launch({channel:'chrome'});const p=await b.newPage({reducedMotion:'reduce'});await p.goto('http://localhost/photosort/#/');await p.waitForSelector('.pill img');await p.evaluate(()=>document.fonts.ready);
for(const [width,height] of [[1920,1080],[1366,768],[1024,768],[768,1024],[390,844],[360,800]]){
await p.setViewportSize({width,height});await p.waitForTimeout(160);
console.log(width,await p.evaluate(()=>{const h=document.querySelector('#home h1'),im=document.querySelector('.pill img');return [h.offsetHeight/parseFloat(getComputedStyle(h).lineHeight),im.naturalWidth,im.naturalHeight,document.body.scrollWidth-innerWidth,document.querySelector('.checks').getBoundingClientRect().bottom]}));
if(width===390||width===1920)await p.screenshot({path:'review/one'+width+'.png'})}
await b.close()})()
