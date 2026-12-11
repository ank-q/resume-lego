import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const browser=await chromium.launch({...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{}),headless:true});
try {
 const page=await browser.newPage({viewport:{width:1440,height:1100}});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto(process.env.TEST_BASE_URL||'http://localhost:5173');
 const ready=()=>page.waitForFunction(()=>document.querySelector('.document-preview')?.getAttribute('aria-busy')==='false');
 await ready();
 const noPhotoLayout=await page.locator('.document-page').first().evaluate(svg=>svg.innerHTML);
 assert.equal(await page.locator('.document-photo').count(),0);
 const fixture=async color=>Buffer.from(await page.evaluate(color=>{const c=document.createElement('canvas');c.width=480;c.height=640;const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#fff';ctx.fillRect(120,100,240,240);ctx.fillStyle='#5481a8';ctx.fillRect(70,390,340,250);return c.toDataURL('image/png').split(',')[1]},color),'base64');
 const upload=buffer=>page.getByLabel('Выбрать фото',{exact:true}).setInputFiles({name:'portrait.png',mimeType:'image/png',buffer});
 await upload(await fixture('#a6c4df'));
 await page.getByRole('button',{name:'Заменить фото',exact:true}).waitFor();await ready();
 assert.equal(await page.locator('.document-photo').count(),1);
 let photo=await page.locator('.document-photo').getAttribute('href');assert.ok(photo.startsWith('data:image/jpeg;base64,'));assert.ok(photo.length<250000);
 await page.reload();await ready();assert.equal(await page.locator('.document-photo').getAttribute('href'),photo);
 // The same photo rectangle and reserved header space are used in both document renderers.
 const model=await page.evaluate(async()=>{
  const {createResumeDocument}=await import('/src/resume-document.js');const library=JSON.parse(localStorage.getItem('list-resumes-v2'));const data=library.resumes.find(r=>r.id===library.activeId).data;const titles={summary:'О себе',experience:'Опыт работы',education:'Образование',skills:'Навыки',languages:'Языки',projects:'Проекты',certificates:'Курсы и сертификаты'};const doc=await createResumeDocument(data,titles);return doc.pages;
 });
 assert.equal(model[0].images.length,1);const image=model[0].images[0];
 const actual=await page.locator('.document-photo').evaluate(el=>({x:+el.getAttribute('x'),y:+el.getAttribute('y'),width:+el.getAttribute('width'),height:+el.getAttribute('height')}));assert.deepEqual(actual,{x:image.x,y:image.y,width:image.width,height:image.height});
 for(const line of model[0].lines){if(['name','role','contact'].includes(line.kind))for(const segment of line.segments)assert.ok(segment.x+segment.width<=image.x-18+.1);else assert.ok(line.top>=image.y+image.height)}
 assert.ok(model.slice(1).every(p=>p.images.length===0));
 await mkdir('test-results',{recursive:true});await writeFile('test-results/photo-layout.json',JSON.stringify({image:{...actual},pages:model.length}));
 await page.screenshot({path:'test-results/photo-desktop.png',fullPage:true});
 for(const [type,extension] of [['PDF','pdf'],['Word','docx']]){await page.getByRole('button',{name:'Скачать резюме'}).click();const downloaded=page.waitForEvent('download');await page.getByRole('button',{name:`Документ ${type}`}).click();await (await downloaded).saveAs(`test-results/photo.${extension}`)}
 // Copies retain the photo but subsequent changes are independent.
 await page.getByRole('button',{name:'Создать копию',exact:true}).click();await ready();assert.equal(await page.locator('.document-photo').getAttribute('href'),photo);
 await page.getByRole('button',{name:'Удалить фото',exact:true}).click();await ready();assert.equal(await page.locator('.document-photo').count(),0);
 await page.getByRole('button',{name:'Открыть список резюме'}).click();await page.getByRole('button',{name:'Открыть резюме: Александр Морозов',exact:true}).click();await ready();assert.equal(await page.locator('.document-photo').getAttribute('href'),photo);
 // Replace, reject unsupported/corrupted input without losing the valid photo.
 await upload(await fixture('#cfb3a5'));await page.getByRole('button',{name:'Заменить фото',exact:true}).waitFor();await ready();assert.notEqual(await page.locator('.document-photo').getAttribute('href'),photo);photo=await page.locator('.document-photo').getAttribute('href');
 await page.getByLabel('Выбрать фото',{exact:true}).setInputFiles({name:'invalid.txt',mimeType:'text/plain',buffer:Buffer.from('test')});await page.getByRole('alert').waitFor();assert.equal(await page.locator('.document-photo').getAttribute('href'),photo);
 await upload(Buffer.from('invalid image'));await page.getByRole('alert').waitFor();assert.equal(await page.locator('.document-photo').getAttribute('href'),photo);
 await page.getByLabel('Выбрать фото',{exact:true}).setInputFiles({name:'too-large.jpg',mimeType:'image/jpeg',buffer:Buffer.alloc(10*1024*1024+1)});assert.ok((await page.getByRole('alert').textContent()).includes('10 МБ'));
 await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:'test-results/photo-mobile.png',fullPage:true});
 await page.getByRole('button',{name:'Удалить фото',exact:true}).click();await ready();assert.equal(await page.locator('.document-photo').count(),0);assert.equal(await page.locator('.document-page').first().evaluate(svg=>svg.innerHTML),noPhotoLayout);
 await page.reload();await ready();assert.equal(await page.locator('.document-photo').count(),0);
 assert.deepEqual(errors,[]);console.log('Passed: optional photo, upload, crop/compression, persistence, shared geometry, PDF/DOCX, copies, replace/delete, invalid files, mobile, unchanged layout without photo.');
} finally { await browser.close(); }
