'use client';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { CalendarCheck, CircleCheck, MapPin, Phone } from 'lucide-react';
import { RequireAuth } from '../../../Bilal/frontend/auth/require-auth';
import { dateTime, duration, longDate, money, timeOf } from '../../../shared/frontend/format';
import { STATUS_LABEL, STATUS_TONE } from '../../../shared/frontend/status';
import { useApi } from '../../../shared/frontend/use-api';
import type { BookingDetail } from '../../../shared/frontend/types';
import { Avatar, Badge, Card, ErrorNote, LinkButton, Spinner } from '../../../shared/frontend/ui';

const EVENT_LABEL: Record<string, string> = {
  created: 'Booked online', rescheduled: 'Rescheduled', cancelled: 'Cancelled', completed: 'Marked completed', no_show: 'Marked as no-show',
};

/** Booking confirmation and detail page, including the audit timeline. */
export function BookingDetailPage() {
  return (
    <RequireAuth>
      <Detail />
    </RequireAuth>
  );
}

function Detail() {
  const { id } = useParams<{ id: string }>();
  const isNew = useSearchParams().get('new') === '1';
  const { data: b, error, loading } = useApi<BookingDetail>(`/bookings/${id}`, { auth: true });
  if (loading && !b) return <Spinner />;
  if (error || !b) return <div className="mx-auto max-w-2xl p-6"><ErrorNote message={error || 'Booking not found'} /></div>;
  const tz = b.salon.timezone;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      {isNew && (
        <div className="mb-8 flex flex-col items-center text-center animate-slide-up">
          <span className="grid size-16 place-items-center rounded-full bg-green-50 text-success"><CircleCheck className="size-9" /></span>
          <h1 className="mt-4 text-4xl font-semibold">You&apos;re booked!</h1>
          <p className="mt-1 text-muted">A confirmation email is on its way to {b.customer.email}.</p>
        </div>
      )}
      <Card className="overflow-hidden">
        <div className="salon-cover relative h-24" style={{ ['--accent' as string]: b.salon.accentColor }} />
        <div className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm text-muted">Booking {b.reference}</p>
              <h2 className="text-2xl font-semibold">{b.salon.name}</h2>
              <p className="mt-1 flex items-center gap-2 font-medium"><CalendarCheck className="size-4" />{longDate(b.startsAt, tz)} · {timeOf(b.startsAt, tz)} – {timeOf(b.endsAt, tz)}</p>
            </div>
            <Badge tone={STATUS_TONE[b.status]} className="text-sm">{STATUS_LABEL[b.status]}</Badge>
          </div>
          {b.status === 'cancelled' && b.cancellationReason && <p className="mt-3 rounded-xl bg-sand p-3 text-sm">Cancelled by {b.cancelledBy}: {b.cancellationReason}</p>}

          <ul className="mt-6 divide-y divide-line border-y border-line">
            {b.items.map((i) => (
              <li key={i.id} className="flex items-center gap-4 py-3">
                <span className="w-20 text-sm font-medium">{timeOf(i.startsAt, tz)}</span>
                <Avatar name={i.staffName} size={34} color="#17131c" />
                <span className="flex-1 text-sm"><span className="block font-medium">{i.serviceName}</span><span className="text-muted">with {i.staffName} · {duration(i.durationMinutes)}</span></span>
                <span className="text-sm font-medium">{money(i.price, b.currency)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-between font-semibold"><span>Total (pay at salon)</span><span>{money(b.totalPrice, b.currency)}</span></div>

          <div className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
            <p className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 shrink-0" />{b.salon.addressLine}, {b.salon.area}, {b.salon.city}</p>
            <a href={`tel:${b.salon.phone}`} className="flex items-center gap-2"><Phone className="size-4" />{b.salon.phone}</a>
          </div>
          {b.customerNote && <p className="mt-4 rounded-xl bg-sand p-3 text-sm"><b>Your note:</b> {b.customerNote}</p>}
        </div>
      </Card>

      <Card className="mt-6 p-6">
        <h3 className="mb-4 font-semibold">Timeline</h3>
        <ol className="relative ml-2 space-y-4 border-l border-line pl-6">
          {b.events.map((e) => (
            <li key={e.id} className="relative text-sm">
              <span className="absolute -left-[31px] top-1 size-2.5 rounded-full bg-ink ring-4 ring-white" />
              <p className="font-medium">{EVENT_LABEL[e.type] ?? e.type} <span className="font-normal text-muted">by {e.actorRole}</span></p>
              <p className="text-xs text-muted">{dateTime(e.createdAt, tz)}{typeof e.details.reason === 'string' && e.details.reason ? ` · "${e.details.reason}"` : ''}</p>
            </li>
          ))}
        </ol>
      </Card>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <LinkButton href="/account/bookings">All my bookings</LinkButton>
        <LinkButton href={`/salons/${b.salon.slug}`} variant="secondary">Back to {b.salon.name}</LinkButton>
      </div>
      <p className="mt-4 text-center text-xs text-muted"><Link href="/account/bookings" className="underline">Cancel or reschedule</Link> up to {b.salon.cancellationNoticeHours}h before.</p>
    </div>
  );
}
