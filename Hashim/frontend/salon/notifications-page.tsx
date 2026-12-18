'use client';
import { useState } from 'react';
import { Bell, Eye } from 'lucide-react';
import { RoleGate, useDashboard } from '../../../Shahab/frontend/dashboard/dashboard-shell';
import { errorMessage } from '../../../shared/frontend/api';
import { dateTime } from '../../../shared/frontend/format';
import { useApi, useApiClient } from '../../../shared/frontend/use-api';
import type { OutboxRow } from '../../../shared/frontend/types';
import { Badge, Button, Card, EmptyState, ErrorNote, Modal, PageHeader, Spinner } from '../../../shared/frontend/ui';

const TONE = { pending: 'warning', processing: 'info', sent: 'success', dead: 'danger' } as const;

export function NotificationsPage() {
  return (
    <RoleGate min="manager">
      <Notifications />
    </RoleGate>
  );
}

/** Delivery log of the transactional outbox (confirmations, reminders, cancellations, waitlist). */
function Notifications() {
  const { salonId, salon } = useDashboard();
  const { data, error, loading, reload } = useApi<OutboxRow[]>(`/manage/salons/${salonId}/notifications`, { auth: true });
  const call = useApiClient();
  const [preview, setPreview] = useState<{ subject: string; html: string } | null>(null);

  async function open(row: OutboxRow) {
    try {
      // Rendered in a sandboxed iframe (no scripts), exactly as the client receives it.
      const { html } = await call<{ html: string }>(`/manage/salons/${salonId}/notifications/${row.id}/preview`);
      setPreview({ subject: row.subject, html });
    } catch (e) {
      setPreview({ subject: row.subject, html: `<p>${errorMessage(e)}</p>` });
    }
  }

  return (
    <>
      <PageHeader eyebrow="Notifications" title="Email log" subtitle="Every email is written to an outbox in the same transaction as the booking change, then delivered by a background worker with retries."
        actions={<Button variant="secondary" onClick={reload}>Refresh</Button>} />
      {error && <ErrorNote message={error} />}
      {loading && !data && <Spinner />}
      {data?.length === 0 && <EmptyState icon={<Bell className="size-5" />} title="No emails yet">Confirmation, reminder and cancellation emails will appear here.</EmptyState>}
      {data && data.length > 0 && (
        <Card className="divide-y divide-line">
          {data.map((n) => (
            <div key={n.id} className="flex flex-wrap items-center gap-4 px-5 py-3 text-sm">
              <Badge tone={TONE[n.status]}>{n.status}</Badge>
              <div className="min-w-52 flex-1">
                <p className="font-medium">{n.subject}</p>
                <p className="text-xs text-muted">to {n.recipient} · {n.topic}{n.provider && ` · via ${n.provider}`}{n.attempts > 1 && ` · ${n.attempts} attempts`}</p>
                {n.lastError && <p className="text-xs text-danger">{n.lastError}</p>}
              </div>
              <span className="text-xs text-muted">{dateTime(n.sentAt ?? n.createdAt, salon.timezone)}</span>
              <Button variant="ghost" size="sm" onClick={() => void open(n)} aria-label="Preview"><Eye className="size-4" /></Button>
            </div>
          ))}
        </Card>
      )}
      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title={preview?.subject ?? ''} wide>
        {preview && <iframe title="Email preview" sandbox="" srcDoc={preview.html} className="h-[60vh] w-full rounded-xl border border-line" />}
      </Modal>
    </>
  );
}
