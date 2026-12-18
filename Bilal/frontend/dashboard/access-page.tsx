'use client';
import { useState } from 'react';
import { ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { RoleGate, useDashboard } from '../../../Shahab/frontend/dashboard/dashboard-shell';
import { errorMessage } from '../../../shared/frontend/api';
import { useApi, useApiClient } from '../../../shared/frontend/use-api';
import type { Member, MemberRole, StaffMember } from '../../../shared/frontend/types';
import { Avatar, Badge, Button, Card, ErrorNote, Field, Input, Modal, PageHeader, Select, Spinner, useToast } from '../../../shared/frontend/ui';
import { useSession } from '../auth/session';

const ROLE_INFO: Record<MemberRole, string> = {
  owner: 'Everything, including publishing the salon and managing team access.',
  manager: 'Services, team, hours, leave, settings, analytics and all appointments.',
  staff: 'Calendar, clients and their own appointments. Read-only catalogue.',
};

export function AccessPage() {
  return (
    <RoleGate min="manager">
      <Access />
    </RoleGate>
  );
}

/** Role-based access control: who can sign in to this salon's dashboard and with which role. */
function Access() {
  const { salonId, can } = useDashboard();
  const { user } = useSession();
  const members = useApi<Member[]>(`/manage/salons/${salonId}/members`, { auth: true });
  const team = useApi<StaffMember[]>(`/manage/salons/${salonId}/staff`, { auth: true });
  const call = useApiClient();
  const toast = useToast();
  const [inviting, setInviting] = useState(false);
  const [form, setForm] = useState({ email: '', role: 'staff' as MemberRole, staffId: '' });
  const [error, setError] = useState('');

  async function invite() {
    setError('');
    try {
      const row = await call<Member>(`/manage/salons/${salonId}/members`, { method: 'POST', body: { ...form, staffId: form.staffId || null } });
      toast(row.status === 'active' ? 'Access granted' : 'Invitation saved — it activates when they first sign in with that email');
      setInviting(false);
      setForm({ email: '', role: 'staff', staffId: '' });
      members.reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function update(member: Member, patch: { role?: MemberRole; staffId?: string | null }) {
    try {
      await call(`/manage/salons/${salonId}/members/${member.id}`, { method: 'PATCH', body: patch });
      members.reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  async function remove(member: Member) {
    if (!confirm(`Remove dashboard access for ${member.email}?`)) return;
    try {
      await call(`/manage/salons/${salonId}/members/${member.id}`, { method: 'DELETE' });
      members.reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  return (
    <>
      <PageHeader eyebrow="Security" title="Team access" subtitle="Who can open this dashboard. Every request is checked against these roles on the server."
        actions={can('owner') && <Button onClick={() => setInviting(true)}><UserPlus className="size-4" />Add person</Button>} />
      <div className="mb-6 grid gap-3 md:grid-cols-3">
        {(Object.keys(ROLE_INFO) as MemberRole[]).map((r) => (
          <Card key={r} className="p-4"><p className="flex items-center gap-2 font-semibold capitalize"><ShieldCheck className="size-4 text-brand" />{r}</p><p className="mt-1 text-sm text-muted">{ROLE_INFO[r]}</p></Card>
        ))}
      </div>
      {members.error && <ErrorNote message={members.error} />}
      {members.loading && !members.data && <Spinner />}
      {members.data && (
        <Card className="divide-y divide-line">
          {members.data.map((m) => {
            const editable = can('owner') && m.role !== 'owner';
            return (
              <div key={m.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <Avatar name={m.fullName ?? m.email} size={36} color="#17131c" />
                <div className="min-w-48 flex-1">
                  <p className="font-medium">{m.fullName ?? m.email} {m.status === 'invited' && <Badge tone="warning">Invited</Badge>}</p>
                  <p className="text-xs text-muted">{m.email}{m.staffName && ` · linked to ${m.staffName}`}</p>
                </div>
                {editable ? (
                  <>
                    <Select value={m.staffId ?? ''} onChange={(e) => update(m, { staffId: e.target.value || null })} className="w-44" aria-label="Linked professional">
                      <option value="">Not a professional</option>
                      {team.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </Select>
                    <Select value={m.role} onChange={(e) => update(m, { role: e.target.value as MemberRole })} className="w-32" aria-label="Role">
                      <option value="manager">Manager</option><option value="staff">Staff</option>
                    </Select>
                    {m.email !== user?.email && <Button variant="ghost" size="sm" onClick={() => remove(m)} aria-label="Remove access"><Trash2 className="size-4" /></Button>}
                  </>
                ) : <Badge tone="brand" className="capitalize">{m.role}</Badge>}
              </div>
            );
          })}
        </Card>
      )}
      <Modal open={inviting} onClose={() => setInviting(false)} title="Give someone access"
        footer={<><Button variant="ghost" onClick={() => setInviting(false)}>Cancel</Button><Button onClick={invite} disabled={!form.email.includes('@')}>Add</Button></>}>
        <div className="space-y-4">
          <Field label="Google account email" hint="They sign in with Google using this address.">{(id) => <Input id={id} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoFocus />}</Field>
          <Field label="Role">{(id) => (
            <Select id={id} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as MemberRole })}>
              <option value="staff">Staff</option><option value="manager">Manager</option>
            </Select>
          )}</Field>
          <Field label="Link to a professional (optional)" hint="Staff linked to a professional see themselves first in the calendar and can only update their own appointments.">{(id) => (
            <Select id={id} value={form.staffId} onChange={(e) => setForm({ ...form, staffId: e.target.value })}>
              <option value="">None</option>
              {team.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          )}</Field>
          {error && <ErrorNote message={error} />}
        </div>
      </Modal>
    </>
  );
}
