import { useEffect, useState } from 'react';
import { Search, MapPin, Heart, Star, Sparkles, X, ArrowUpRight, Send } from 'lucide-react';
import { useSession } from './session';
import { categories, money, Salon } from '../../shared/model';
import { api, errorText } from '../../shared/frontend/api';
type Open = { open: (id: string) => void };
export function Login({ close }: { close: () => void }) {
  const { demo, demoLogin, googleLogin, googleReady, identity, register, error, loading } =
    useSession();
  const [name, set] = useState(identity?.name || '');
  useEffect(() => {
    set(identity?.name || '');
  }, [identity]);
  return (
    <div className="veil">
      <section role="dialog" aria-modal="true" aria-label="Sign in" className="panel stack login">
        <button aria-label="Close" className="plain right" onClick={close}>
          <X />
        </button>
        <small>{demo ? 'Lab demo' : 'Your account'}</small>
        <h2>{identity ? 'Choose your role' : 'Welcome to Bloom'}</h2>
        {identity ? (
          <>
            <input aria-label="Name" value={name} onChange={(e) => set(e.target.value)} />
            <button disabled={loading} onClick={() => register(name, 'customer')}>
              Customer
            </button>
            <button disabled={loading} onClick={() => register(name, 'provider')}>
              Salon owner
            </button>
          </>
        ) : demo ? (
          <>
            <button onClick={() => demoLogin('customer')}>Try as customer</button>
            <button className="outline" onClick={() => demoLogin('provider')}>
              Try as salon owner
            </button>
          </>
        ) : googleReady ? (
          <button onClick={googleLogin}>Continue with Google</button>
        ) : (
          <p>Google sign-in needs Supabase configuration.</p>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    </div>
  );
}
export function rating(s: Salon) {
  return s.reviews.length ? s.reviews.reduce((n, r) => n + r.stars, 0) / s.reviews.length : 0;
}
export function Photo({ shop }: { shop: Salon }) {
  const [failed, set] = useState(false);
  useEffect(() => set(false), [shop.photo]);
  return (
    <div className={'photo tone' + (shop.name.charCodeAt(0) % 5)}>
      {shop.photo && !failed ? (
        <img
          src={shop.photo}
          alt={shop.name}
          referrerPolicy="no-referrer"
          onError={() => set(true)}
        />
      ) : (
        <div className="cover">
          <svg viewBox="0 0 300 200" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => (
              <ellipse
                key={i}
                cx="100"
                cy="100"
                rx="90"
                ry={18 + shop.name.length}
                transform={'rotate(' + 30 * i + ' 150 100)'}
              />
            ))}
          </svg>
          <div>
            {shop.name}
            <small>{shop.city}</small>
          </div>
        </div>
      )}
    </div>
  );
}
export function Explore({
  shops,
  ready,
  open,
  login,
}: Open & { shops: Salon[]; ready: boolean; login: () => void }) {
  const [q, query] = useState(''),
    [city, place] = useState(''),
    [cat, category] = useState(''),
    [saved, save] = useState<string[]>([]),
    [only, filter] = useState(false),
    [sort, order] = useState('Recommended'),
    [issue, fail] = useState('');
  const { token } = useSession();
  useEffect(() => {
    let alive = true;
    save([]);
    if (token)
      api<string[]>('/favorites', { token })
        .then((x) => {
          if (alive) save(x);
        })
        .catch((e) => fail(errorText(e)));
    return () => {
      alive = false;
    };
  }, [token]);
  async function heart(id: string) {
    if (!token) return login();
    const exists = saved.includes(id);
    try {
      await api('/favorites/' + id, { token, method: exists ? 'DELETE' : 'POST' });
      save((prev) => (exists ? prev.filter((x) => x !== id) : [...prev, id]));
    } catch (e) {
      fail(errorText(e));
    }
  }
  const price = (s: Salon) =>
    Math.min(...s.services.filter((v) => !cat || v.category === cat).map((v) => v.price));
  const shown = shops
    .filter(
      (s) =>
        (!only || saved.includes(s.id)) &&
        (!city || s.city === city) &&
        isFinite(price(s)) &&
        [
          s.name,
          s.address,
          s.city,
          ...s.services.flatMap((v) => [v.name, v.category]),
          ...s.team.map((t) => t.name),
        ]
          .join(' ')
          .toLowerCase()
          .includes(q.toLowerCase().trim()),
    )
    .sort((a, b) =>
      sort === 'Lowest price'
        ? price(a) - price(b)
        : rating(b) - rating(a) || b.reviews.length - a.reviews.length,
    );
  return (
    <>
      <section className="hero">
        <small>BEAUTY & WELLNESS • PAKISTAN</small>
        <h1>
          A little time <em>for you.</em>
        </h1>
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            document.getElementById('results')?.scrollIntoView({ behavior: 'smooth' });
          }}
        >
          <label>
            <Search />
            <input
              aria-label="Search"
              placeholder="Treatment, salon or specialist"
              value={q}
              onChange={(e) => query(e.target.value)}
            />
          </label>
          <label>
            <MapPin />
            <select aria-label="City" value={city} onChange={(e) => place(e.target.value)}>
              <option value="">All cities</option>
              {[...new Set(shops.map((x) => x.city))].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <button>
            Search <ArrowUpRight size={18} />
          </button>
        </form>
      </section>
      <div className="row categories">
        {['', ...categories].map((c) => (
          <button className={cat === c ? '' : 'outline'} key={c} onClick={() => category(c)}>
            {c || 'All services'}
          </button>
        ))}
        <button className={only ? '' : 'outline'} onClick={() => (token ? filter(!only) : login())}>
          <Heart size={16} /> Saved
        </button>
      </div>
      <div className="between" id="results">
        <h2>{only ? 'Saved salons' : cat || city || q ? 'Your matches' : 'Explore salons'}</h2>
        <select aria-label="Sort by" value={sort} onChange={(e) => order(e.target.value)}>
          <option>Recommended</option>
          <option>Lowest price</option>
        </select>
      </div>
      {issue && <p role="alert">{issue}</p>}
      {!shown.length && (
        <p>{ready ? 'No salons match. Try a different treatment or city.' : 'Finding salons…'}</p>
      )}
      <div className="grid">
        {shown.map((s) => (
          <article key={s.id}>
            <button className="tile" onClick={() => open(s.id)}>
              <Photo shop={s} />
              <div className="between">
                <h3>{s.name}</h3>
                <b>
                  <Star size={14} fill="currentColor" /> {rating(s).toFixed(1)} ({s.reviews.length})
                </b>
              </div>
              <p>
                {s.address} · {s.city}
              </p>
              <div className="between">
                <span>
                  {[...new Set(s.services.map((v) => v.category))].slice(0, 3).join(' · ')}
                </span>
                <strong>From {money(price(s))}</strong>
              </div>
            </button>
            <button
              className="heart"
              aria-label={'Save ' + s.name}
              aria-pressed={saved.includes(s.id)}
              onClick={() => heart(s.id)}
            >
              <Heart size={19} fill={saved.includes(s.id) ? 'currentColor' : 'none'} />
            </button>
          </article>
        ))}
      </div>
    </>
  );
}
type Answer = { answer: string; matches?: { salon: string; label: string }[] };
export function Help({ open }: Open) {
  const [show, toggle] = useState(false),
    [q, set] = useState(''),
    [log, add] = useState<Answer[]>([]),
    [busy, wait] = useState(false);
  const { token } = useSession();
  async function ask(question: string) {
    wait(true);
    set('');
    try {
      const answer = await api<Answer>(token ? '/assistant' : '/help', {
        token,
        method: 'POST',
        body: { question },
      });
      add((l) => [{ answer: question }, answer, ...l].slice(0, 8));
    } catch (e) {
      add([{ answer: errorText(e) }]);
    } finally {
      wait(false);
    }
  }
  return (
    <aside>
      {show && (
        <section className="stack panel">
          <h3>Bloom guide</h3>
          <div className="row">
            {['How do I book?', 'Cancel a booking', 'Find hair under 3000', 'List my salon'].map(
              (x) => (
                <button disabled={busy} key={x} className="outline" onClick={() => ask(x)}>
                  {x}
                </button>
              ),
            )}
          </div>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              ask(q);
            }}
          >
            <input
              required
              maxLength={160}
              placeholder="Ask about Bloom…"
              value={q}
              onChange={(e) => set(e.target.value)}
            />
            <button disabled={busy} aria-label="Send">
              <Send size={17} />
            </button>
          </form>
          {busy
            ? 'Looking…'
            : log.map((x, i) => (
                <div key={i}>
                  <p>{x.answer}</p>
                  {x.matches?.map((m) => (
                    <button
                      key={m.label}
                      className="plain"
                      onClick={() => {
                        open(m.salon);
                        toggle(false);
                      }}
                    >
                      {m.label} ↗
                    </button>
                  ))}
                </div>
              ))}
        </section>
      )}
      <button className="right" onClick={() => toggle(!show)}>
        {show ? <X /> : <Sparkles size={18} />} {show ? 'Close' : 'Ask Bloom'}
      </button>
    </aside>
  );
}
