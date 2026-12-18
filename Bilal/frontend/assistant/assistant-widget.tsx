'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Bot, MessageCircle, Send, ShieldCheck, Star, X } from 'lucide-react';
import { apiRequest, errorMessage } from '../../../shared/frontend/api';
import { money } from '../../../shared/frontend/format';
import { cx } from '../../../shared/frontend/ui';

type Message = { role: 'user' | 'assistant'; content: string; salons?: Suggestion[]; blocked?: boolean };
type Suggestion = { slug: string; name: string; city: string; area: string; ratingAverage: number; ratingCount: number; minPrice: number };
type Reply = { reply: string; mode: 'ai' | 'offline'; guardrail: 'passed' | 'injection' | 'out_of_scope' | 'output_blocked'; salons: Suggestion[] };

const STARTERS = ['Best nail salon in Lahore?', 'Barber in Islamabad', 'How do I cancel a booking?', 'How do I list my salon?'];
const GREETING: Message = { role: 'assistant', content: "Hi, I'm Velo 👋 I can find salons, compare prices and explain booking, cancelling and the waitlist. What are you looking for?" };

/** Floating chat assistant. Only the last 12 turns are sent; the server applies all guardrails. */
export function AssistantWidget() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<Reply['mode'] | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);
  if (path.startsWith('/dashboard')) return null;

  async function send(text: string) {
    const content = text.trim().slice(0, 1000);
    if (!content || busy) return;
    const next = [...messages, { role: 'user' as const, content }];
    setMessages(next);
    setInput('');
    setBusy(true);
    try {
      const history = next.filter((m) => m !== GREETING).slice(-12).map(({ role, content: c }) => ({ role, content: c }));
      const reply = await apiRequest<Reply>('/assistant/chat', { method: 'POST', body: { messages: history } });
      setMode(reply.mode);
      setMessages((m) => [...m, { role: 'assistant', content: reply.reply, salons: reply.salons, blocked: reply.guardrail !== 'passed' }]);
    } catch (e) {
      setMessages((m) => [...m, { role: 'assistant', content: errorMessage(e), blocked: true }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close assistant' : 'Open assistant'}
        className="fixed bottom-5 right-5 z-40 grid size-14 place-items-center rounded-full bg-ink text-white shadow-[var(--shadow-lift)] transition hover:scale-105">
        {open ? <X className="size-6" /> : <MessageCircle className="size-6" />}
      </button>

      {open && (
        <div className="fixed bottom-24 right-5 z-40 flex h-[min(600px,calc(100vh-8rem))] w-[min(400px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-[var(--shadow-lift)] animate-slide-up">
          <div className="flex items-center gap-3 border-b border-line bg-ink px-5 py-4 text-white">
            <span className="grid size-9 place-items-center rounded-full bg-white/15"><Bot className="size-5" /></span>
            <div className="flex-1">
              <p className="font-semibold leading-tight">Velo assistant</p>
              <p className="flex items-center gap-1 text-xs text-white/60"><ShieldCheck className="size-3" />Velora topics only{mode === 'offline' && ' · offline mode'}</p>
            </div>
          </div>

          <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((m, i) => (
              <div key={i} className={cx('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div className={cx('max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-sm', m.role === 'user' ? 'bg-ink text-white' : m.blocked ? 'border border-amber-200 bg-amber-50' : 'bg-sand')}>
                  {m.content}
                  {m.salons?.map((s) => (
                    <Link key={s.slug} href={`/salons/${s.slug}`} onClick={() => setOpen(false)} className="mt-2 block rounded-xl border border-line bg-white p-3 text-ink hover:border-ink/30">
                      <span className="block font-medium">{s.name}</span>
                      <span className="flex items-center gap-1 text-xs text-muted"><Star className="size-3 fill-amber-400 text-amber-400" />{s.ratingAverage} · {s.area}, {s.city} · from {money(s.minPrice)}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
            {busy && <div className="flex gap-1 px-2">{[0, 1, 2].map((i) => <span key={i} className="size-2 animate-bounce rounded-full bg-muted/50" style={{ animationDelay: `${i * 120}ms` }} />)}</div>}
            {messages.length === 1 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {STARTERS.map((s) => <button key={s} onClick={() => void send(s)} className="rounded-full border border-line px-3 py-1.5 text-xs hover:border-ink/40">{s}</button>)}
              </div>
            )}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="flex items-center gap-2 border-t border-line p-3">
            <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={1000} placeholder="Ask about salons or bookings…" className="flex-1 rounded-full bg-sand px-4 py-2.5 text-sm outline-none" />
            <button type="submit" disabled={!input.trim() || busy} className="grid size-10 place-items-center rounded-full bg-ink text-white disabled:opacity-40" aria-label="Send"><Send className="size-4" /></button>
          </form>
        </div>
      )}
    </>
  );
}
