import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{}),headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];page.on('pageerror',error=>errors.push(error.message));
await page.goto(process.env.TEST_BASE_URL||'http://localhost:5173');
// Import an existing single-person resume without overwriting their edits.
await page.evaluate(()=>{localStorage.removeItem('list-resumes-v2');localStorage.setItem('list-resume-v1',JSON.stringify({name:'Анна Смирнова',role:'QA Lead',summary:'Мой личный профиль',experience:[{id:'my-job',title:'QA Lead',company:'Моя компания',start:'2023',end:'Сейчас',description:'Мои достижения'}],order:['summary','experience','skills','education','languages']}))});
await page.reload();assert.equal(await page.getByLabel('Имя и фамилия').inputValue(),'Анна Смирнова');assert.equal(await page.getByLabel('О себе',{exact:true}).inputValue(),'Мой личный профиль');
// Copy includes content, ordering, and style; edit nested records independently.
await page.getByRole('button',{name:'Создать копию',exact:true}).click();
await page.getByLabel('Имя и фамилия').fill('Борис Иванов');await page.getByRole('button',{name:'Опыт работы',exact:true}).click();await page.getByLabel('Компания',{exact:true}).fill('Компания Бориса');
await page.getByRole('button',{name:'Открыть список резюме'}).click();assert.equal(await page.locator('.library-row').count(),2);
await page.getByRole('button',{name:'Переименовать резюме: Анна Смирнова — копия',exact:true}).click();await page.getByLabel('Название в списке').fill('Борис — QA');await page.getByRole('button',{name:'Сохранить название'}).click();
await page.getByRole('button',{name:'Открыть резюме: Анна Смирнова',exact:true}).click();assert.equal(await page.getByLabel('Имя и фамилия').inputValue(),'Анна Смирнова');await page.getByRole('button',{name:'Опыт работы',exact:true}).click();assert.equal(await page.getByLabel('Компания',{exact:true}).inputValue(),'Моя компания');
// Switching immediately after input preserves the most recent keystrokes.
await page.getByLabel('Компания',{exact:true}).fill('Обновлённая компания Анны');await page.getByRole('button',{name:'Открыть список резюме'}).click();await page.getByRole('button',{name:'Открыть резюме: Борис — QA',exact:true}).click();assert.equal(await page.getByLabel('Имя и фамилия').inputValue(),'Борис Иванов');await page.getByRole('button',{name:'Опыт работы',exact:true}).click();assert.equal(await page.getByLabel('Компания',{exact:true}).inputValue(),'Компания Бориса');
// Create a blank resume without replacing either existing person.
await page.getByRole('button',{name:'Новое резюме',exact:true}).click();await page.getByRole('button',{name:'Создать пустое',exact:true}).click();assert.equal(await page.getByLabel('Имя и фамилия').inputValue(),'');await page.getByLabel('Имя и фамилия').fill('Вера Петрова');await page.reload();assert.equal(await page.getByLabel('Имя и фамилия').inputValue(),'Вера Петрова');
await page.getByRole('button',{name:'Открыть список резюме'}).click();assert.equal(await page.locator('.library-row').count(),3);
// Cancel deletion; confirm deletion of the active resume and keep the others.
await page.getByRole('button',{name:'Удалить резюме: Вера Петрова',exact:true}).click();await page.getByRole('button',{name:'Отмена',exact:true}).click();assert.equal(await page.locator('.library-row').count(),3);
await page.getByRole('button',{name:'Удалить резюме: Вера Петрова',exact:true}).click();await page.getByRole('button',{name:'Удалить резюме',exact:true}).click();assert.equal(await page.locator('.library-row').count(),2);await page.getByRole('button',{name:'Открыть резюме: Анна Смирнова',exact:true}).click();await page.getByRole('button',{name:'Опыт работы',exact:true}).click();assert.equal(await page.getByLabel('Компания',{exact:true}).inputValue(),'Обновлённая компания Анны');
await page.getByRole('button',{name:'Открыть список резюме'}).click();await page.screenshot({path:'/tmp/resume-library-desktop.png'});
await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:'/tmp/resume-library-mobile.png'});
await page.getByRole('button',{name:'Копировать резюме: Борис — QA',exact:true}).click();assert.equal(await page.getByLabel('Имя и фамилия').inputValue(),'Борис Иванов');await page.getByRole('button',{name:'Открыть список резюме'}).click();assert.equal(await page.locator('.library-row').count(),3);
await page.reload();await page.getByRole('button',{name:'Открыть список резюме'}).click();assert.equal(await page.locator('.library-row').count(),3);
assert.deepEqual(errors,[]);await browser.close();console.log('Passed: legacy migration, independent copies, rename, rapid switching, blank resume, reload, delete/cancel, mobile copy and persistence.');
