(async()=>{const b=await require(process.env.PW).chromium.launch({channel:'chrome'});try{const p=await b.newPage({reducedMotion:'reduce'});p.on('pageerror',console.error);await p.goto('http://localhost/photosort/#/');await p.waitForSelector('#line-open');await p.evaluate(()=>document.fonts.ready);
for(const width of [1440,1152,1024,390,360]){
await p.setViewportSize({width,height:width>900?900:800});
console.log(width,await p.evaluate(()=>[document.body.scrollWidth-innerWidth,document.querySelector('.actions').offsetHeight]));
await p.click('#line-open',{timeout:3000});console.log(await p.locator('#line-dialog img').evaluate(i=>[i.naturalWidth,i.clientWidth]));
if(width===390)await p.screenshot({path:'review/qr.png'});
if(width===360)await p.keyboard.press('Escape');else await p.click('#line-dialog button');
if(await p.isVisible('#line-dialog'))throw Error('close');
}}finally{await b.close()}})()
