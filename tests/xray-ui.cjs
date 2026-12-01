const assert = require('node:assert/strict');
const {createRequire}=require('node:module');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({server:{host:'127.0.0.1',port:5189,strictPort:true}});await server.listen();
 let browser;
 try {
  browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('accessToken','test-token'));
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
  const annotations=[{id:'ai-0',class_id:1,bbox_xyxy:[100,100,200,200],score:.85,source:'ai',excluded:false}];
  const old={id:'old-film',appointmentId:100,capturedDate:'2026-09-10',doctorId:2,doctorName:'BS khác',model:'v4_lite',doctorNote:'Phim cũ',version:1,canEdit:false,counts:[0,1,0,0,0,0,0,0,0],imageWidth:1000,imageHeight:600,scoreThreshold:.3,annotations};
  let current=null,saves=0,updates=0;
  await page.route('**/xray/**',async route=>{
   const req=route.request(),u=new URL(req.url()); if(!u.pathname.startsWith('/xray/')) return route.continue(); let result;
   if(u.pathname==='/xray/models')result={models:[{name:'v4_lite',label:'Chính xác'}],default_model:'v4_lite'};
   else if(u.pathname==='/xray/analyze')result={model:'v4_lite',analysis_receipt:'test-receipt',image_width:1000,image_height:600,score_thr:.3,detections:[{class_id:1,bbox_xyxy:[100,100,200,200],score:.85}]};
   else if(u.pathname==='/xray/images' && req.method()==='POST'){
    saves++;const body=req.postData();assert(body.includes('2026-11-30'));assert(body.includes('Ghi chú cuối'));
    assert(body.includes('"source":"doctor"'));assert(body.includes('"excluded":true'));
    const raw=body.split('name="annotations"')[1].split('\r\n\r\n')[1].split('\r\n--')[0];
    current={...old,id:'current-film',appointmentId:123,capturedDate:'2026-11-30',doctorId:1,doctorName:'BS phụ trách',canEdit:true,doctorNote:'Ghi chú cuối',annotations:JSON.parse(raw)};result=current;
   }else if(req.method()==='PATCH'){
    updates++;const body=req.postDataJSON();assert.equal(body.version,1);current={...current,...body,version:2};result=current;
   }else if(u.pathname==='/xray/patients/45/images')result=current?[current,old]:[old];
   else {result=u.pathname.endsWith('current-film')?current:old;result={...result,imageUrl:'http://127.0.0.1:5189/test-film.svg'};}
   await route.fulfill({json:{code:1000,result}});
  });
  await page.route('**/test-film.svg',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="600"><rect width="1000" height="600" fill="#263241"/></svg>'}));
  await page.goto('http://127.0.0.1:5189/tests/xray-ui.html');
  await page.locator('input[type=file]').setInputFiles({name:'film.png',mimeType:'image/png',buffer:png});
  await page.getByRole('button',{name:'Phân tích',exact:true}).click();
  await page.getByRole('dialog').waitFor();assert.equal(saves,0);
  await page.getByRole('button',{name:'Loại bỏ',exact:true}).click();
  await page.getByRole('button',{name:'Thêm vùng tổn thương'}).click();
  const rect=await page.locator('.xf-overlay svg').boundingBox();
  await page.mouse.move(rect.x+rect.width*.3,rect.y+rect.height*.3);await page.mouse.down();await page.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.5,{steps:5});await page.mouse.up();
  await page.locator('textarea').fill('Ghi chú cuối');
  await page.getByRole('button',{name:'Lưu',exact:true}).click();
  await page.getByRole('dialog').waitFor({state:'detached'});assert.equal(saves,1);
  await page.getByRole('button',{name:'Xem / So sánh'}).first().click();
  await page.locator('textarea').fill('Nhận xét đã sửa');
  await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();
  await page.getByRole('dialog').waitFor({state:'detached'});assert.equal(updates,1);
  await page.getByRole('button',{name:'Xem / So sánh'}).first().click();
  await page.getByLabel('Phim để so sánh').selectOption('old-film');
  await page.getByRole('button',{name:'So sánh',exact:true}).click();
  await page.locator('.xf-compare').waitFor();assert.equal(await page.locator('.xf-compare section').count(),2);
  await page.screenshot({path:'tests/xray-comparison.png',fullPage:true});
  await page.getByRole('button',{name:'Đóng ✕'}).click();
  await page.getByRole('button',{name:'Xem / So sánh'}).last().click();
  assert.equal(await page.locator('textarea').getAttribute('readonly'),'');
  assert.equal(await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).count(),0);
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('UI passed: analysis without saving, draw/exclude, save, edit, compare, other doctor read-only.');
 }finally{if(browser)await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
