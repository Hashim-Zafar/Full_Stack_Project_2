'use client';
import { useEffect, useState } from 'react';
import { Mail, Phone, Search, UserSquare2 } from 'lucide-react';
import { errorMessage } from '../../../shared/frontend/api';
import { dateTime, dayLabel, money } from '../../../shared/frontend/format';
import { useApi, useApiClient } from '../../../shared/frontend/use-api';
import type { ClientDetail, ClientSummary } from '../../../shared/frontend/types';
import { Avatar, Badge, Button, Card, EmptyState, ErrorNote, Input, Modal, PageHeader, Spinner, Stars, Textarea, useToast } from '../../../shared/frontend/ui';
import { STATUS_TONE } from '../../../shared/frontend/status';
import { useDashboard } from '../dashboard/dashboard-shell';

/** Client directory built from bookings, with visit history and private notes. */
export function ClientsPage() {
  const { salonId, salon } = useDashboard();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 250);
    return () => clearTimeout(t);
  }, [query]);
  const clients = useApi<ClientSummary[]>(`/manage/salons/${salonId}/clients${debounced ? `?q=${encodeURIComponent(debounced)}` : ''}`, { auth: true });

  return (
    <>
      <PageHeader eyebrow="Clients" title="Client directory" subtitle="Everyone who has booked with you, with spend and visit history." />
      <div className="relative mb-5 max-w-md">
        <Search className="absolute left-3.5 top-3 size-4 text-muted" />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, email or phone" className="pl-10" />
      </div>
      {clients.error && <ErrorNote message={clients.error} />}
      {clients.loading && !clients.data && <Spinner />}
      {clients.data?.length === 0 && <EmptyState icon={<UserSquare2 className="size-5" />} title={debounced ? 'No matching clients' : 'No clients yet'}>Clients appear here automatically after their first booking.</EmptyState>}
      {clients.data && clients.data.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                <th className="px-5 py-3 font-medium">Client</th><th className="px-3 py-3 font-medium">Visits</th><th className="px-3 py-3 font-medium">No-shows</th>
                <th className="px-3 py-3 font-medium">Spent</th><th className="px-3 py-3 font-medium">Last visit</th><th className="px-5 py-3 font-medium">Next</th>
              </tr>
            </thead>
            <tbody>
              {clients.data.map((c) => (
                <tr key={c.customerId} onClick={() => setSelected(c.customerId)} className="cursor-pointer border-b border-line last:border-0 hover:bg-sand/40">
                  <td className="px-5 py-3"><div className="flex items-center gap-3"><Avatar name={c.fullName} size={32} color="#17131c" /><div><p className="font-medium">{c.fullName}</p><p className="text-xs text-muted">{c.email}</p></div></div></td>
                  <td className="px-3 py-3">{c.completed}<span className="text-muted"> / {c.visits}</span></td>
                  <td className="px-3 py-3">{c.noShows > 0 ? <Badge tone="danger">{c.noShows}</Badge> : '0'}</td>
                  <td className="px-3 py-3 font-medium">{money(c.totalSpent, salon.currency)}</td>
                  <td className="px-3 py-3">{c.lastVisit ? dayLabel(c.lastVisit, salon.timezone) : '—'}</td>
                  <td className="px-5 py-3">{c.nextVisit ? <Badge tone="brand">{dayLabel(c.nextVisit, salon.timezone)}</Badge> : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {selected && <ClientDrawer customerId={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

function ClientDrawer({ customerId, onClose }: { customerId: string; onClose: () => void }) {
  const { salonId, salon } = useDashboard();
  const { data, error } = useApi<ClientDetail>(`/manage/salons/${salonId}/clients/${customerId}`, { auth: true });
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const call = useApiClient();
  const toast = useToast();
  useEffect(() => {
    setNotes(data?.notes ?? '');
  }, [data]);

  async function saveNotes() {
    setSaving(true);
    try {
      await call(`/manage/salons/${salonId}/clients/${customerId}/notes`, { method: 'PUT', body: { notes } });
      toast('Notes saved');
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={data?.fullName ?? 'Client'} wide>
      {error && <ErrorNote message={error} />}
      {!data ? <Spinner /> : (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-4 text-sm">
            <a href={`mailto:${data.email}`} className="flex items-center gap-1.5"><Mail className="size-4" />{data.email}</a>
            {data.phone && <a href={`tel:${data.phone}`} className="flex items-center gap-1.5"><Phone className="size-4" />{data.phone}</a>}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[['Completed', data.completed], ['No-shows', data.noShows], ['Cancelled', data.cancellations], ['Total spent', money(data.totalSpent, salon.currency)]].map(([label, value]) => (
              <div key={label as string} className="rounded-xl bg-sand p-3"><p className="text-xs text-muted">{label}</p><p className="text-lg font-semibold">{value}</p></div>
            ))}
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">Private notes <span className="font-normal text-muted">(allergies, preferences — only your team sees these)</span></p>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Sensitive scalp, prefers ammonia-free colour" />
            <Button className="mt-2" size="sm" onClick={saveNotes} loading={saving}>Save notes</Button>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">Visit history</p>
            <ul className="divide-y divide-line rounded-xl border border-line">
              {data.history.map((h) => (
                <li key={h.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                  <span className="w-40 font-medium">{dateTime(h.startsAt, salon.timezone)}</span>
                  <span className="flex-1 text-muted">{h.services}</span>
                  <Badge tone={STATUS_TONE[h.status]}>{h.status.replace('_', '-')}</Badge>
                  <span className="w-24 text-right">{money(h.totalPrice, salon.currency)}</span>
                </li>
              ))}
            </ul>
          </div>
          {data.reviews.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-medium">Their reviews</p>
              {data.reviews.map((r, i) => <div key={i} className="mb-2 rounded-xl bg-sand p-3 text-sm"><Stars value={r.rating} /> <p className="mt-1">{r.comment}</p></div>)}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
