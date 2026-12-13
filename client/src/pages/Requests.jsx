import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg, rupees, shortDate } from '../api.js';
import { useAuth } from '../AuthContext.jsx';

const FILTERS = ['all', 'open', 'confirmed', 'completed', 'cancelled'];

export default function Requests() {
  const { user } = useAuth();
  const [filter, setFilter] = useState('all');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await api.get('/requests', { params: filter === 'all' ? {} : { status: filter } });
      setItems(res.data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  const toggleJoin = async (r) => {
    try {
      if (r.joined) await api.delete(`/requests/${r._id}/join`);
      else await api.post(`/requests/${r._id}/join`);
      load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <>
      <div className="row between">
        <h2>Requests in {user.society?.name}</h2>
        {user.role === 'resident' && <Link className="btn" to="/requests/new">Lodge a request</Link>}
      </div>

      {user.role === 'admin' && (
        <p className="note">
          Share this invite code with residents: <strong className="code">{user.society?.inviteCode}</strong>
        </p>
      )}

      <div className="tabs">
        {FILTERS.map((f) => (
          <button key={f} className={filter === f ? 'tab on' : 'tab'} onClick={() => setFilter(f)}>{f}</button>
        ))}
      </div>

      {error && <p className="error">{error}</p>}
      {loading ? (
        <p className="muted">Loading…</p>
      ) : items.length === 0 ? (
        <p className="muted">
          No {filter === 'all' ? '' : filter} requests yet.{' '}
          {user.role === 'resident' && (filter === 'all' || filter === 'open') && 'Lodge one and your neighbours can join it.'}
        </p>
      ) : (
        <ul className="list">
          {items.map((r) => (
            <li key={r._id} className="item">
              <div>
                <Link to={`/requests/${r._id}`} className="title">{r.service}</Link>
                <div className="muted small">
                  Lodged by {r.createdBy ? `${r.createdBy.name} (${r.createdBy.flat})` : 'a former resident'}{r.preferredDate && ` · wanted by ${shortDate(r.preferredDate)}`}
                </div>
              </div>
              <div className="item-side">
                <span className={`pill ${r.status}`}>{r.status}</span>
                <span className="count">{r.participantCount} {r.participantCount === 1 ? 'flat' : 'flats'}</span>
                {r.status === 'confirmed' && <span className="price">{rupees(r.finalPrice)} each</span>}
                {user.role === 'resident' && r.status === 'open' && r.flatJoined && !r.joined && <span className="muted small">Your flat is in</span>}
                {user.role === 'resident' && r.status === 'open' && (r.joined || !r.flatJoined) && (
                  <button className={r.joined ? 'btn ghost' : 'btn'} onClick={() => toggleJoin(r)}>{r.joined ? 'Leave' : 'Join'}</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
