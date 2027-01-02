import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const base=process.env.TEST_PRODUCTION_URL || 'http://127.0.0.1:4303/FlolesJournal/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const page=await context.newPage();
const userId='10000000-0000-4000-8000-000000000001';
const uuid=(prefix,n)=>prefix+'0000000-0000-4000-8000-'+String(n).padStart(12,'0');
const entries=Array.from({length:40},(_,i)=>({id:uuid('2',i+1),title:'Erinnerung '+(i+1),entry_date:new Date(Date.UTC(2026,2,31-i)).toISOString().slice(0,10),body:'Ein kleiner besonderer Moment.',updated_at:new Date().toISOString(),modified_by:userId}));
const recipes=Array.from({length:6},(_,i)=>({id:uuid('4',i+1),title:['Apfelkuchen','Apfelsalat','Avocadopasta','Bananenbrot','Bohnensuppe','Bulgursalat'][i],ingredients:[{name:'Zitrone',amountWithUnit:'1'}],steps:['Kochen'],portions:2,kcal:200,icon:i,tags:['Schnell'],created_at:new Date().toISOString()}));
const user={id:userId,aud:'authenticated',role:'authenticated',email:'mobile@example.invalid',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()};
const token=[{alg:'HS256',typ:'JWT'},{sub:userId,aud:'authenticated',role:'authenticated',exp:Math.floor(Date.now()/1000)+3600}].map(x=>Buffer.from(JSON.stringify(x)).toString('base64url')).join('.')+'.test';
await context.addInitScript(({user,token})=>{
 localStorage.setItem('floles-auth-v1',JSON.stringify({access_token:token,refresh_token:'test',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user}));
 localStorage.setItem(`die-floles-push-intro-v1:${user.id}`,'seen');
},{user,token});
const previewIds=new Set(),downloads=new Set();let selectedCover=null,fullDownloads=0,newPhoto=null;
const uploads=[],deletedPhotos=[];
const icon=await readFile(new URL('../public/dog-icon.png',import.meta.url));
let releaseEntries;const entriesGate=new Promise(resolve=>{releaseEntries=resolve;});
const photoList = Promise.withResolvers();
const fullImage = Promise.withResolvers();
let releaseImage;const firstImageGate=new Promise(resolve=>{releaseImage=resolve;});
await page.route('https://htziqaxhhlcihknmjxzo.supabase.co/**',async route=>{
 const req=route.request(),url=new URL(req.url()),path=url.pathname;let body;
 if(path==='/auth/v1/user')body=user;
 else if(path==='/rest/v1/floles_members')body=[{user_id:userId,display_name:'Test',slot:1}];
 else if(path==='/rest/v1/floles_occasions')body=[];
 else if(path==='/rest/v1/floles_entries'){
   await entriesGate;
   if(req.method()==='PATCH'){body=entries.find(x=>url.searchParams.get('id')==='eq.'+x.id);Object.assign(body,req.postDataJSON());}
   else body=url.searchParams.has('id')?[]:entries;
 }
 else if(path==='/rest/v1/floles_recipes')body=url.searchParams.has('id')?[]:recipes;
 else if(path==='/rest/v1/floles_push_subscriptions')body=[];
 else if(path==='/rest/v1/floles_entry_images'){
   if(req.method()==='POST'){
     const input=req.postDataJSON();newPhoto={...input,id:input.object_path.split('/')[1].replace('.webp','')};body=newPhoto;
     return route.fulfill({status:201,contentType:'application/json',body:JSON.stringify(body)});
   }
   if(req.method()==='DELETE'){
     deletedPhotos.push(url.searchParams.get('id'));
     return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({id:url.searchParams.get('id').slice(3)})});
   }
   const entryId=url.searchParams.get('entry_id').replace('eq.','');
   if(url.searchParams.get('limit')==='1'){
     previewIds.add(entryId);const n=entries.findIndex(e=>e.id===entryId)+1;
     body=[{id:uuid('3',n),entry_id:entryId,object_path:entryId+'/'+uuid('3',n)+'.webp',position:0,width:800,height:600,bytes:1000,thumbnail_ready:true}];
   }else{
     await photoList.promise;
     // Only explicitly opening an editor/gallery can request its full photo list.
     body=url.searchParams.has('id')?[]:[0,1,2].map((n)=>({id:uuid('3',n+1),entry_id:entryId,object_path:entryId+'/'+uuid('3',n+1)+'.webp',position:n,width:800,height:600,bytes:1000}));
   }
 }
 else if(path==='/rest/v1/rpc/floles_set_cover'){selectedCover=req.postDataJSON();body=null;}
 else if(path==='/rest/v1/floles_storage_cleanup'||(path.startsWith('/storage/v1/object/')&&req.method()==='DELETE'))body=[];
 else if(path.startsWith('/storage/v1/object/')&&!path.includes('/sign/')&&req.method()==='POST'){
   uploads.push({path,bytes:req.postDataBuffer().length,webp:req.postDataBuffer().includes('WEBPVP8')});body={Key:path.split('/object/')[1]};
 }
 else if(path.startsWith('/storage/v1/object/sign/')&&req.method()==='POST')body={signedURL:'/object/sign/'+path.split('/object/sign/')[1]+'?token=test'};
 else if(path.startsWith('/storage/v1/object/sign/')&&req.method()==='GET'){
   if(path.includes('/floles-images/')){fullDownloads++;await fullImage.promise;}else downloads.add(path);
   if(path.includes(entries[0].id))await firstImageGate;
   return route.fulfill({status:200,contentType:'image/png',body:icon});
 }else throw Error('Unexpected mocked path: '+path);
 await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto(base);
 await page.locator('.journal-skeleton .entry-card .image-skeleton.is-loading').first().waitFor();
 await page.screenshot({path:'artifacts/journal-loading-iphone.png'});
 const placeholder=await page.locator('.journal-skeleton .entry-card').first().boundingBox();
 assert.equal(await page.getByText('Ein kleiner Moment …').count(),0);
 await page.goto(base+'#/journal/'+entries[0].id);
 await page.locator('.entry-skeleton .gallery-skeleton .is-loading').waitFor();
 await page.locator('.entry-skeleton .skeleton-copy .is-loading').first().waitFor();
 assert.equal((await page.locator('main').innerText()).trim(),'');
 const initialPhoto=await page.locator('.gallery-skeleton').boundingBox();
 await page.screenshot({path:'artifacts/entry-loading-iphone.png'});
 await page.goto(base+'#/journal');
 await page.locator('.journal-skeleton').waitFor();
 releaseEntries();
 await page.getByRole('heading',{name:'Das Journal',exact:true}).waitFor();
 await page.locator('.entry-thumbnail').first().locator('.image-skeleton').waitFor();
 await page.locator('.entry-thumbnail img').first().waitFor();
 await page.locator('.entry-thumbnail').first().locator('.skeleton-image[data-state=loading] .image-skeleton').waitFor();
 const loadingBox=await page.locator('.entry-thumbnail').first().boundingBox();
 releaseImage();
 await page.waitForFunction(()=>{const img=document.querySelector('.entry-thumbnail img');return img?.complete&&img.naturalWidth>0&&img.closest('.skeleton-image')?.dataset.state==='ready';});
 assert.equal(await page.locator('.entry-card').count(),40);
 assert.ok(previewIds.size>0&&previewIds.size<12,'Only nearby cards request metadata');
 assert.ok(downloads.size>0&&downloads.size<12,'Only nearby thumbnails download');assert.equal(fullDownloads,0);
 assert.equal(await page.locator('.site-footer').count(),0);
 const nav=await page.locator('.app-bar').boundingBox();assert.ok(nav.y>790&&nav.y+nav.height<=845&&nav.height<=54);
 const header=await page.locator('.app-header').boundingBox();assert.ok(header.height<=52);
 const first=await page.locator('.entry-card').first().boundingBox();assert.ok(first.y<105&&first.height<=100);
 assert.equal(placeholder.height,first.height);
 assert.equal(await page.locator('.entry-card .read-more').count(),0);
 assert.equal(await page.locator('.app-header small').count(),0);
 assert.ok((await page.locator('.app-header').evaluate(e=>getComputedStyle(e).backdropFilter)).includes('blur'));
 assert.equal((await page.locator('.entry-thumbnail').first().boundingBox()).height,loadingBox.height);
 assert.ok((await page.locator('.month-group h2').first().boundingBox()).height<=15);
 const bubble=await page.locator('.app-bar-focus').boundingBox();assert.ok(bubble.width<=80&&bubble.height===44&&nav.height<=51);
 assert.equal(await page.locator('.app-bar-focus').evaluate(e=>getComputedStyle(e).borderRadius),'999px');
 await page.screenshot({path:'artifacts/die-floles-journal-iphone.png',fullPage:false});
 await page.locator('.section-pane').nth(0).evaluate(e=>{e.scrollTop=60;});
 const under=await page.locator('.entry-card').first().boundingBox();assert.ok(under.y<header.y+header.height&&under.y+under.height>header.y);
 await page.screenshot({path:'artifacts/glass-header-iphone.png',fullPage:false});
 await page.locator('.section-pane').nth(0).evaluate(e=>{e.scrollTop=0;});
 const before=previewIds.size;
 await page.locator('.entry-card').nth(30).scrollIntoViewIfNeeded();
 await page.locator('.entry-card').nth(30).locator('img').waitFor();
 assert.ok(previewIds.size>before&&previewIds.size<40,'Scrolling loads more, not all');assert.equal(fullDownloads,0);
 await page.getByRole('link',{name:'Einstellungen',exact:true}).click();
 await page.getByRole('heading',{name:'Einstellungen',exact:true}).waitFor();
 await page.getByText(user.email,{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.scrollY),0,'Switching tabs starts at the top');
 await page.screenshot({path:'artifacts/die-floles-settings-iphone.png',fullPage:false});
 await page.getByRole('link',{name:'Journal',exact:true}).click();
 await page.locator('.entry-card').first().click();
 const touch=await context.newCDPSession(page);
 await page.getByRole('heading',{name:entries[0].title,exact:true}).waitFor();
 const shimmer=page.locator('.gallery-skeleton .is-loading');
 await shimmer.waitFor();
 assert.deepEqual(await page.locator('.gallery-skeleton').boundingBox(),initialPhoto);
 assert.equal(await shimmer.evaluate(el=>getComputedStyle(el,'::after').animationName),'image-shimmer');
 await page.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await shimmer.evaluate(el=>getComputedStyle(el,'::after').animationName),'none');
 await page.emulateMedia({reducedMotion:'no-preference'});
 const titleTop=(await page.locator('.entry-detail h1').boundingBox()).y;
 photoList.resolve();
 await page.locator('.photo-button [data-offset="0"] .is-loading').waitFor();
 assert.deepEqual(await page.locator('.photo-button').boundingBox(),initialPhoto);
 fullImage.resolve();
 await page.locator('.photo-button [data-offset="0"] .skeleton-image[data-state=ready]').waitFor();
 assert.equal((await page.locator('.entry-detail h1').boundingBox()).y,titleTop);
 assert.equal(await page.locator('.gallery [aria-hidden=false] img').count(),1);
 assert.equal(await page.getByRole('button',{name:/Nächstes Bild|Vorheriges Bild/}).count(),0);
 const count=page.locator('.detail-top .photo-count');
 assert.equal(await count.textContent(),'Bild 1 von 3');
 assert.ok(Math.abs((await count.boundingBox()).y-(await page.locator('.detail-top a').boundingBox()).y)<3);
 await page.screenshot({path:'artifacts/gallery-iphone.png'});
 async function photo(number){
   await page.getByRole('button',{name:'Bild '+number+' vergrößern'}).waitFor();
   assert.equal(await count.textContent(),'Bild '+number+' von 3');
   await page.waitForFunction(()=>!document.querySelector('.photo-button .photo-track').getAnimations().length);
 }
 await drag([80,200],[290,203],{midpoint:async()=>{
   const previous=await page.locator('.photo-button [data-offset="-1"]').boundingBox();
   assert.ok(previous.x<0 && previous.x+previous.width>180,'Last picture follows the drag');
   await page.screenshot({path:'artifacts/gallery-drag.png'});
 }});
 await photo(3);
 await drag([290,200],[80,203]);await photo(1);
 await drag([290,200],[80,203],{cancel:true});await photo(1);
 await drag([290,200],[270,203]);await photo(1);
 await drag([290,200],[80,203]);await photo(2);
 assert.equal(await page.locator('dialog').count(),0);
 await page.getByRole('button',{name:'Bild 2 vergrößern'}).tap();
 await page.locator('.lightbox-photo').waitFor();
 const box=await page.locator('.lightbox-photo').boundingBox();
 await drag([box.x+25,box.y+55],[box.x+box.width-25,box.y+55]);
 await page.getByRole('heading',{name:'Bild 1 von 3'}).waitFor();
 await drag([box.x+25,box.y+55],[box.x+box.width-25,box.y+55]);
 await page.getByRole('heading',{name:'Bild 3 von 3'}).waitFor();
 await drag([box.x+box.width-25,box.y+55],[box.x+25,box.y+55]);
 await page.getByRole('heading',{name:'Bild 1 von 3'}).waitFor();
 const closeButton=page.getByRole('button',{name:'Schließen',exact:true});
 await closeButton.focus();
 assert.equal(await closeButton.evaluate(el=>getComputedStyle(el).outlineStyle),'none');
 await page.getByRole('button',{name:'Schließen',exact:true}).click();
 await page.getByRole('button',{name:'Bild 1 vergrößern'}).waitFor();
 await page.getByRole('button',{name:'Eintragsaktionen'}).click();
 await page.getByRole('button',{name:'Bearbeiten',exact:true}).click();
 await page.locator('.photo-tile').nth(2).waitFor();
 assert.equal(await page.getByRole('radio').count(),0);
 assert.ok((await page.locator('.photo-tile').first().innerText()).includes('Vorschau'));
 await page.getByRole('button',{name:'Erinnerung speichern',exact:true}).click();
 await page.waitForFunction(()=>!document.querySelector('dialog'));
 assert.equal(selectedCover.photo_id,null,'Saving clears an earlier cover choice');
 await page.getByRole('button',{name:'Eintragsaktionen'}).click();
 await page.getByRole('button',{name:'Bearbeiten',exact:true}).click();
 // Imitate Safari: its canvas returns PNG when asked for WebP.
 await page.evaluate(()=>{const toBlob=HTMLCanvasElement.prototype.toBlob;HTMLCanvasElement.prototype.toBlob=function(done,type,quality){toBlob.call(this,done,type==='image/webp'?'image/png':type,quality);};});
 await page.getByLabel('Bilder hinzufügen',{exact:true}).setInputFiles('public/icon-512.png');
 await page.locator('.photo-tile').nth(3).locator('img').waitFor();
 await page.getByRole('button',{name:'Bild 1 entfernen',exact:true}).click();
 await page.getByRole('button',{name:'Bild 1 behalten',exact:true}).waitFor();
 assert.ok((await page.locator('.photo-tile').nth(1).innerText()).includes('Vorschau'));
 await page.locator('.form-actions').scrollIntoViewIfNeeded();
 await page.screenshot({path:'artifacts/photo-tiles-iphone.png'});
 assert.ok(await page.locator('dialog').evaluate(e=>e.scrollWidth<=e.clientWidth));
 await page.getByRole('button',{name:'Erinnerung speichern',exact:true}).click();
 await page.waitForFunction(()=>!document.querySelector('dialog'));
 assert.equal(newPhoto.thumbnail_ready,true);
 assert.deepEqual(deletedPhotos,['eq.'+uuid('3',1)]);
 assert.equal(uploads.length,2);
 assert.ok(uploads.every(u=>u.webp),'Uploads are real WebP files even without native WebP encoding');
 assert.ok(uploads[1].path.includes('/floles-thumbnails/'));
 assert.ok(uploads[1].bytes<34000,'Thumbnail including upload form overhead remains small');

 async function drag(from,to,{cancel=false,midpoint}={}){
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:from[0],y:from[1],id:1}]});
   for(let i=1;i<=10;i++) await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from[0]+(to[0]-from[0])*i/10,y:from[1]+(to[1]-from[1])*i/10,id:1}]});
   if(midpoint)await midpoint();
   await touch.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});
 }
 async function active(name){
   const path={Journal:'journal',Rezepte:'rezepte',Einstellungen:'einstellungen'}[name];
   await page.waitForFunction(({name,path})=>location.hash==='#/'+path&&document.querySelector('.section-pager')&&document.querySelector('.app-bar [aria-current=page]')?.textContent===name,{name,path},{timeout:10000});
 }
 await page.getByRole('link',{name:'Journal',exact:true}).click();await active('Journal');
 await drag([290,180],[80,183],{midpoint:async()=>{
   const panes=await page.locator('.section-pane').evaluateAll(nodes=>nodes.map(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right};}));
   assert.ok(panes[1].left-panes[0].right>=11&&panes[1].left-panes[0].right<=13,'Page spacing remains present while swiping');
 }});await active('Rezepte');
 assert.equal(new URL(page.url()).hash,'#/rezepte','A swipe over a tile must not open it');
 await page.waitForFunction(()=>Math.abs(new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.section-track')).transform).m41+document.querySelector('.section-pager').clientWidth+parseFloat(getComputedStyle(document.querySelector('.section-track')).gap))<1);
 const r0=await page.locator('.recipe-card').nth(0).boundingBox(),r1=await page.locator('.recipe-card').nth(1).boundingBox();
 assert.equal(r0.x,r1.x);assert.equal(r0.width,r1.width);
 assert.ok(r1.y>=r0.y+r0.height&&r0.height>=64&&r0.height<=70,'Recipes are compact full-width rows');
 assert.ok(r0.width>=350,'Recipe row uses the available width');
 const art=await page.locator('.recipe-card .food-art').first().boundingBox();
 assert.ok(art.width<=52&&art.height<=52,'Icon stays small beside the recipe text');
 await page.screenshot({path:'artifacts/compact-recipes-iphone.png',fullPage:false});
 assert.deepEqual(await page.locator('.recipe-group > h2').allTextContents(), ['A', 'B']);
 const search=page.getByRole('searchbox',{name:'Rezepte durchsuchen'});
 assert.ok(await search.isVisible());
 assert.ok((await search.boundingBox()).y < r0.y);
 await search.fill('Bohnen');
 assert.equal(await page.locator('.recipe-card').count(),1);
 assert.deepEqual(await page.locator('.recipe-group > h2').allTextContents(), ['B']);
 await search.fill('kein-treffer');
 assert.equal(await page.locator('.recipe-group').count(),0);
 await search.fill('');
 await page.getByRole('button',{name:'Rezeptaktionen',exact:true}).click();
 assert.equal(await page.getByRole('dialog').getByRole('searchbox').count(),0);
 await page.getByRole('button',{name:'Neues Rezept',exact:true}).click();
 assert.equal(await page.locator('.icon-picker button').count(),24);
 assert.equal(await page.locator('.icon-picker').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),4);
 await page.getByRole('button',{name:'Food-Icon 24: 🍪',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Food-Icon 24: 🍪',exact:true}).getAttribute('aria-pressed'),'true');
 await page.screenshot({path:'artifacts/recipe-icons-iphone.png'});
 await page.getByRole('button',{name:'Schließen',exact:true}).click();
 await drag([280,180],[263,181]);await active('Rezepte');
 await drag([190,300],[193,130]);await active('Rezepte');
 await drag([280,200],[100,202],{cancel:true});await active('Rezepte');
 const bar=await page.locator('.app-bar-tabs').boundingBox();
 const center=bar.y+bar.height/2;
 await drag([bar.x+bar.width/2,center],[bar.x+bar.width/6,center]);await active('Journal');
 await drag([bar.x+bar.width/6,center],[bar.x+bar.width*5/6,center],{midpoint:async()=>{
   assert.equal(await page.locator('.app-bar-tabs').getAttribute('data-focus'),'2');
   assert.equal(await page.locator('.app-bar [aria-current=page]').innerText(),'Journal');
 }});await active('Einstellungen');
 await page.getByRole('link',{name:'Einstellungen',exact:true}).press('Home');await active('Journal');
 assert.equal(await page.locator('.app-bar [aria-current=page]').evaluate(e=>getComputedStyle(e).outlineStyle),'none');
 // The app UI does not zoom, including WebKit's gesture events and touch pinches.
 assert.ok(await page.locator('meta[name=viewport]').getAttribute('content').then(value=>value.includes('user-scalable=no')));
 assert.equal(await page.evaluate(()=>{const e=new Event('gesturestart',{bubbles:true,cancelable:true});document.querySelector('.section-pane').dispatchEvent(e);return e.defaultPrevented;}),true);
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:140,y:300,id:1},{x:240,y:300,id:2}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:70,y:300,id:1},{x:310,y:300,id:2}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.equal(await page.evaluate(()=>visualViewport.scale),1);await active('Journal');
 for(let tap=0;tap<2;tap++){
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:250,y:25,id:1}]});
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }
 assert.equal(await page.evaluate(()=>visualViewport.scale),1);
 assert.equal(await page.evaluate(()=>{const e=new WheelEvent('wheel',{bubbles:true,cancelable:true,ctrlKey:true,deltaY:-100});document.querySelector('.section-pane').dispatchEvent(e);return e.defaultPrevented;}),true);
 await page.locator('.section-pane').nth(1).evaluate(e=>{e.scrollTop=0;});
 await page.locator('.section-pane').nth(0).evaluate(e=>{e.scrollTop=1000;});
 await drag([280,180],[80,183]);await active('Rezepte');
 assert.ok(await page.locator('.section-pane').nth(0).evaluate(e=>e.scrollTop>900),'Journal keeps its scroll position');
 assert.equal(await page.locator('.section-pane').nth(1).evaluate(e=>e.scrollTop),0,'Adjacent section has its own scroll position');
 await page.getByRole('link',{name:'Journal',exact:true}).click();await active('Journal');

 await page.getByRole('button',{name:'Journalaktionen',exact:true}).click();
 await page.getByRole('textbox',{name:'Journal durchsuchen'}).fill('Erinnerung 40');
 await page.getByRole('button',{name:'Ergebnisse anzeigen',exact:true}).click();
 assert.equal(await page.locator('.entry-card').count(),1);
 await page.getByRole('button',{name:'Journalaktionen',exact:true}).click();
 await page.getByRole('button',{name:'Zurücksetzen',exact:true}).click();
 await page.getByRole('button',{name:'Ergebnisse anzeigen',exact:true}).click();
 assert.equal(await page.locator('.entry-card').count(),40);
 await page.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await page.locator('.section-track').evaluate(e=>getComputedStyle(e).transitionDuration),'0s');
 await drag([280,180],[80,184]);await active('Rezepte');
 await page.emulateMedia({reducedMotion:'no-preference'});

 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.deepEqual(errors,[]);
 console.log('Mobile: swipe gutters, glass underlap, compact round indicator, no brown focus outline, zoom guard, delayed-image skeleton and existing gestures/CRUD/lazy previews passed.');
}finally{await browser.close();}
