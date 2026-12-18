import { useState } from 'react';
import { Visit } from '../../shared/frontend/types';
import { api, errorText } from '../../shared/frontend/api';
import { useSession } from './session';
export function Feedback({
  visit,
  owner,
  reload,
}: {
  visit: Visit;
  owner: boolean;
  reload: () => void;
}) {
  const { token } = useSession();
  const [text, set] = useState(''),
    [stars, rate] = useState(5),
    [error, fail] = useState('');
  const r = visit.review;
  return (
    <>
      {r && (
        <p>
          ★ {r.stars} · {r.comment}
          {r.reply && (
            <>
              <br />
              Salon reply · {r.reply}
            </>
          )}
        </p>
      )}
      {(owner ? r && !r.reply : !r) && (
        <form
          className="row"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api('/reviews/' + visit.id + (owner ? '/reply' : ''), {
                token,
                method: 'POST',
                body: owner ? { reply: text } : { comment: text, stars },
              });
              reload();
            } catch (e) {
              fail(errorText(e));
            }
          }}
        >
          {!owner && (
            <select aria-label="Stars" value={stars} onChange={(e) => rate(+e.target.value)}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option value={n} key={n}>
                  {n} ★
                </option>
              ))}
            </select>
          )}
          <input
            required
            minLength={2}
            maxLength={800}
            placeholder={owner ? 'Your reply' : 'Share your experience'}
            value={text}
            onChange={(e) => set(e.target.value)}
          />
          <button>{owner ? 'Reply' : 'Post review'}</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
