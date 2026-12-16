export function formatScore(val) {
  if (val === null || val === undefined) return '0';
  const num = Number(val);
  if (Number.isNaN(num)) return '0';
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

export function formatTiebreak(val) {
  if (val === null || val === undefined) return '-';
  const num = Number(val);
  if (Number.isNaN(num)) return '-';
  return num.toFixed(2).replace(/\.00$/, '.0');
}

export function formatDateTime(dateStr, lang = 'vi') {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateOnly(dateStr, lang = 'vi') {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function toDatetimeLocalValue(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function localizeRoundName(roundName, t) {
  if (!roundName) return '';
  if (roundName === 'Quarterfinals') return t('roundQuarterfinals');
  if (roundName === 'Semifinals') return t('roundSemifinals');
  if (roundName === 'Final') return t('roundFinal');
  if (roundName === '3rd Place Match') return t('roundThirdPlace');
  const roundOfMatch = roundName.match(/^Round of (\d+)$/i);
  if (roundOfMatch) return t('roundOf', { n: roundOfMatch[1] });
  const roundNumMatch = roundName.match(/^Round (\d+)$/i);
  if (roundNumMatch) return t('roundLabel', { n: roundNumMatch[1] });
  return roundName;
}

export function formatResultShort(result) {
  if (!result) return '—';
  if (result === '0.5-0.5' || result === '1/2-1/2') return '½ - ½';
  return result.replace('-', ' - ');
}
