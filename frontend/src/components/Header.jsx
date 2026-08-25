export default function Header({ user, onLogout, view, setView }) {
  return (
    <header className="app-header">
      <div className="app-header-brand">
        <span className="app-header-mark">🌾</span>
        <span className="app-header-name">Imbuto</span>
      </div>

      <nav className="app-header-nav">
        <button
          className={view === "forecast" ? "nav-link active" : "nav-link"}
          onClick={() => setView("forecast")}
        >
          Forecast
        </button>
        <button
          className={view === "history" ? "nav-link active" : "nav-link"}
          onClick={() => setView("history")}
        >
          History
        </button>
      </nav>

      <div className="app-header-user">
        <span className="user-name">{user.full_name}</span>
        <button className="btn-ghost" onClick={onLogout}>
          Log out
        </button>
      </div>
    </header>
  );
}
