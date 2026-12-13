import React from 'react';
import { ChevronDown } from 'lucide-react';

export const resumeStatuses = [
  { value: 'draft', label: 'Черновик' },
  { value: 'ready', label: 'Готово' },
  { value: 'sent', label: 'Отправлено' },
  { value: 'archived', label: 'В архиве' },
];
export const normalizeStatus = value => resumeStatuses.some(status => status.value === value) ? value : 'draft';

export default function ResumeStatus({ value, onChange, label = 'Статус резюме' }) {
  const status = normalizeStatus(value);
  return <span className={`resume-status status-${status}`}>
    <span className="status-dot" aria-hidden="true"/>
    <select aria-label={label} title="Изменить статус резюме" value={status} onChange={event => onChange(event.target.value)}>
      {resumeStatuses.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
    <ChevronDown size={12} aria-hidden="true"/>
  </span>;
}
