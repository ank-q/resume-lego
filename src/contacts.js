export function contactHref(kind, value) {
  const text = value?.trim();
  if (!text) return null;
  if (kind === 'email') {
    const email = text.replace(/^mailto:/i, '');
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? `mailto:${email}` : null;
  }
  if (kind === 'phone') {
    const phone = text.replace(/^tel:/i, '').replace(/[^\d+]/g, '');
    return /^\+?\d+$/.test(phone) ? `tel:${phone}` : null;
  }
  if (kind === 'telegram' && /^@?[a-zA-Z0-9_]+$/.test(text)) {
    return `https://t.me/${text.replace(/^@/, '')}`;
  }
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
    if (!['https:', 'http:'].includes(url.protocol)) return null;
    if (kind === 'telegram' && (!['t.me', 'telegram.me', 'www.t.me', 'www.telegram.me'].includes(url.hostname.toLowerCase()) || url.pathname === '/')) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function contactRows(data) {
  const contact = (kind, value, prefix = '') => {
    const text = value?.trim();
    return text ? { text: `${prefix}${text}`, href: contactHref(kind, text) } : null;
  };
  return [
    [contact('email', data.email), contact('phone', data.phone)],
    [data.city?.trim() ? { text: data.city.trim(), href: null } : null, contact('website', data.website)],
    [contact('telegram', data.telegram, 'Telegram: ')],
  ].map(row => row.filter(Boolean)).filter(row => row.length);
}
