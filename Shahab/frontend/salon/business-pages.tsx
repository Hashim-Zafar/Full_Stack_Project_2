'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BarChart3, CalendarDays, Check, Clock, Mail, Palmtree, Scissors, Users } from 'lucide-react';
import { RequireAuth } from '../../../Bilal/frontend/auth/require-auth';
import { useSession } from '../../../Bilal/frontend/auth/session';
import { errorMessage } from '../../../shared/frontend/api';
import { useApiClient } from '../../../shared/frontend/use-api';
import type { ManagedSalon, OpeningHours } from '../../../shared/frontend/types';
import { Button, Card, ErrorNote, Field, Input, LinkButton, Textarea, cx } from '../../../shared/frontend/ui';
import { DEFAULT_HOURS, HoursEditor } from './hours-editor';

const FEATURES = [
  [CalendarDays, 'Smart calendar', 'Every professional in one view, with online bookings flowing in 24/7.'],
  [Scissors, 'Your own menu', 'Add any service with its price, duration and clean-up time — no developer needed.'],
  [Users, 'Team & specialisations', 'Decide who does what. Customers only see professionals qualified for each service.'],
  [Clock, 'Shifts & split shifts', 'Weekly working hours per person; availability updates instantly.'],
  [Palmtree, 'Leave & blocked time', 'Full-day or partial leave, with protection against hiding existing bookings.'],
  [Mail, 'Automatic emails', 'Confirmations, reminders and cancellations sent for you through Resend.'],
  [BarChart3, 'Analytics', 'Revenue, utilisation, top services, no-show and cancellation rates.'],
] as const;

export function BusinessLanding() {
  return (
    <div>
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-20 text-center sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand">Velora for business</p>
        <h1 className="mx-auto mt-3 max-w-3xl text-5xl font-semibold leading-tight sm:text-6xl">Everything your salon needs, in one calm dashboard.</h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-muted">Get discovered by new clients, take bookings around the clock, and run your team without the WhatsApp chaos.</p>
        <div className="mt-8 flex justify-center gap-3">
          <LinkButton href="/business/register" size="lg">Register your salon — free</LinkButton>
          <LinkButton href="/dashboard" size="lg" variant="secondary">Open dashboard</LinkButton>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        {FEATURES.map(([Icon, title, text]) => (
          <Card key={title} className="p-6">
            <Icon className="size-6 text-brand" />
            <h3 className="mt-4 text-lg font-semibold">{title}</h3>
            <p className="mt-1 text-sm text-muted">{text}</p>
          </Card>
        ))}
        <Card className="flex flex-col justify-between bg-ink p-6 text-white">
          <p className="font-display text-2xl">Live in 10 minutes.</p>
          <ol className="mt-4 space-y-1.5 text-sm text-white/70">
            <li>1. Register the business</li><li>2. Add services</li><li>3. Add team &amp; hours</li><li>4. Publish</li>
          </ol>
        </Card>
      </section>
    </div>
  );
}

type Draft = { name: string; tagline: string; description: string; phone: string; email: string; addressLine: string; area: string; city: string; accentColor: string; hours: OpeningHours[] };
const STEPS = ['Business', 'Location', 'Opening hours'];
const ACCENTS = ['#6d28d9', '#be123c', '#0f766e', '#b45309', '#1d4ed8', '#a21caf', '#17131c'];

export function RegisterSalonPage() {
  return (
    <RequireAuth message="Create a free account (or sign in) to register your salon.">
      <RegisterWizard />
    </RequireAuth>
  );
}

/** Three-step onboarding. Creates a DRAFT salon; the owner publishes it from the dashboard once it is set up. */
function RegisterWizard() {
  const router = useRouter();
  const call = useApiClient();
  const { user, refresh } = useSession();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<Draft>({
    name: '', tagline: '', description: '', phone: '', email: user?.email ?? '', addressLine: '', area: '', city: 'Islamabad', accentColor: ACCENTS[0], hours: DEFAULT_HOURS,
  });
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const canContinue = [draft.name.trim().length >= 2 && draft.phone && draft.email, draft.addressLine.trim().length >= 3 && draft.city, true][step];

  async function submit() {
    setSaving(true);
    setError('');
    try {
      const salon = await call<ManagedSalon>('/manage/salons', { method: 'POST', body: draft });
      await refresh(); // pick up the new owner membership
      router.push(`/dashboard/${salon.id}`);
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-4xl font-semibold">Register your salon</h1>
      <p className="mt-1 text-muted">You can change everything later from Settings.</p>
      <ol className="my-8 flex gap-2">
        {STEPS.map((label, i) => (
          <li key={label} className="flex flex-1 items-center gap-2">
            <span className={cx('grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold', i < step ? 'bg-success text-white' : i === step ? 'bg-ink text-white' : 'bg-sand text-muted')}>
              {i < step ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={cx('text-sm', i === step ? 'font-medium' : 'text-muted')}>{label}</span>
            {i < STEPS.length - 1 && <span className="h-px flex-1 bg-line" />}
          </li>
        ))}
      </ol>

      <Card className="space-y-4 p-6">
        {step === 0 && (
          <>
            <Field label="Business name">{(id) => <Input id={id} value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Glow Studio" autoFocus />}</Field>
            <Field label="Tagline" hint="One line shown under your name.">{(id) => <Input id={id} value={draft.tagline} onChange={(e) => set('tagline', e.target.value)} maxLength={160} />}</Field>
            <Field label="About">{(id) => <Textarea id={id} value={draft.description} onChange={(e) => set('description', e.target.value)} placeholder="What makes your salon special?" />}</Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Phone">{(id) => <Input id={id} value={draft.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+92 51 1234567" />}</Field>
              <Field label="Booking notification email" hint="New bookings are emailed here.">{(id) => <Input id={id} type="email" value={draft.email} onChange={(e) => set('email', e.target.value)} />}</Field>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">Brand colour</p>
              <div className="flex gap-2">
                {ACCENTS.map((c) => (
                  <button key={c} type="button" onClick={() => set('accentColor', c)} aria-label={`Colour ${c}`}
                    className={cx('size-9 rounded-full ring-offset-2 transition', draft.accentColor === c && 'ring-2 ring-ink')} style={{ background: c }} />
                ))}
              </div>
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <Field label="Street address">{(id) => <Input id={id} value={draft.addressLine} onChange={(e) => set('addressLine', e.target.value)} placeholder="Plot 12, Jinnah Super" autoFocus />}</Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Area / sector">{(id) => <Input id={id} value={draft.area} onChange={(e) => set('area', e.target.value)} placeholder="F-7 Markaz" />}</Field>
              <Field label="City">{(id) => <Input id={id} value={draft.city} onChange={(e) => set('city', e.target.value)} list="cities" />}</Field>
              <datalist id="cities">{['Islamabad', 'Rawalpindi', 'Lahore', 'Karachi', 'Peshawar', 'Faisalabad', 'Multan'].map((c) => <option key={c} value={c} />)}</datalist>
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <p className="text-sm text-muted">When are you open? Staff shifts must fit inside these hours.</p>
            <HoursEditor value={draft.hours} onChange={(hours) => set('hours', hours)} />
          </>
        )}
        {error && <ErrorNote message={error} />}
        <div className="flex justify-between pt-2">
          <Button variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0}>Back</Button>
          {step < STEPS.length - 1 ? (
            <Button onClick={() => setStep((s) => s + 1)} disabled={!canContinue}>Continue</Button>
          ) : (
            <Button onClick={submit} loading={saving}>Create salon</Button>
          )}
        </div>
      </Card>
    </div>
  );
}
