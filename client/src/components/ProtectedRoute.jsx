import { Navigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

// Redirects guests to login, blocks wrong roles, and holds unapproved residents on a waiting screen.
export default function ProtectedRoute({ children, roles }) {
  const { user, loading, refresh } = useAuth();

  if (loading) return <p className="muted">Loading…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;

  if (!user.approved) {
    return (
      <div className="panel narrow">
        <h2>Waiting for approval</h2>
        <p>
          Your request to join <strong>{user.society?.name}</strong> has been sent. The society admin needs to approve your
          account before you can see or lodge requests.
        </p>
        <button className="btn" onClick={() => refresh().catch(() => {})}>Check again</button>
      </div>
    );
  }
  return children;
}
