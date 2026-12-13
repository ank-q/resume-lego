// Old free-form descriptions remain editable as responsibilities, without guessing
// which sentences were achievements. Keep the original description as a backup.
export function normalizeExperience(entry) {
  return {
    ...entry,
    project: entry.project ?? '',
    stack: entry.stack ?? '',
    achievements: entry.achievements ?? '',
    responsibilities: entry.responsibilities ?? entry.description ?? '',
  };
}

export const experienceFields = [
  { key: 'project', label: 'Проект', rows: 3, placeholder: 'Что за продукт, для кого он и какие задачи решает' },
  { key: 'stack', label: 'Используемый стек', rows: 3, placeholder: 'Например: Postman, REST API, PostgreSQL, Python, pytest, Jira' },
  { key: 'achievements', label: 'Достижения', rows: 5, placeholder: 'Сократил время регрессии на 30%\nАвтоматизировал 60 API-проверок', hint: 'Каждое достижение — с новой строки. Маркеры добавятся автоматически.' },
  { key: 'responsibilities', label: 'Обязанности', rows: 5, placeholder: 'Проводил функциональное и регрессионное тестирование\nПроверял API и данные в базе', hint: 'Каждая обязанность — с новой строки. Маркеры добавятся автоматически.' },
];
