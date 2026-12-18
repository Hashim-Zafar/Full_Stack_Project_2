/** Display formatting. Times are always shown in the SALON's time zone. */

export const money = (amount: number, currency = 'PKR') => `${currency} ${Math.round(amount).toLocaleString('en-PK')}`;

export const duration = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? (m ? `${h} hr ${m} min` : `${h} hr`) : `${m} min`;
};

const fmt = (options: Intl.DateTimeFormatOptions, timeZone?: string) => new Intl.DateTimeFormat('en-GB', { ...options, timeZone });

export const timeOf = (iso: string | Date, timeZone?: string) => fmt({ hour: 'numeric', minute: '2-digit', hour12: true }, timeZone).format(new Date(iso));
export const dayLabel = (iso: string | Date, timeZone?: string) => fmt({ weekday: 'short', day: 'numeric', month: 'short' }, timeZone).format(new Date(iso));
export const longDate = (iso: string | Date, timeZone?: string) => fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, timeZone).format(new Date(iso));
export const dateTime = (iso: string | Date, timeZone?: string) => `${dayLabel(iso, timeZone)}, ${timeOf(iso, timeZone)}`;

/** "2027-01-04" → parts without time-zone drift. */
export const calendarDate = (date: string) => {
  const d = new Date(`${date}T12:00:00Z`);
  return {
    weekday: fmt({ weekday: 'short' }, 'UTC').format(d),
    day: d.getUTCDate(),
    month: fmt({ month: 'short' }, 'UTC').format(d),
    long: fmt({ weekday: 'long', day: 'numeric', month: 'long' }, 'UTC').format(d),
  };
};

export const todayIn = (timeZone = 'Asia/Karachi') => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());
export const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export const minuteLabel = (minute: number) => {
  const h = Math.floor(minute / 60) % 24;
  const m = minute % 60;
  const suffix = h >= 12 ? 'pm' : 'am';
  return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''}${suffix}`;
};
export const toTimeInput = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
export const fromTimeInput = (value: string) => {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
};

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');
export const percent = (value: number) => `${Math.round(value * 100)}%`;
