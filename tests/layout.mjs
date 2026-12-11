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
 const getModel=()=>page.evaluate(async()=>{
  const {createResumeDocument}=await import('/src/resume-document.js');
  const library=JSON.parse(localStorage.getItem('list-resumes-v2'));
  const data=library.resumes.find(r=>r.id===library.activeId).data;
  const titles={summary:'О себе',experience:'Опыт работы',education:'Образование',skills:'Навыки',languages:'Языки',projects:'Проекты',certificates:'Курсы и сертификаты'};
  const doc=await createResumeDocument(data,titles);
  return {family:doc.family,pages:doc.pages.map(page=>({lines:page.lines.map(line=>({kind:line.kind,top:line.top,height:line.height,segments:line.segments.map(segment=>({text:segment.text,x:segment.x,y:segment.baseline,width:segment.width,size:segment.size}))})),rules:page.rules})),pdf:doc.pdf.output('datauristring')};
 });
 async function verify(){
  await ready();const model=await getModel();
  const actual=await page.locator('.document-page').evaluateAll(pages=>pages.map(svg=>({
   viewBox:svg.getAttribute('viewBox'),family:svg.style.fontFamily.replaceAll('"',''),
   lines:Array.from(svg.querySelectorAll('g[data-kind]')).map(group=>({kind:group.getAttribute('data-kind'),segments:Array.from(group.querySelectorAll('text')).map(text=>({text:text.textContent,x:+text.getAttribute('x'),y:+text.getAttribute('y'),width:+text.getAttribute('textLength'),size:+text.getAttribute('font-size')}))}))
  })));
  assert.equal(actual.length,model.pages.length);
  actual.forEach((current,i)=>{
   assert.equal(current.viewBox,'0 0 595.28 841.89');assert.equal(current.family,model.family);
   assert.deepEqual(current.lines,model.pages[i].lines.map(({kind,segments})=>({kind,segments})));
   const last=model.pages[i].lines.at(-1);assert.notEqual(last?.kind,'heading','Section heading must stay with its content');
   for(const line of model.pages[i].lines){assert.ok(line.top>=48&&line.top+line.height<=841.89-48+.01);for(const seg of line.segments)assert.ok(seg.x>=48-.01&&seg.x+seg.width<=595.28-48+.1)}
  });
  return model;
 }
 await mkdir('test-results',{recursive:true});
 let model=await verify();assert.equal(model.family,'Arial');
 await writeFile('test-results/layout-default.pdf',Buffer.from(model.pdf.split(',')[1],'base64'));
 await writeFile('test-results/layout-default.json',JSON.stringify(model,null,2));
 await page.locator('.document-page').first().screenshot({path:'test-results/layout-preview.png'});
 await page.getByRole('button',{name:'Скачать резюме'}).click();const downloaded=page.waitForEvent('download');await page.getByRole('button',{name:'Документ Word'}).click();await (await downloaded).saveAs('test-results/layout-default.docx');
 // The second family and all font-size controls use the same point sizes in every output.
 await page.getByRole('button',{name:'Оформление',exact:true}).click();await page.getByLabel('Шрифт резюме').selectOption('Noto Serif');
 await page.locator('input[type=range]').first().evaluate(input=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'12');input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}))});
 model=await verify();assert.equal(model.family,'Noto Serif');assert.ok(model.pages.some(p=>p.lines.some(line=>line.kind==='body'&&line.segments.some(segment=>segment.size===12))));
 // A long section really spans pages instead of stretching one paper sheet.
 await page.getByRole('button',{name:'О себе',exact:true}).click();await page.locator('textarea').fill(Array(70).fill('Проверяю длинное резюме: одинаковые переносы строк, поля и границы страниц в предпросмотре и PDF.').join('\n'));
 model=await verify();assert.ok(model.pages.length>=3);assert.equal(await page.locator('.document-page').count(),model.pages.length);
 await writeFile('test-results/layout-long.pdf',Buffer.from(model.pdf.split(',')[1],'base64'));
 // Narrow screens and zoom alter only display scale, never document geometry.
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Предпросмотр резюме'}).click();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.getByTitle('Увеличить',{exact:true}).click();assert.equal((await verify()).pages.length,model.pages.length);
 assert.deepEqual(errors,[]);
 console.log('Passed: exact preview/PDF text coordinates, A4 geometry, font families, sizes, line wrapping, real pagination, orphan headings, margins, mobile and zoom.');
}finally{await browser.close()}
