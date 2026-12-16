import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Award, Check, Copy, FileText, Search, X } from 'lucide-react';
import { achievements } from './achievements.js';

const categories = ['Все примеры', ...new Set(achievements.map(item => item.category))];

export default function AchievementsPage() {
 const [query, setQuery] = useState('');
 const [category, setCategory] = useState(categories[0]);
 const [copied, setCopied] = useState(null);
 const [message, setMessage] = useState('');
 const timer = useRef(null);
 useEffect(() => () => clearTimeout(timer.current), []);
 const visible = achievements.filter(item => (category === categories[0] || item.category === category) && item.text.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru')));
 async function copy(item) {
  try {
   await navigator.clipboard.writeText(item.text);
   setCopied(item.id);
   setMessage('Пример скопирован');
   clearTimeout(timer.current);
   timer.current = setTimeout(() => { setCopied(null); setMessage(''); }, 2500);
  } catch {
   setMessage('Не удалось скопировать. Выделите текст примера и скопируйте вручную.');
  }
 }
 return <div className="achievements-page">
  <header className="examples-header">
   <a href="#" className="brand"><span className="brand-symbol"><FileText size={23}/></span>лист<span className="brand-dot">.</span></a>
   <a href="#" className="examples-link"><ArrowLeft size={16}/>Вернуться к резюме</a>
  </header>
  <main className="examples-main">
   <div className="eyebrow">БИБЛИОТЕКА ПРИМЕРОВ · QA</div>
   <h1>Покажите, чего вы достигли</h1>
   <p className="examples-intro">Примеры достижений для резюме тестировщика. Найдите подходящую формулировку и адаптируйте её под свой опыт.</p>
   <div className="examples-guidance"><Award size={22}/><div><strong>Действие + что изменилось + результат</strong><p>Опишите свой вклад и используйте цифры, которые можете подтвердить. Пункты без результата можно дополнить эффектом для команды или продукта.</p></div></div>
   <div className="examples-search"><Search size={19}/><input aria-label="Поиск по примерам" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Поиск по тексту: API, регресс, менторинг…"/>{query && <button className="icon-btn" aria-label="Очистить поиск" onClick={() => setQuery('')}><X size={17}/></button>}</div>
   <div className="examples-categories" role="group" aria-label="Темы достижений">{categories.map(name => <button key={name} aria-pressed={category === name} onClick={() => setCategory(name)}>{name}</button>)}</div>
   <p className="examples-count" aria-live="polite">Показано {visible.length} из {achievements.length}</p>
   <div className="examples-grid">{visible.map(item => <article className="example-card" key={item.id}>
    <span className="example-category">{item.category}</span>
    <p>{item.text}</p>
    <button className="example-copy" aria-label={'Скопировать пример: ' + item.text} onClick={() => copy(item)}>{copied === item.id ? <Check size={15}/> : <Copy size={15}/>} {copied === item.id ? 'Скопировано' : 'Скопировать'}</button>
   </article>)}</div>
   {!visible.length && <div className="examples-empty"><Search size={26}/><h2>Примеры не найдены</h2><p>Попробуйте другое слово или выберите другую тему.</p><button className="secondary-button" onClick={() => {setQuery(''); setCategory(categories[0]);}}>Сбросить фильтры</button></div>}
   <p className="examples-end">Выберите пример, скопируйте и добавьте свою формулировку в поле «Достижения» в опыте работы.</p>
  </main>
  <div className="examples-feedback" role="status">{message}</div>
 </div>;
}
