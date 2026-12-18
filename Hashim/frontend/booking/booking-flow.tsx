'use client';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, Plus, Trash2, Users } from 'lucide-react';
import { useSession } from '../../../Bilal/frontend/auth/session';
import { errorMessage } from '../../../shared/frontend/api';
import { dateTime, duration, money, timeOf } from '../../../shared/frontend/format';
import { useApi, useApiClient } from '../../../shared/frontend/use-api';
import type { BookingDetail, CartLine, SalonPage, Slot } from '../../../shared/frontend/types';
import { Avatar, Button, Card, ErrorNote, Modal, Spinner, Textarea, cx, useToast } from '../../../shared/frontend/ui';
import { TimePicker } from './time-picker';

const STEPS = ['Services', 'Professional', 'Time', 'Confirm'] as const;
type Step = (typeof STEPS)[number];

/**
 * Checkout: services → professional per service → time → confirm.
 * The cart lives in the URL (?services=…), so refreshing never loses it.
 * One idempotency key per checkout means a double-click or retry can never
 * create two bookings.
 */
export function BookingFlow() {
  const { slug } = useParams<{ slug: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const call = useApiClient();
  const { status, user } = useSession();
  const { data, error, loading } = useApi<SalonPage>(`/marketplace/salons/${slug}`);

  const [step, setStep] = useState<Step>('Services');
  const [cart, setCart] = useState<CartLine[]>(() => (params.get('services') ?? '').split(',').filter(Boolean).map((serviceId) => ({ serviceId, staffId: null })));
  const [slot, setSlot] = useState<Slot | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [waitlistDate, setWaitlistDate] = useState<string | null>(null);
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const services = useMemo(() => new Map(data?.categories.flatMap((c) => c.services).map((s) => [s.id, s]) ?? []), [data]);
  const staff = useMemo(() => new Map(data?.team.map((t) => [t.id, t]) ?? []), [data]);
  const validCart = useMemo(() => cart.filter((c) => services.has(c.serviceId)), [cart, services]);

  // Keep the URL in sync with the cart.
  useEffect(() => {
    if (!data) return;
    const ids = validCart.map((c) => c.serviceId).join(',');
    if (ids !== params.get('services')) router.replace(`/salons/${slug}/book?services=${ids}`, { scroll: false });
  }, [validCart, data, params, router, slug]);

  if (loading && !data) return <Spinner />;
  if (error || !data) return <div className="mx-auto max-w-2xl p-6"><ErrorNote message={error || 'Salon not found'} /></div>;

  const { salon } = data;
  const total = validCart.reduce((sum, c) => sum + services.get(c.serviceId)!.price, 0);
  const minutes = validCart.reduce((sum, c) => sum + services.get(c.serviceId)!.durationMinutes, 0);
  const stepIndex = STEPS.indexOf(step);
  const canNext = { Services: validCart.length > 0, Professional: true, Time: Boolean(slot), Confirm: false }[step];

  async function confirm() {
    if (!slot) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const booking = await call<BookingDetail>('/bookings', { method: 'POST', body: { salonId: salon.id, items: validCart, startsAt: slot.startsAt, note, idempotencyKey } });
      router.push(`/bookings/${booking.id}?new=1`);
    } catch (e) {
      setSubmitError(errorMessage(e));
      setSubmitting(false);
    }
  }

  async function joinWaitlist() {
    if (!waitlistDate) return;
    try {
      await call('/waitlist', { method: 'POST', body: { salonId: salon.id, serviceId: validCart[0].serviceId, staffId: validCart[0].staffId, date: waitlistDate } });
      toast("You're on the waitlist. We'll email you if a slot opens.");
      setWaitlistDate(null);
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  const summary = (
    <Card className="p-5 lg:sticky lg:top-24">
      <div className="flex items-center gap-3 border-b border-line pb-4">
        <div className="salon-cover relative size-12 shrink-0 overflow-hidden rounded-xl" style={{ ['--accent' as string]: salon.accentColor }} />
        <div><p className="font-semibold leading-tight">{salon.name}</p><p className="text-xs text-muted">{salon.area}, {salon.city}</p></div>
      </div>
      {slot && <p className="mt-4 text-sm font-medium">{dateTime(slot.startsAt, salon.timezone)}</p>}
      <ul className="mt-3 space-y-3">
        {validCart.map((c, i) => {
          const s = services.get(c.serviceId)!;
          const assigned = slot?.assignments[i];
          const pro = staff.get(assigned?.staffId ?? c.staffId ?? '');
          return (
            <li key={i} className="flex justify-between gap-3 text-sm">
              <span>{s.name}<span className="block text-xs text-muted">{duration(s.durationMinutes)}{pro ? ` · with ${pro.name}` : ' · any professional'}</span></span>
              <span className="font-medium">{money(s.price, salon.currency)}</span>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex justify-between border-t border-line pt-4 font-semibold"><span>Total</span><span>{money(total, salon.currency)}</span></div>
      <p className="mt-1 text-xs text-muted">{duration(minutes)} · pay at the salon</p>
      <div className="mt-5 flex gap-2">
        {stepIndex > 0 && <Button variant="secondary" onClick={() => setStep(STEPS[stepIndex - 1])} aria-label="Back"><ChevronLeft className="size-4" /></Button>}
        {step !== 'Confirm'
          ? <Button className="flex-1" disabled={!canNext} onClick={() => setStep(STEPS[stepIndex + 1])}>Continue</Button>
          : status === 'authenticated'
            ? <Button className="flex-1" loading={submitting} onClick={confirm}>Confirm booking</Button>
            : <Link href={`/login?next=${encodeURIComponent(`/salons/${slug}/book?services=${validCart.map((c) => c.serviceId).join(',')}`)}`} className="flex-1"><Button className="w-full">Sign in to confirm</Button></Link>}
      </div>
    </Card>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href={`/salons/${slug}`} className="text-sm text-muted hover:text-ink">← {salon.name}</Link>
      <ol className="mb-8 mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {STEPS.map((s, i) => (
          <li key={s} className={cx('flex items-center gap-2', i <= stepIndex ? 'text-ink' : 'text-muted')}>
            <span className={cx('grid size-6 place-items-center rounded-full text-xs font-semibold', i < stepIndex ? 'bg-success text-white' : i === stepIndex ? 'bg-ink text-white' : 'bg-sand')}>{i < stepIndex ? <Check className="size-3.5" /> : i + 1}</span>
            {s}
          </li>
        ))}
      </ol>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          {step === 'Services' && (
            <section>
              <h1 className="text-3xl font-semibold">Select services</h1>
              <p className="mb-5 text-muted">Services are done back to back in this order. Up to 6 per visit.</p>
              {data.categories.map((c) => (
                <div key={c.slug} className="mb-6">
                  <p className="mb-2 text-sm font-semibold text-muted">{c.name}</p>
                  <div className="space-y-2">
                    {c.services.map((s) => {
                      const inCart = validCart.some((x) => x.serviceId === s.id);
                      return (
                        <button key={s.id} onClick={() => setCart((cur) => (inCart ? cur.filter((x) => x.serviceId !== s.id) : cur.length < 6 ? [...cur, { serviceId: s.id, staffId: null }] : cur))}
                          className={cx('flex w-full items-center gap-4 rounded-2xl border bg-white p-4 text-left transition', inCart ? 'border-ink' : 'border-line hover:border-ink/30')}>
                          <span className="flex-1"><span className="block font-medium">{s.name}</span><span className="text-sm text-muted">{duration(s.durationMinutes)}</span></span>
                          <span className="font-semibold">{money(s.price, salon.currency)}</span>
                          <span className={cx('grid size-8 place-items-center rounded-full border', inCart ? 'border-ink bg-ink text-white' : 'border-line')}>{inCart ? <Check className="size-4" /> : <Plus className="size-4" />}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>
          )}

          {step === 'Professional' && (
            <section>
              <h1 className="text-3xl font-semibold">Choose professionals</h1>
              <p className="mb-6 text-muted">Pick someone you love, or let us match the first available expert.</p>
              {validCart.map((line, index) => {
                const s = services.get(line.serviceId)!;
                const options = s.staffIds.map((id) => staff.get(id)!).filter(Boolean);
                const choose = (staffId: string | null) => { setCart((cur) => cur.map((c, i) => (i === index ? { ...c, staffId } : c))); setSlot(null); };
                return (
                  <div key={index} className="mb-6">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="font-semibold">{index + 1}. {s.name}</p>
                      <button onClick={() => setCart((cur) => cur.filter((_, i) => i !== index))} className="text-muted hover:text-danger" aria-label={`Remove ${s.name}`}><Trash2 className="size-4" /></button>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <ProOption active={!line.staffId} onClick={() => choose(null)} title="Any professional" subtitle="Most availability"><span className="grid size-12 place-items-center rounded-full bg-sand"><Users className="size-5" /></span></ProOption>
                      {options.map((p) => (
                        <ProOption key={p.id} active={line.staffId === p.id} onClick={() => choose(p.id)} title={p.name} subtitle={p.title}><Avatar name={p.name} color={p.color} size={48} /></ProOption>
                      ))}
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {step === 'Time' && (
            <section>
              <h1 className="text-3xl font-semibold">Pick a time</h1>
              <p className="mb-6 text-muted">Live availability for {validCart.length > 1 ? 'your services in sequence' : 'this service'} · times in {salon.timezone.replace('_', ' ')}</p>
              <TimePicker salonId={salon.id} timezone={salon.timezone} cart={validCart} selected={slot} onSelect={(s) => setSlot(s)} onWaitlist={(d) => setWaitlistDate(d)} />
            </section>
          )}

          {step === 'Confirm' && slot && (
            <section>
              <h1 className="text-3xl font-semibold">Review and confirm</h1>
              <p className="mb-6 text-muted">{user ? `Booking as ${user.fullName} (${user.email})` : 'Sign in to finish your booking — your selection is saved.'}</p>
              <Card className="divide-y divide-line">
                {slot.assignments.map((a, i) => {
                  const s = services.get(a.serviceId)!;
                  const nextStart = slot.assignments[i + 1] ? null : slot.endsAt;
                  return (
                    <div key={i} className="flex items-center gap-4 p-4">
                      <span className="w-20 text-sm font-semibold">{timeOf(i === 0 ? slot.startsAt : addMin(slot.startsAt, sumBefore(slot, services, i)), salon.timezone)}</span>
                      <Avatar name={a.staffName} color={staff.get(a.staffId)?.color} size={36} />
                      <span className="flex-1 text-sm"><span className="block font-medium">{s.name}</span><span className="text-muted">with {a.staffName} · {duration(s.durationMinutes)}</span></span>
                      {nextStart && <span className="text-xs text-muted">ends {timeOf(nextStart, salon.timezone)}</span>}
                    </div>
                  );
                })}
              </Card>
              <label className="mt-6 block text-sm font-medium">Note for the salon (optional)</label>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Allergies, preferences, parking questions…" className="mt-1.5" />
              <p className="mt-4 text-sm text-muted">Free cancellation or rescheduling up to {salon.cancellationNoticeHours} hour{salon.cancellationNoticeHours === 1 ? '' : 's'} before. You&apos;ll get a confirmation email and a reminder the day before.</p>
              {submitError && <div className="mt-4"><ErrorNote message={submitError} /></div>}
              {submitError.includes('no longer available') && <Button variant="secondary" className="mt-3" onClick={() => { setSlot(null); setStep('Time'); }}>Pick another time</Button>}
            </section>
          )}
        </div>
        <div>{summary}</div>
      </div>

      <Modal open={Boolean(waitlistDate)} onClose={() => setWaitlistDate(null)} title="Join the waitlist"
        footer={<><Button variant="ghost" onClick={() => setWaitlistDate(null)}>Cancel</Button>{status === 'authenticated' ? <Button onClick={joinWaitlist}>Notify me</Button> : <Link href={`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`}><Button>Sign in first</Button></Link>}</>}>
        <p className="text-sm">We&apos;ll email you the moment a slot opens for <b>{validCart[0] && services.get(validCart[0].serviceId)?.name}</b> on <b>{waitlistDate}</b> — for example if another client cancels.</p>
      </Modal>
    </div>
  );
}

function ProOption({ active, onClick, title, subtitle, children }: { active: boolean; onClick: () => void; title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={cx('flex flex-col items-center gap-2 rounded-2xl border bg-white p-4 text-center transition', active ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-ink/30')}>
      {children}
      <span className="text-sm font-medium leading-tight">{title}</span>
      <span className="text-xs text-muted">{subtitle}</span>
    </button>
  );
}

const addMin = (iso: string, minutes: number) => new Date(new Date(iso).getTime() + minutes * 60_000).toISOString();
const sumBefore = (slot: Slot, services: Map<string, { durationMinutes: number }>, index: number) =>
  slot.assignments.slice(0, index).reduce((sum, a) => sum + (services.get(a.serviceId)?.durationMinutes ?? 0), 0);
