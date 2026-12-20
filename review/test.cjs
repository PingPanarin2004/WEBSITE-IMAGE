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
await p.goto(url+'#/');
await p.waitForTimeout(2250);
await snap('home');
await p.goto(url+'#/login');await snap('login');
}finally{await b.close()}
})();
