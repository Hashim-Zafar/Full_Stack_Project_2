import { useState, useEffect } from 'react';
import { Catalog, Staff, categories, money, localTime, time } from '../../shared/model';
import { StudioData, Visit } from '../../shared/frontend/types';
import { api, errorText } from '../../shared/frontend/api';
import { useSession } from '../../Bilal/frontend/session';
import { VisitCard } from '../../Hashim/frontend/appointments';

const worker = (): Staff => ({
  name: '',
  id: crypto.randomUUID(),
  skills: ['Hair'],
  hours: Array.from({ length: 7 }, () => ({ start: 600, end: 1080 })),
  leave: [],
});
const treatment = (): Catalog['services'][number] => ({
  id: crypto.randomUUID(),
  category: 'Hair',
  name: '',
  price: 1000,
  duration: 30,
});
const blank = (): Catalog => ({
  name: '',
  city: '',
  address: '',
  about: '',
  photo: '',
  services: [treatment()],
  team: [worker()],
});
const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function Clock({ value, edit }: { value: number; edit: (n: number) => void }) {
  return (
    <input
      type="time"
      required
      value={time(value)}
      onChange={(e) => {
        const [h, m] = e.target.value.split(':').map(Number);
        if (Number.isFinite(m)) edit(h * 60 + m);
      }}
    />
  );
}
function Editor({ shop, done }: { shop?: StudioData; done: (id: string) => void }) {
  const { token } = useSession();
  const [data, set] = useState(() => shop?.data ?? blank()),
    [error, fail] = useState(''),
    [saving, wait] = useState(false);
  function edit(fn: (d: Catalog) => void) {
    const next = structuredClone(data);
    fn(next);
    set(next);
  }
  async function save() {
    wait(true);
    fail('');
    try {
      const s = await api<StudioData>(shop ? '/studio/' + shop.id : '/studio', {
        method: shop ? 'PUT' : 'POST',
        token,
        body: { ...data, version: shop?.version },
      });
      done(s.id);
    } catch (e) {
      fail(errorText(e));
    } finally {
      wait(false);
    }
  }
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <section className="panel stack">
        <h3>Salon details</h3>
        {(['name', 'city', 'address', 'photo', 'about'] as const).map((k) => (
          <label key={k}>
            {k === 'photo' ? 'Cover photo URL (HTTPS, optional)' : k}
            <input
              value={data[k]}
              required={k !== 'about' && k !== 'photo'}
              onChange={(e) => edit((d) => (d[k] = e.target.value))}
            />
          </label>
        ))}
      </section>
      <section className="panel stack">
        <h3>Service menu</h3>
        {data.services.map((v, i) => (
          <div className="row entry" key={v.id}>
            <label>
              Treatment
              <input
                required
                value={v.name}
                onChange={(e) => edit((d) => (d.services[i].name = e.target.value))}
              />
            </label>
            <label>
              Category
              <select
                value={v.category}
                onChange={(e) =>
                  edit((d) => (d.services[i].category = e.target.value as typeof v.category))
                }
              >
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Minutes
              <input
                required
                type="number"
                min={5}
                max={480}
                value={v.duration}
                onChange={(e) => edit((d) => (d.services[i].duration = +e.target.value))}
              />
            </label>
            <label>
              PKR
              <input
                type="number"
                min={1}
                required
                value={v.price}
                onChange={(e) => edit((d) => (d.services[i].price = +e.target.value))}
              />
            </label>
            <button
              type="button"
              className="plain"
              disabled={data.services.length === 1}
              onClick={() => edit((d) => d.services.splice(i, 1))}
            >
              Remove
            </button>
          </div>
        ))}
        <button
          type="button"
          className="outline"
          onClick={() => edit((d) => d.services.push(treatment()))}
        >
          + Add service
        </button>
      </section>
      <h3>Team & hours</h3>
      {data.team.map((w, i) => {
        const change = (fn: (s: Staff) => void) => edit((d) => fn(d.team[i]));
        return (
          <details className="panel" key={w.id} open={!shop || !w.name || undefined}>
            <summary>
              {w.name || 'New specialist'} · {w.skills.join(', ')}
            </summary>
            <div className="stack">
              <label>
                Name
                <input
                  required
                  value={w.name}
                  onChange={(e) => change((s) => (s.name = e.target.value))}
                />
              </label>
              <strong>Specialties</strong>
              <div className="row">
                {categories.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={w.skills.includes(c) ? '' : 'outline'}
                    onClick={() =>
                      change(
                        (s) =>
                          (s.skills = s.skills.includes(c)
                            ? s.skills.filter((x) => x !== c)
                            : [...s.skills, c]),
                      )
                    }
                  >
                    {c}
                  </button>
                ))}
              </div>
              <strong>Weekly hours · PKT</strong>
              {w.hours.map((h, j) => (
                <div key={j} className="row">
                  <label className="weekday">
                    <input
                      type="checkbox"
                      checked={!!h}
                      onChange={() =>
                        change((s) => (s.hours[j] = h ? null : { start: 600, end: 1080 }))
                      }
                    />
                    {days[j]}
                  </label>
                  {h ? (
                    <>
                      <Clock value={h.start} edit={(n) => change((s) => (s.hours[j]!.start = n))} />{' '}
                      to <Clock value={h.end} edit={(n) => change((s) => (s.hours[j]!.end = n))} />
                    </>
                  ) : (
                    'Off'
                  )}
                </div>
              ))}
              <strong>Leave & breaks</strong>
              {w.leave.map((x, j) => (
                <div className="row" key={j}>
                  <input
                    type="date"
                    required
                    value={x.date}
                    onChange={(e) => change((s) => (s.leave[j].date = e.target.value))}
                  />
                  <label>
                    <input
                      type="checkbox"
                      checked={x.end === 1440}
                      onChange={() =>
                        change(
                          (s) =>
                            (s.leave[j] =
                              x.end === 1440
                                ? { date: x.date, start: 780, end: 840 }
                                : { date: x.date, start: 0, end: 1440 }),
                        )
                      }
                    />
                    Full day
                  </label>
                  {x.end !== 1440 && (
                    <>
                      <Clock value={x.start} edit={(n) => change((s) => (s.leave[j].start = n))} />{' '}
                      to <Clock value={x.end} edit={(n) => change((s) => (s.leave[j].end = n))} />
                    </>
                  )}
                  <button
                    className="plain"
                    type="button"
                    onClick={() => change((s) => s.leave.splice(j, 1))}
                  >
                    Delete
                  </button>
                </div>
              ))}
              <div className="between">
                <button
                  type="button"
                  className="outline"
                  onClick={() =>
                    change((s) => s.leave.push({ date: localTime().date, start: 0, end: 1440 }))
                  }
                >
                  + Time off
                </button>
                <button
                  type="button"
                  className="plain"
                  disabled={data.team.length === 1}
                  onClick={() => edit((d) => d.team.splice(i, 1))}
                >
                  Remove specialist
                </button>
              </div>
            </div>
          </details>
        );
      })}
      <button type="button" className="outline" onClick={() => edit((d) => d.team.push(worker()))}>
        + Add specialist
      </button>
      {error && <p role="alert">{error}</p>}
      <button disabled={saving}>{shop ? 'Save changes' : 'Publish salon'}</button>
    </form>
  );
}
function Clients({ visits }: { visits: Visit[] }) {
  const [q, set] = useState('');
  const clients = Array.from(new Set(visits.map((v) => v.customer)));
  return (
    <div className="stack">
      <input
        value={q}
        placeholder="Search by name or email"
        onChange={(e) => set(e.target.value)}
      />
      {clients.map((id) => {
        const history = visits.filter((v) => v.customer === id),
          c = history[0];
        if (!(c.name + ' ' + c.email).toLowerCase().includes(q.toLowerCase())) return null;
        return (
          <details className="panel" key={id}>
            <summary>
              {c.name} · {history.length} visits
            </summary>
            {c.email}
            {history.map((v) => (
              <p key={v.id}>
                {v.date} · {v.segments.map((x) => x.label).join(', ')} · {v.status}
              </p>
            ))}
          </details>
        );
      })}
    </div>
  );
}
export function Studio() {
  const { token } = useSession();
  const [shops, set] = useState<StudioData[]>([]),
    [id, pick] = useState(''),
    [tab, show] = useState('Bookings'),
    [date, filter] = useState(''),
    [error, fail] = useState(''),
    [ready, loaded] = useState(false);
  function reload() {
    api<StudioData[]>('/studio', { token })
      .then((x) => {
        set(x);
        loaded(true);
        fail('');
      })
      .catch((e) => fail(errorText(e)));
  }
  useEffect(reload, [token]);
  const shop = id === 'new' ? undefined : (shops.find((x) => x.id === id) ?? shops[0]);
  const visits = shop?.visits ?? [];
  const completed = visits.filter((x) => x.status === 'completed');
  return (
    <div className="narrow stack">
      <h2>Salon studio</h2>
      {error && <p role="alert">{error}</p>}
      <div className="row">
        <select
          aria-label="Salon"
          value={shop?.id ?? 'new'}
          onChange={(e) => {
            pick(e.target.value);
            show('Bookings');
            filter('');
          }}
        >
          {shops.map((s) => (
            <option key={s.id} value={s.id}>
              {s.data.name}
            </option>
          ))}
          <option value="new">+ Register a salon</option>
        </select>
      </div>
      {shop && (
        <>
          <div className="grid">
            {[
              ['Confirmed', visits.filter((x) => x.status === 'confirmed').length],
              ['Clients', new Set(visits.map((v) => v.customer)).size],
              [
                'Completed value',
                money(completed.flatMap((v) => v.segments).reduce((n, x) => n + x.price, 0)),
              ],
            ].map(([k, v]) => (
              <div className="panel" key={k}>
                <small>{k}</small>
                <h3>{v}</h3>
              </div>
            ))}
          </div>
          <div className="row">
            {['Bookings', 'Clients', 'Manage salon'].map((x) => (
              <button key={x} className={tab === x ? '' : 'outline'} onClick={() => show(x)}>
                {x}
              </button>
            ))}
          </div>
        </>
      )}
      {ready &&
        (!shop || tab === 'Manage salon' ? (
          <Editor
            key={shop?.id || 'new'}
            shop={shop}
            done={(key) => {
              pick(key);
              reload();
              show('Bookings');
            }}
          />
        ) : tab === 'Clients' ? (
          <Clients visits={visits} />
        ) : (
          <>
            <div className="row">
              <input type="date" value={date} onChange={(e) => filter(e.target.value)} />
              <button
                className="plain"
                onClick={() => {
                  filter('');
                  reload();
                }}
              >
                Refresh all
              </button>
            </div>
            {!visits.some((v) => !date || date === v.date) && <p>No appointments here yet.</p>}
            {visits
              .filter((v) => !date || v.date === date)
              .sort(
                (a, b) => b.date.localeCompare(a.date) || a.segments[0].start - b.segments[0].start,
              )
              .map((v) => (
                <VisitCard key={v.id} v={v} owner reload={reload} />
              ))}
          </>
        ))}
    </div>
  );
}
