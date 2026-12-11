import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { contactHref, contactRows } from '../src/contacts.js';
for(const value of ['@maria_qa','maria_qa','t.me/maria_qa','https://t.me/maria_qa']) assert.equal(contactHref('telegram',value),'https://t.me/maria_qa');
assert.equal(contactHref('email',' maria@example.com '),'mailto:maria@example.com');
assert.equal(contactHref('phone','+7 (999) 123-45-67'),'tel:+79991234567');
assert.equal(contactHref('website','example.com/portfolio'),'https://example.com/portfolio');
assert.equal(contactHref('website','https://example.com/portfolio'),'https://example.com/portfolio');
for(const value of ['javascript:alert(1)','data:text/html,test','file:///tmp/test'])assert.equal(contactHref('website',value),null);
assert.equal(contactHref('telegram','https://example.com/maria_qa'),null);
assert.deepEqual(contactRows({email:' ',phone:'',telegram:'',website:'',city:''}),[]);
const browser=await chromium.launch({...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{}),headless:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.TEST_BASE_URL||'http://localhost:5173');
 const rendered=()=>page.waitForFunction(()=>document.querySelector('.document-preview')?.getAttribute('aria-busy')==='false');
 await page.getByLabel('Электронная почта',{exact:true}).fill('maria@example.com');
 await page.getByLabel('Телефон',{exact:true}).fill('+7 (999) 123-45-67');
 await page.getByLabel('Сайт или портфолио',{exact:true}).fill('example.com/portfolio');
 for(const value of ['@maria_qa','t.me/maria_qa','https://t.me/maria_qa']){
  await page.getByLabel('Telegram',{exact:true}).fill(value);
  await rendered();assert.equal(await page.locator('.resume-contact a').filter({hasText:'Telegram:'}).getAttribute('href'),'https://t.me/maria_qa');
 }
 await page.getByLabel('Telegram',{exact:true}).fill('@maria_qa');
 await rendered();assert.deepEqual(await page.locator('.resume-contact a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),['mailto:maria@example.com','tel:+79991234567','https://example.com/portfolio','https://t.me/maria_qa']);
 assert.equal(await page.locator('.resume-contact a[href="https://t.me/maria_qa"]').getAttribute('target'),'_blank');
 await page.reload();await rendered();assert.equal(await page.locator('.resume-contact a').count(),4);
 await mkdir('test-results',{recursive:true});
 for(const [type,extension] of [['PDF','pdf'],['Word','docx']]){
  await page.getByRole('button',{name:'Скачать резюме'}).click();const downloaded=page.waitForEvent('download');await page.getByRole('button',{name:`Документ ${type}`}).click();await (await downloaded).saveAs(`test-results/contact-links.${extension}`);
 }
 await page.getByLabel('Telegram',{exact:true}).fill('');await rendered();assert.equal(await page.locator('.resume-contact a').count(),3);
 await page.getByLabel('Сайт или портфолио',{exact:true}).fill('javascript:alert(1)');await rendered();assert.equal(await page.locator('.resume-contact a').count(),2);
 assert.deepEqual(errors,[]);
 console.log('Passed: contact URL normalization, preview hyperlinks, Telegram formats, persistence, PDF/DOCX downloads, empty values, unsafe schemes.');
}finally{await browser.close()}
