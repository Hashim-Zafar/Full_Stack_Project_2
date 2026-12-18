/**
 * Plain functions that turn a booking snapshot into an email.
 * Every value is HTML-escaped; no user text is ever inserted raw.
 */
export type BookingSnapshot = {
  reference: string;
  salonName: string;
  salonAddress: string;
  salonPhone: string;
  timezone: string;
  currency: string;
  customerName: string;
  startsAt: Date;
  totalPrice: number;
  items: { serviceName: string; staffName: string; startsAt: Date; durationMinutes: number }[];
};

export type Email = { subject: string; html: string; text: string };

const APP_URL = () => (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');

const escape = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const when = (date: Date, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true }).format(date);
const time = (date: Date, timeZone: string) => new Intl.DateTimeFormat('en-GB', { timeZone, hour: 'numeric', minute: '2-digit', hour12: true }).format(date);
const money = (amount: number, currency: string) => `${currency} ${amount.toLocaleString('en-PK')}`;

function layout(title: string, intro: string, b: BookingSnapshot, footer = '') {
  const rows = b.items
    .map((i) => `<tr><td style="padding:6px 0">${escape(time(i.startsAt, b.timezone))}</td><td style="padding:6px 12px"><b>${escape(i.serviceName)}</b><br><span style="color:#6b7280">with ${escape(i.staffName)} · ${i.durationMinutes} min</span></td></tr>`)
    .join('');
  const html = `<!doctype html><html><body style="margin:0;background:#f6f4f1;font-family:Arial,Helvetica,sans-serif;color:#1c1917">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:16px;padding:32px">
<tr><td><p style="margin:0 0 4px;color:#7c3aed;font-weight:bold;letter-spacing:2px;font-size:12px">VELORA</p>
<h1 style="margin:0 0 12px;font-size:22px">${escape(title)}</h1>
<p style="margin:0 0 20px;line-height:1.5">${intro}</p>
<p style="margin:0 0 4px;font-size:18px"><b>${escape(b.salonName)}</b></p>
<p style="margin:0 0 16px;color:#6b7280">${escape(when(b.startsAt, b.timezone))}<br>${escape(b.salonAddress)}</p>
<table cellpadding="0" cellspacing="0" style="width:100%;border-top:1px solid #eee;border-bottom:1px solid #eee;margin-bottom:16px">${rows}</table>
<p style="margin:0 0 20px">Total: <b>${escape(money(b.totalPrice, b.currency))}</b> · pay at the salon<br><span style="color:#6b7280">Reference ${escape(b.reference)}</span></p>
${footer}
<a href="${APP_URL()}/account/bookings" style="display:inline-block;background:#1c1917;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none">Manage booking</a>
</td></tr></table><p style="color:#9ca3af;font-size:12px">Questions? Call ${escape(b.salonName)} on ${escape(b.salonPhone)}.</p>
</td></tr></table></body></html>`;
  const text = [
    title, '', intro.replace(/<[^>]+>/g, ''), '', b.salonName, when(b.startsAt, b.timezone), b.salonAddress, '',
    ...b.items.map((i) => `${time(i.startsAt, b.timezone)}  ${i.serviceName} with ${i.staffName} (${i.durationMinutes} min)`),
    '', `Total: ${money(b.totalPrice, b.currency)}`, `Reference: ${b.reference}`, `Manage: ${APP_URL()}/account/bookings`,
  ].join('\n');
  return { html, text };
}

export const templates = {
  customerConfirmed: (b: BookingSnapshot): Email => ({
    subject: `Booking confirmed — ${b.salonName}, ${when(b.startsAt, b.timezone)}`,
    ...layout('Your appointment is confirmed', `Hi ${escape(b.customerName)}, you're booked in. We'll send a reminder the day before.`, b),
  }),
  salonNewBooking: (b: BookingSnapshot): Email => ({
    subject: `New booking ${b.reference} — ${b.customerName}`,
    ...layout('New online booking', `<b>${escape(b.customerName)}</b> just booked online.`, b),
  }),
  customerCancelledBySalon: (b: BookingSnapshot, reason: string): Email => ({
    subject: `Appointment cancelled — ${b.salonName}`,
    ...layout('Your appointment was cancelled', `Hi ${escape(b.customerName)}, we're sorry — ${escape(b.salonName)} had to cancel your appointment.<br><br><b>Reason:</b> ${escape(reason)}`, b,
      '<p style="margin:0 0 20px">You can book a new time with one tap from your account.</p>'),
  }),
  salonCancelledByCustomer: (b: BookingSnapshot, reason: string): Email => ({
    subject: `Cancelled by client — ${b.reference}`,
    ...layout('A client cancelled', `<b>${escape(b.customerName)}</b> cancelled this appointment.${reason ? `<br><br><b>Reason:</b> ${escape(reason)}` : ''}`, b),
  }),
  customerCancelledByCustomer: (b: BookingSnapshot): Email => ({
    subject: `Cancellation confirmed — ${b.salonName}`,
    ...layout('Cancellation confirmed', `Hi ${escape(b.customerName)}, your appointment has been cancelled.`, b),
  }),
  rescheduled: (b: BookingSnapshot, audience: 'customer' | 'salon'): Email => ({
    subject: `Appointment moved — ${b.salonName}, ${when(b.startsAt, b.timezone)}`,
    ...layout('Appointment rescheduled', audience === 'customer' ? `Hi ${escape(b.customerName)}, your appointment has a new time.` : `<b>${escape(b.customerName)}</b>'s appointment has a new time.`, b),
  }),
  reminder: (b: BookingSnapshot): Email => ({
    subject: `Reminder: ${b.salonName} tomorrow at ${time(b.startsAt, b.timezone)}`,
    ...layout('See you tomorrow', `Hi ${escape(b.customerName)}, this is a friendly reminder of your upcoming appointment.`, b),
  }),
  waitlistOpening: (p: { customerName: string; salonName: string; salonSlug: string; serviceName: string; date: string }): Email => {
    const url = `${APP_URL()}/salons/${encodeURIComponent(p.salonSlug)}`;
    return {
      subject: `A slot opened up at ${p.salonName}`,
      html: `<p>Hi ${escape(p.customerName)},</p><p>Good news — a time just became available for <b>${escape(p.serviceName)}</b> at <b>${escape(p.salonName)}</b> on ${escape(p.date)}.</p><p>Slots go fast: <a href="${url}">book it now</a>.</p><p>— Velora</p>`,
      text: `Hi ${p.customerName}, a time just opened for ${p.serviceName} at ${p.salonName} on ${p.date}. Book now: ${url}`,
    };
  },
};
