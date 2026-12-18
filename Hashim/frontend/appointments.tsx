import { useEffect, useState } from 'react';
import { Plus, Check } from 'lucide-react';
import { Salon, Item, money, time, localTime } from '../../shared/model';
import { api, errorText } from '../../shared/frontend/api';
import { Visit } from '../../shared/frontend/types';
import { useSession } from '../../Bilal/frontend/session';
import { Photo, rating } from '../../Bilal/frontend/discover';
import { Feedback } from '../../Bilal/frontend/reviews';

export function Cart({
  shop,
  login,
  done,
  move,
}: {
  move?: Visit;
  shop: Salon;
  login: () => void;
  done: () => void;
}) {
  const { identity, token, demo } = useSession();
  const [items, update] = useState<Item[]>(
      () =>
        move?.segments.flatMap(({ staff, service }) => {
          const v = shop.services.find((s) => s.id === service);
          if (!v) return [];
          const specialists = shop.team.filter((t) => t.skills.includes(v.category));
          return [
            { service, staff: specialists.find((t) => t.id === staff)?.id ?? specialists[0].id },
          ];
        }) ?? [],
    ),
    [date, pick] = useState(localTime(Date.now() + 86400000).date),
    [slots, load] = useState<number[] | null>(null),
    [start, choose] = useState<number | null>(null),
    [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [retry, refresh] = useState(0);
  useEffect(() => {
    const raw = sessionStorage.getItem('bloom-cart');
    if (!raw) return;
    sessionStorage.removeItem('bloom-cart');
    try {
      const draft = JSON.parse(raw);
      if (
        draft.id === shop.id &&
        draft.version === shop.version &&
        Array.isArray(draft.items) &&
        draft.items.every(
          (x: Item) =>
            shop.services.some((s) => s.id === x.service) &&
            shop.team.some((t) => t.id === x.staff),
        )
      ) {
        update(draft.items);
        pick(draft.date);
      }
    } catch {
      /* An expired or invalid draft is discarded. */
    }
  }, [shop.id, shop.version]);
  const team = (v: Salon['services'][number]) =>
    shop.team.filter((t) => t.skills.includes(v.category));
  const services = items.map((i) => shop.services.find((x) => x.id === i.service)!);
  useEffect(() => {
    let live = true;
    choose(null);
    load(null);
    fail('');
    if (date && items.length)
      api<number[]>(move ? '/appointments/move-slots' : '/appointments/slots', {
        token: move ? token : null,
        method: 'POST',
        body: { move: move?.id, salon: shop.id, date, items },
      })
        .then((x) => {
          if (live) load(x);
        })
        .catch((e) => {
          if (live) fail(errorText(e));
        });
    return () => {
      live = false;
    };
  }, [items, date, shop.id, retry, move?.id]);
  async function book() {
    if (!identity?.profile) {
      if (!demo) {
        sessionStorage.setItem('bloom-salon', shop.id);
        sessionStorage.setItem(
          'bloom-cart',
          JSON.stringify({ id: shop.id, version: shop.version, items, date }),
        );
      }
      return login();
    }
    wait(true);
    try {
      await api('/appointments', {
        token,
        method: 'POST',
        body: { move: move?.id, salon: shop.id, date, items, start, version: shop.version },
      });
      done();
    } catch (e) {
      fail(errorText(e));
      choose(null);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="split">
      <div className="stack">
        <Photo shop={shop} />
        <div>
          <small>
            ★ {rating(shop).toFixed(1)} · {shop.reviews.length} reviews
          </small>
          <h2>{shop.name}</h2>
          <p>
            {shop.address}, {shop.city}
          </p>
          <p>{shop.about}</p>
        </div>
        <h3>Treatments</h3>
        {shop.services.map((v) => {
          const selected = items.some((i) => i.service === v.id);
          return (
            <button
              className={'treatment between ' + (selected ? 'active' : '')}
              key={v.id}
              disabled={!selected && items.length >= 10}
              onClick={() =>
                update(
                  selected
                    ? items.filter((i) => i.service !== v.id)
                    : [...items, { service: v.id, staff: team(v)[0].id }],
                )
              }
            >
              <div>
                {v.name}
                <p>
                  {v.category} · {v.duration} min
                </p>
              </div>
              <span className="row">
                {money(v.price)} {selected ? <Check /> : <Plus />}
              </span>
            </button>
          );
        })}
        <h3>Meet the team</h3>
        <div className="row">
          {shop.team.map((t) => (
            <div className="panel" key={t.id}>
              <strong>{t.name}</strong>
              <p>{t.skills.join(' · ')}</p>
            </div>
          ))}
        </div>
        <h3>Verified reviews</h3>
        {!shop.reviews.length
          ? 'No reviews yet.'
          : shop.reviews.map((r, i) => (
              <div className="panel" key={i}>
                <strong>
                  {r.name} · ★ {r.stars}
                </strong>
                <p>{r.comment}</p>
                {r.reply && <p>Salon reply · {r.reply}</p>}
              </div>
            ))}
      </div>
      <section className="panel stack sticky">
        <h3>{move ? 'Reschedule visit' : 'Your appointment'}</h3>
        {move && (
          <p>
            Your visit on {move.date} stays reserved until you confirm. Check the updated menu and
            prices.
          </p>
        )}
        {!items.length ? (
          <p>
            Add a treatment to get started. Services run one after another in the order you select
            them.
          </p>
        ) : (
          <>
            {services.map((v, i) => (
              <label key={v.id}>
                {v.name} · {v.duration} min
                <select
                  aria-label={v.name + ' specialist'}
                  value={items[i].staff}
                  onChange={(e) =>
                    update(items.map((x, j) => (i === j ? { ...x, staff: e.target.value } : x)))
                  }
                >
                  {team(v).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              Visit date · Pakistan time
              <input
                type="date"
                value={date}
                min={localTime().date}
                max={localTime(Date.now() + 90 * 86400000).date}
                onChange={(e) => pick(e.target.value)}
              />
            </label>
            <div className="row times">
              {slots
                ? slots.length
                  ? slots.map((x) => (
                      <button
                        className={x === start ? '' : 'outline'}
                        key={x}
                        onClick={() => choose(x)}
                      >
                        {time(x)}
                      </button>
                    ))
                  : 'No times available. Try a different day or specialist.'
                : date && !error
                  ? 'Checking availability…'
                  : ''}
            </div>
            {error && (
              <p role="alert">
                {error} <button onClick={() => refresh(retry + 1)}>Check times</button>
              </p>
            )}
            <div className="between">
              <strong>{services.reduce((n, v) => n + v.duration, 0)} min</strong>
              <strong>{money(services.reduce((n, v) => n + v.price, 0))}</strong>
            </div>
            {identity?.profile?.role === 'provider' ? (
              <p>Use a customer account to book.</p>
            ) : (
              <button disabled={busy || start === null} onClick={book}>
                {identity?.profile
                  ? move
                    ? 'Confirm new time'
                    : 'Confirm booking'
                  : 'Sign in to book'}
              </button>
            )}
            <p>Pay at the salon</p>
          </>
        )}
      </section>
    </div>
  );
}
export function VisitCard({
  v,
  reload,
  owner = false,
  open,
}: {
  v: Visit;
  reload: () => void;
  owner?: boolean;
  open?: (id: string, move?: Visit) => void;
}) {
  const { token } = useSession();
  const [reason, set] = useState(''),
    [show, toggle] = useState(false),
    [error, fail] = useState('');
  const now = localTime(),
    ended = v.date < now.date || (v.date === now.date && v.segments.at(-1)!.end <= now.minute);
  async function change(status: string) {
    try {
      await api('/appointments/' + v.id + '/status', {
        method: 'POST',
        body: { status, reason },
        token,
      });
      reload();
    } catch (e) {
      fail(errorText(e));
    }
  }
  return (
    <section className="stack panel">
      <div className="between">
        <h3>{owner ? v.name : v.title}</h3>
        <small>{v.status}</small>
      </div>
      <strong>
        {v.date} · {time(v.segments[0].start)} – {time(v.segments.at(-1)!.end)} PKT ·{' '}
        {money(v.segments.reduce((n, x) => n + x.price, 0))}
      </strong>
      <div>
        {owner ? v.email : v.location}
        {v.segments.map((x, i) => (
          <p key={i}>
            {time(x.start)} · {x.label} with {x.technician}
          </p>
        ))}
      </div>
      {v.reason && <p>Cancellation · {v.reason}</p>}
      {v.status === 'confirmed' &&
        !ended &&
        (!show ? (
          <button className="outline" onClick={() => toggle(true)}>
            Cancel appointment
          </button>
        ) : (
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              void change('cancelled');
            }}
          >
            <input
              placeholder="Cancellation reason"
              value={reason}
              required
              minLength={2}
              maxLength={300}
              onChange={(e) => set(e.target.value)}
            />
            <button>Confirm cancellation</button>
            <button className="plain" type="button" onClick={() => toggle(false)}>
              Keep visit
            </button>
          </form>
        ))}
      {v.status === 'confirmed' && ended && owner && (
        <button onClick={() => change('completed')}>Mark completed</button>
      )}
      {v.status === 'completed' && <Feedback owner={owner} visit={v} reload={reload} />}
      {open &&
        v.status === 'confirmed' &&
        (v.date > now.date || (v.date === now.date && v.segments[0].start > now.minute)) && (
          <button onClick={() => open(v.salon, v)}>Reschedule</button>
        )}
      {open && (
        <button className="plain" onClick={() => open(v.salon)}>
          Visit salon ↗
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
export function MyVisits({ open }: { open: (id: string, move?: Visit) => void }) {
  const { token } = useSession();
  const [rows, set] = useState<Visit[]>([]),
    [error, fail] = useState('');
  function reload() {
    api<Visit[]>('/appointments', { token })
      .then(set)
      .catch((e) => fail(errorText(e)));
  }
  useEffect(reload, [token]);
  return (
    <div className="stack narrow">
      <h2>My visits</h2>
      {error || (!rows.length && 'No visits yet.')}
      {rows.map((v) => (
        <VisitCard key={v.id} v={v} reload={reload} open={open} />
      ))}
    </div>
  );
}
