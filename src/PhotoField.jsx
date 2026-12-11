import React, { useEffect, useRef, useState } from 'react';
import { Camera, Upload, Trash2, UserRound } from 'lucide-react';

async function preparePhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Выберите фотографию в формате JPG, PNG или WebP.');
  }
  if (file.size > 10 * 1024 * 1024) throw new Error('Фото должно быть не больше 10 МБ.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try { await image.decode(); } catch { throw new Error('Не удалось прочитать изображение. Выберите другое фото.'); }
    const canvas = document.createElement('canvas');
    canvas.width = 360;
    canvas.height = 480;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Не удалось обработать фото. Попробуйте другой браузер.');
    const scale = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
    const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
    return canvas.toDataURL('image/jpeg', .88);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function PhotoField({ value, onChange }) {
  const input = useRef(null), request = useRef(0);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  useEffect(() => () => { request.current += 1; }, []);
  async function selectPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const id = ++request.current;
    setBusy(true); setError('');
    try {
      const photo = await preparePhoto(file);
      if (id === request.current) onChange(photo);
    } catch (error) {
      if (id === request.current) setError(error.message === 'The source image cannot be decoded.' ? 'Не удалось прочитать изображение. Выберите другое фото.' : error.message);
    } finally {
      if (id === request.current) setBusy(false);
    }
  }
  return <section className="photo-field" aria-label="Фото для резюме">
    <div className="photo-field-label"><span><Camera size={15}/>Фото</span><small>Необязательно</small></div>
    <div className="photo-upload-row">
      <div className={'photo-thumbnail ' + (value ? 'has-photo' : '')}>
        {value ? <img src={value} alt="Фото для резюме"/> : <UserRound size={29} strokeWidth={1.3}/>}
      </div>
      <div className="photo-upload-content">
        <p>{value ? 'Фото добавлено в резюме' : 'Можно добавить портрет'}</p>
        <div className="photo-upload-actions">
          <button type="button" className="photo-upload-button" disabled={busy} onClick={() => input.current?.click()}><Upload size={14}/>{busy ? 'Обрабатываем…' : value ? 'Заменить фото' : 'Загрузить фото'}</button>
          {value && <button type="button" className="icon-btn danger" aria-label="Удалить фото" title="Удалить фото" onClick={() => { request.current += 1; setBusy(false); setError(''); onChange(''); }}><Trash2 size={16}/></button>}
        </div>
        <small>JPG, PNG или WebP · до 10 МБ<br/>Фото обрезается по центру до формата 3:4.</small>
      </div>
    </div>
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Выбрать фото" onChange={selectPhoto} hidden/>
    {error && <p className="photo-error" role="alert">{error}</p>}
  </section>;
}
