export interface Subject {
  __ts: number
  __internalword: string
}

export function resolveSubject(): Subject {
  const locale           = 'en-US';
  const dayName          = (new Date()).toLocaleDateString(locale, {weekday: 'long'}).toLowerCase();
  return {
    __ts:           Date.now(),
    __internalword: dayName,
  };
}
