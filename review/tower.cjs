(async()=>{const b=await require(process.env.PW).chromium.launch({channel:'chrome'});try{
const p=await b.newPage({reducedMotion:'reduce'});p.on('pageerror',console.error);p.setDefaultTimeout(4000);
await p.goto('http://localhost/photosort/#/');await p.waitForSelector('#view-mode');
for(const width of [1920,390,360]){
await p.setViewportSize({width,height:width===1920?1000:width===390?844:800});
await p.screenshot({path:'review/tower'+width+'.png'});
console.log(width,await p.evaluate(()=>[document.querySelector('.tower-photo').naturalWidth,document.body.scrollWidth-innerWidth]));
await p.click('#view-mode');await p.waitForSelector('#city canvas');await p.click('#explode');await p.click('#view-mode')}
await p.evaluate(()=>scrollTo(0,800));await p.waitForSelector('#rotate');await p.evaluate(()=>scrollTo(0,0));await p.waitForSelector('#rotate',{state:'hidden'});console.log('scroll OK');
await p.setViewportSize({width:1440,height:900});await p.goto('http://localhost/photosort/#/login');await p.waitForSelector('#login-city img');console.log('login OK')
}finally{await b.close()}})()
