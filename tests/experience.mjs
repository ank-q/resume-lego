import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { normalizeExperience } from '../src/experience.js';
assert.equal(normalizeExperience({description:'Прежний текст'}).responsibilities,'Прежний текст');
assert.equal(normalizeExperience({description:'Прежний текст',responsibilities:''}).responsibilities,'');
const browser=await chromium.launch({...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{}),headless:true});
try {
 const page=await browser.newPage({viewport:{width:1440,height:1100}});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto(process.env.TEST_BASE_URL||'http://localhost:5173');
 const ready=()=>page.waitForFunction(()=>document.querySelector('.document-preview')?.getAttribute('aria-busy')==='false');
 await page.evaluate(()=>{localStorage.removeItem('list-resume-v1');localStorage.setItem('list-resumes-v2',JSON.stringify({activeId:'legacy',resumes:[{id:'legacy',title:'Анна — QA',data:{name:'Анна',role:'QA Engineer',email:'anna@example.com',phone:'',city:'Москва',website:'',telegram:'',photo:'',font:'Arial',fontSize:11,spacing:1.45,summary:'',skills:'',languages:[],education:[],projects:[],certificates:[],order:['experience'],experience:[{id:'job',title:'QA Engineer',company:'Финтех',start:'2023',end:'Сейчас',description:'Тестировала денежные переводы.\nПроверяла API и данные в базе.'}]}}]}))});
 await page.reload();await page.getByRole('button',{name:'Опыт работы',exact:true}).click();
 const entry=()=>page.locator('.entry').first();
 const field=name=>entry().getByLabel(name,{exact:true});
 assert.equal(await field('Обязанности').inputValue(),'Тестировала денежные переводы.\nПроверяла API и данные в базе.');
 assert.equal(await field('Проект').inputValue(),'');assert.equal(await field('Используемый стек').inputValue(),'');assert.equal(await field('Достижения').inputValue(),'');
 const project='Финтех-сервис денежных переводов — приложения для Android и iOS и REST API.';
 const stack='Android, iOS, Postman, REST API, Apache Kafka, PostgreSQL, Jira';
 const achievements='Сократила регрессию с 2 дней до 6 часов.\n• Выявила 15 критических дефектов до релиза.';
 await field('Проект').fill(project);await field('Используемый стек').fill(stack);await field('Достижения').fill(achievements);
 await ready();
 assert.ok((await page.locator('[data-kind=project]').allTextContents()).join('').includes('Проект: '+project));
 assert.equal(await page.locator('[data-kind=project] text').first().getAttribute('font-style'),'italic');
 assert.equal(await page.locator('[data-kind=stack] text').first().getAttribute('font-weight'),'700');
 assert.equal(await page.locator('[data-kind=stack] text').last().getAttribute('font-weight'),'400');
 assert.deepEqual(await page.locator('[data-kind=subheading]').allTextContents(),['Достижения:','Обязанности:']);
 assert.ok(!(await page.locator('[data-detail=achievements]').allTextContents()).join('').includes('••'));
 await page.reload();await page.getByRole('button',{name:'Опыт работы',exact:true}).click();assert.equal(await field('Проект').inputValue(),project);assert.equal(await field('Используемый стек').inputValue(),stack);assert.equal(await field('Достижения').inputValue(),achievements);
 await field('Достижения').fill('');await ready();assert.deepEqual(await page.locator('[data-kind=subheading]').allTextContents(),['Обязанности:']);await field('Достижения').fill(achievements);await ready();
 await mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/experience-desktop.png',fullPage:true});
 for(const [type,ext] of [['PDF','pdf'],['Word','docx']]){await page.getByRole('button',{name:'Скачать резюме'}).click();const downloaded=page.waitForEvent('download');await page.getByRole('button',{name:`Документ ${type}`}).click();await (await downloaded).saveAs(`test-results/experience.${ext}`)}
 await page.getByRole('button',{name:'Добавить место работы',exact:true}).click();assert.equal(await page.locator('.entry').count(),2);assert.equal(await page.locator('.entry').last().getByLabel('Проект',{exact:true}).inputValue(),'');assert.equal(await field('Проект').inputValue(),project);
 await page.getByRole('button',{name:'Создать копию',exact:true}).click();await page.getByRole('button',{name:'Опыт работы',exact:true}).click();assert.equal(await field('Проект').inputValue(),project);await field('Проект').fill('Проект только для копии');
 await page.getByRole('button',{name:'Открыть список резюме'}).click();await page.getByRole('button',{name:'Открыть резюме: Анна — QA',exact:true}).click();await page.getByRole('button',{name:'Опыт работы',exact:true}).click();assert.equal(await field('Проект').inputValue(),project);
 await field('Обязанности').fill(Array(70).fill('Проверяла функциональные сценарии, запросы API и целостность данных.').join('\n'));await ready();
 const pages=await page.locator('.document-page').evaluateAll(pages=>pages.map(svg=>Array.from(svg.querySelectorAll('g[data-kind]')).map(group=>group.getAttribute('data-kind'))));assert.ok(pages.length>2);for(const kinds of pages)assert.ok(!['heading','subheading'].includes(kinds.at(-1)));
 await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 // The previous single-resume storage format also retains its entire description.
 await page.evaluate(()=>{localStorage.removeItem('list-resumes-v2');localStorage.setItem('list-resume-v1',JSON.stringify({name:'Иван',experience:[{id:'old',title:'QA',company:'Компания',description:'Исходный текст без изменений'}]}))});await page.reload();await page.getByRole('button',{name:'Опыт работы',exact:true}).click();assert.equal(await field('Обязанности').inputValue(),'Исходный текст без изменений');
 assert.deepEqual(errors,[]);console.log('Passed: structured fields, legacy v1/v2 migration, italic project, bold stack label, separate lists, empty fields, persistence, independent copies, multiple jobs, pagination, mobile, PDF/DOCX.');
} finally { await browser.close(); }
