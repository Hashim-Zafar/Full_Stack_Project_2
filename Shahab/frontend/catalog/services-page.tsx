'use client';
import { useState } from 'react';
import { Pencil, Plus, Scissors, Trash2 } from 'lucide-react';
import { errorMessage } from '../../../shared/frontend/api';
import { duration, money } from '../../../shared/frontend/format';
import { useApi, useApiClient } from '../../../shared/frontend/use-api';
import type { Category, ManagedService, StaffMember } from '../../../shared/frontend/types';
import { Avatar, Badge, Button, Card, EmptyState, ErrorNote, Field, Input, Modal, PageHeader, Select, Spinner, Textarea, Toggle, useToast } from '../../../shared/frontend/ui';
import { useDashboard } from '../dashboard/dashboard-shell';

type Draft = { id?: string; categoryId: string; name: string; description: string; durationMinutes: number; bufferMinutes: number; price: number; isActive: boolean; staffIds: string[] };

/** Dynamic service catalogue: add, edit, archive services and assign who performs them. */
export function ServicesPage() {
  const { salonId, salon, can } = useDashboard();
  const services = useApi<ManagedService[]>(`/manage/salons/${salonId}/services`, { auth: true });
  const team = useApi<StaffMember[]>(`/manage/salons/${salonId}/staff`, { auth: true });
  const categories = useApi<Category[]>('/categories');
  const [editing, setEditing] = useState<Draft | null>(null);
  const call = useApiClient();
  const toast = useToast();

  const blank = (): Draft => ({ categoryId: categories.data?.[0]?.id ?? '', name: '', description: '', durationMinutes: 60, bufferMinutes: 0, price: 2000, isActive: true, staffIds: [] });

  async function remove(service: ManagedService) {
    if (!confirm(`Remove "${service.name}"? Services with past bookings are archived instead of deleted.`)) return;
    try {
      const result = await call<{ archived?: boolean }>(`/manage/salons/${salonId}/services/${service.id}`, { method: 'DELETE' });
      toast(result.archived ? 'Service archived (it has booking history)' : 'Service deleted');
      services.reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  const grouped = new Map<string, ManagedService[]>();
  services.data?.forEach((s) => grouped.set(s.categoryName, [...(grouped.get(s.categoryName) ?? []), s]));

  return (
    <>
      <PageHeader eyebrow="Catalogue" title="Services" subtitle="What clients can book online. Each service belongs to a platform category."
        actions={can('manager') && <Button onClick={() => setEditing(blank())}><Plus className="size-4" />Add service</Button>} />
      {services.error && <ErrorNote message={services.error} />}
      {services.loading && !services.data && <Spinner />}
      {services.data?.length === 0 && (
        <EmptyState icon={<Scissors className="size-5" />} title="No services yet" action={can('manager') && <Button onClick={() => setEditing(blank())}>Add your first service</Button>}>
          Add services with a price and duration. You&apos;ll then choose which professionals perform each one.
        </EmptyState>
      )}
      <div className="space-y-8">
        {[...grouped].map(([category, list]) => (
          <section key={category}>
            <h2 className="mb-3 text-lg font-semibold">{category}</h2>
            <Card className="divide-y divide-line">
              {list.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <div className="min-w-48 flex-1">
                    <p className="font-medium">{s.name} {!s.isActive && <Badge tone="warning">Hidden</Badge>}</p>
                    <p className="text-sm text-muted">{duration(s.durationMinutes)}{s.bufferMinutes > 0 && ` + ${s.bufferMinutes} min clean-up`}</p>
                  </div>
                  <div className="flex -space-x-2">
                    {team.data?.filter((t) => s.staffIds.includes(t.id)).map((t) => <span key={t.id} title={t.name} className="rounded-full ring-2 ring-white"><Avatar name={t.name} color={t.color} size={28} /></span>)}
                    {s.staffIds.length === 0 && <Badge tone="danger">No professional</Badge>}
                  </div>
                  <p className="w-28 text-right font-semibold">{money(s.price, salon.currency)}</p>
                  {can('manager') && (
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" aria-label={`Edit ${s.name}`} onClick={() => setEditing({ ...s })}><Pencil className="size-4" /></Button>
                      <Button variant="ghost" size="sm" aria-label={`Remove ${s.name}`} onClick={() => remove(s)}><Trash2 className="size-4" /></Button>
                    </div>
                  )}
                </div>
              ))}
            </Card>
          </section>
        ))}
      </div>
      {editing && (
        <ServiceForm draft={editing} categories={categories.data ?? []} team={team.data ?? []} onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); services.reload(); team.reload(); }} />
      )}
    </>
  );
}

function ServiceForm({ draft: initial, categories, team, onClose, onSaved }: { draft: Draft; categories: Category[]; team: StaffMember[]; onClose: () => void; onSaved: () => void }) {
  const { salonId, salon } = useDashboard();
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const call = useApiClient();
  const toast = useToast();
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  async function save() {
    setSaving(true);
    setError('');
    const { id, ...body } = draft;
    try {
      await call(`/manage/salons/${salonId}/services${id ? `/${id}` : ''}`, { method: id ? 'PATCH' : 'POST', body });
      toast(id ? 'Service updated' : 'Service added');
      onSaved();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={draft.id ? 'Edit service' : 'New service'} wide
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={save} loading={saving} disabled={!draft.name.trim() || !draft.categoryId}>Save</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Service name" className="sm:col-span-2">{(id) => <Input id={id} value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Balayage" autoFocus />}</Field>
        <Field label="Category">{(id) => (
          <Select id={id} value={draft.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        )}</Field>
        <Field label={`Price (${salon.currency})`}>{(id) => <Input id={id} type="number" min={0} step={50} value={draft.price} onChange={(e) => set('price', Number(e.target.value))} />}</Field>
        <Field label="Duration (minutes)" hint="Multiple of 5.">{(id) => <Input id={id} type="number" min={5} max={600} step={5} value={draft.durationMinutes} onChange={(e) => set('durationMinutes', Number(e.target.value))} />}</Field>
        <Field label="Clean-up buffer (minutes)" hint="Blocks the professional after the service.">{(id) => <Input id={id} type="number" min={0} max={120} step={5} value={draft.bufferMinutes} onChange={(e) => set('bufferMinutes', Number(e.target.value))} />}</Field>
        <Field label="Description" className="sm:col-span-2">{(id) => <Textarea id={id} value={draft.description} onChange={(e) => set('description', e.target.value)} maxLength={600} />}</Field>
      </div>
      <div className="mt-5">
        <p className="mb-2 text-sm font-medium">Who performs this service?</p>
        <div className="flex flex-wrap gap-2">
          {team.filter((t) => t.isActive).map((t) => {
            const on = draft.staffIds.includes(t.id);
            return (
              <button key={t.id} type="button" onClick={() => set('staffIds', on ? draft.staffIds.filter((x) => x !== t.id) : [...draft.staffIds, t.id])}
                className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm transition ${on ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink/30'}`}>
                <Avatar name={t.name} color={t.color} size={24} />{t.name}
              </button>
            );
          })}
          {!team.length && <p className="text-sm text-muted">Add team members first, then assign them here.</p>}
        </div>
      </div>
      <div className="mt-5"><Toggle checked={draft.isActive} onChange={(v) => set('isActive', v)} label="Bookable online" /></div>
      {error && <div className="mt-4"><ErrorNote message={error} /></div>}
    </Modal>
  );
}
