import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const signOut = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="nav">
      <Link to="/" className="brand">FlatPool</Link>
      {user && (
        <nav className="nav-links">
          <NavLink to="/" end>Requests</NavLink>
          {user.role === 'admin' && <NavLink to="/residents">Residents</NavLink>}
        </nav>
      )}
      <div className="nav-right">
        {user ? (
          <>
            <span className="who">
              {user.society?.name} · {user.name}{user.role === 'admin' ? ' (admin)' : user.flat ? ` (${user.flat})` : ''}
            </span>
            <button className="btn ghost" onClick={signOut}>Log out</button>
          </>
        ) : (
          <>
            <NavLink to="/login">Log in</NavLink>
            <NavLink to="/register">Sign up</NavLink>
          </>
        )}
      </div>
    </header>
  );
}
