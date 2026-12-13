import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{}),headless:true});
try {
 const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto(process.env.TEST_BASE_URL||'http://localhost:5173');
 const status=()=>page.getByLabel('Статус резюме',{exact:true});
 const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('list-resumes-v2')));
 assert.equal(await status().inputValue(),'draft');
 const initial=(await stored()).resumes[0].data;
 await status().selectOption('ready');assert.equal((await stored()).resumes[0].status,'ready');
 await page.reload();assert.equal(await status().inputValue(),'ready');assert.deepEqual((await stored()).resumes[0].data,initial);
 await page.getByLabel('Имя и фамилия').fill('Анна Смирнова');assert.equal(await status().inputValue(),'ready');
 await status().selectOption('sent');await page.getByRole('button',{name:'Создать копию',exact:true}).click();assert.equal(await status().inputValue(),'draft');
 await page.getByRole('button',{name:'Открыть список резюме'}).click();assert.equal(await page.getByLabel('Статус резюме: Анна Смирнова',{exact:true}).inputValue(),'sent');assert.equal(await page.getByLabel('Статус резюме: Анна Смирнова — копия',{exact:true}).inputValue(),'draft');
 await page.getByLabel('Статус резюме: Анна Смирнова',{exact:true}).selectOption('archived');
 await page.getByRole('button',{name:'Закрыть',exact:true}).click();assert.equal(await status().inputValue(),'draft');
 await page.getByRole('button',{name:'Открыть список резюме'}).click();await page.getByRole('button',{name:'Открыть резюме: Анна Смирнова',exact:true}).click();assert.equal(await status().inputValue(),'archived');assert.equal(await page.getByLabel('Имя и фамилия').inputValue(),'Анна Смирнова');
 await page.reload();assert.equal(await status().inputValue(),'archived');
 // The status belongs to the organizer, never to the rendered resume or exports.
 await page.waitForFunction(()=>document.querySelector('.document-preview')?.getAttribute('aria-busy')==='false');const content=await page.locator('.document-page').evaluateAll(pages=>pages.map(page=>page.outerHTML));await status().selectOption('ready');assert.deepEqual(await page.locator('.document-page').evaluateAll(pages=>pages.map(page=>page.outerHTML)),content);
 await page.screenshot({path:'/tmp/resume-status-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});assert.equal(await status().isVisible(),true);await status().selectOption('sent');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:'/tmp/resume-status-mobile.png',fullPage:true});
 await page.getByRole('button',{name:'Открыть список резюме'}).click();await page.getByLabel('Статус резюме: Анна Смирнова — копия',{exact:true}).selectOption('ready');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.getByRole('button',{name:'Закрыть',exact:true}).click();assert.equal(await status().inputValue(),'sent');
 await page.getByRole('button',{name:'Открыть список резюме'}).click();await page.getByRole('button',{name:'Создать новое резюме',exact:false}).click();assert.equal(await status().inputValue(),'draft');
 // Existing collections with missing or unknown status are upgraded safely.
 await page.evaluate(()=>{const library=JSON.parse(localStorage.getItem('list-resumes-v2'));library.resumes[0].status='unknown';delete library.resumes[1].status;library.activeId=library.resumes[0].id;localStorage.setItem('list-resumes-v2',JSON.stringify(library))});await page.reload();assert.equal(await status().inputValue(),'draft');assert.equal(await page.getByLabel('Имя и фамилия').inputValue(),'Анна Смирнова');assert.ok((await stored()).resumes.every(resume=>['draft','ready','sent','archived'].includes(resume.status)));
 assert.deepEqual(errors,[]);console.log('Passed: status change/reload, independent resumes, library editor, draft on new/copy, mobile, unchanged document, legacy/unknown status migration.');
} finally { await browser.close(); }
