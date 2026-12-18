'use client';
import { useEffect, useState } from 'react';
import { Flower2, ArrowLeft } from 'lucide-react';
import { useSession } from '../Bilal/frontend/session';
import { Login, Help, Explore } from '../Bilal/frontend/discover';
import { Cart, MyVisits } from '../Hashim/frontend/appointments';
import { Studio } from '../Shahab/frontend/studio';
import { Salon } from '../shared/model';
import { api, errorText } from '../shared/frontend/api';

import type { Visit } from '../shared/frontend/types';
export default function Home() {
  const [move, setMove] = useState<Visit>();
  const { identity, logout, loading, error } = useSession();
  const [shops, set] = useState<Salon[]>([]),
    [problem, fail] = useState(''),
    [ready, loaded] = useState(false),
    [login, promptLogin] = useState(false),
    [view, change] = useState('home');
  const profile = identity?.profile,
    owner = profile?.role === 'provider';
  function refresh() {
    api<Salon[]>('/salons')
      .then((x) => {
        set(x);
        fail('');
      })
      .catch((e) => fail(errorText(e)))
      .finally(() => loaded(true));
  }
  useEffect(() => {
    refresh();
    const pending = sessionStorage.getItem('bloom-salon');
    if (pending) {
      change(pending);
      sessionStorage.removeItem('bloom-salon');
    }
  }, []);
  function go(v: string, visit?: Visit) {
    setMove(visit);
    change(v);
    refresh();
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    if (profile) {
      promptLogin(false);
      if (profile.role === 'provider') go('studio');
    }
  }, [profile?.id]);
  const shop = shops.find((s) => s.id === view);
  return (
    <>
      <header>
        <nav>
          <button className="logo" onClick={() => go('home')}>
            <Flower2 />
            bloom
          </button>
          <button className="plain" onClick={() => go('home')}>
            Discover
          </button>
          {profile ? (
            <>
              <button className="plain" onClick={() => go(owner ? 'studio' : 'visits')}>
                {owner ? 'Studio' : 'My visits'}
              </button>
              <button
                className="outline"
                onClick={() => {
                  go('home');
                  void logout();
                }}
              >
                Sign out
              </button>
            </>
          ) : (
            <button disabled={loading} onClick={() => promptLogin(true)}>
              Sign in
            </button>
          )}
        </nav>
      </header>
      <main>
        {(problem || error) && (
          <p role="alert">
            {problem || error} <button onClick={refresh}>Retry</button>
          </p>
        )}
        {view !== 'home' && (
          <button className="plain back" onClick={() => go('home')}>
            <ArrowLeft size={17} /> All salons
          </button>
        )}
        {view === 'home' ? (
          <Explore shops={shops} ready={ready} open={go} login={() => promptLogin(true)} />
        ) : shop ? (
          <Cart
            move={move}
            key={shop.id}
            shop={shop}
            login={() => promptLogin(true)}
            done={() => go('visits')}
          />
        ) : owner && view === 'studio' ? (
          <Studio />
        ) : profile && view === 'visits' ? (
          <MyVisits open={go} />
        ) : null}
      </main>
      {(login || (identity && !profile)) && (
        <Login
          close={() => {
            promptLogin(false);
            if (identity && !profile) void logout();
          }}
        />
      )}
      <Help open={go} />
    </>
  );
}
