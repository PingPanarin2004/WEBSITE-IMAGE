const {chromium}=require(process.env.PW),{execFileSync}=require('child_process'),assert=require('assert');
(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
const p=await b.newPage({viewport:{width:1440,height:900}});p.setDefaultTimeout(5000);
p.on('pageerror',e=>console.log(e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
const url='http://localhost/photosort/#/app/';
const user={id:1,firstName:'Test',lastName:'Studio',role:'admin',email:'studio@example.invalid',onboarded:true};
const photos=[2,2,6].map((n,i)=>({id:i+1,buildingFolder:'O02',indexCode:'002-00'+n+'-CR33',fileName:'sample.jpg',category:['Graphic','Onsite','IVIVA'][i],confidence:1,ts:1700000000}));
let saved=0;
await p.route('**/api/**',r=>{
 const req=r.request();
 if(req.headers()['content-type'].startsWith('multipart')){
 saved++;return r.fulfill({json:{id:saved},status:201})}
 const data=req.postDataJSON();
 if(data.action==='classify'){
 const items=JSON.parse(execFileSync('E:/5555/php/php.exe',['-r',`require 'web/api/classifier.php';echo json_encode(array_map(fn($x)=>classifyPhoto($x,DEFAULT_GROUPING),json_decode(stream_get_contents(STDIN),true)));`],{input:JSON.stringify(data.items)}));
 console.log(items.map(i=>[i.code,i.point,i.category,i.score,i.needsCode]));
 return r.fulfill({json:{items}});
 }
 return r.fulfill({json:{user,photos,activity:[],logins:[]}});
});
await p.goto(url+'upload');
await p.setInputFiles('#zip-input','review/batch.zip');await p.waitForTimeout(1600);
console.log('status',await p.locator('.selection-warning').textContent(),await p.locator('.batch-report').textContent());
console.log(await p.locator('.file-tag').allTextContents());
await p.screenshot({path:'review/ai-upload.png',fullPage:true});
assert.equal(await p.locator('.queue-row').count(),5);
await p.setViewportSize({width:390,height:844});await p.screenshot({path:'review/ai-mobile.png',fullPage:true});
console.log('overflow',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
assert(await p.isDisabled('#send-all'));
while(await p.locator('.flagged select').count()){
 await p.locator('.flagged select').first().selectOption('Onsite');await p.waitForTimeout(600)
}
await p.click('#send-all');await p.waitForTimeout(500);assert.equal(saved,5);
await p.click('.teach summary');
await p.click('.teach button:first-child');
await p.setInputFiles('#teach-files','samples/unknown.jpg');
await p.waitForTimeout(400);
console.log('trained',await p.locator('.teach [role=status]').innerText());
await p.fill('#default-code','002-007-CR33');
await p.setInputFiles('#file-input','samples/unknown.jpg');await p.waitForTimeout(500);
assert.equal(await p.inputValue('.queue-row select'),'Graphic');
console.log('learned',await p.locator('.file-tag').innerText());
await p.setInputFiles('#zip-input','review/broken.zip');await p.waitForTimeout(500);console.log(await p.locator('.selection-warning').textContent());
await p.goto(url+'buildings');await p.fill('#floor-target','8');await p.click('.coverage button');await p.click('.coverage summary');
console.log(await p.locator('.coverage').innerText());await p.screenshot({path:'review/ai-floors.png',fullPage:true});assert((await p.locator('.coverage').innerText()).includes('25%'));assert.equal(await p.locator('.floor-list a').count(),8);assert.equal(await p.locator('.model-stage canvas').count(),1);
console.log('overflow',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
}finally{await b.close()}
})();

