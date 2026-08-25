import { useEffect, useState } from "react";
import { api } from "./api";
import AuthScreen from "./components/AuthScreen";
import Header from "./components/Header";
import PredictionForm from "./components/PredictionForm";
import ResultPanel from "./components/ResultPanel";
import HistoryPanel from "./components/HistoryPanel";
import "./app.css";

const TOKEN_KEY = "imbuto_token";

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [metadata, setMetadata] = useState(null);
  const [view, setView] = useState("forecast");

  const [result, setResult] = useState(null);
  const [lastCrop, setLastCrop] = useState(null);
  const [predicting, setPredicting] = useState(false);
  const [predictError, setPredictError] = useState("");
  const [submittedSnapshot, setSubmittedSnapshot] = useState(null);
  const [liveSnapshot, setLiveSnapshot] = useState(null);

  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Restore session on load
  useEffect(() => {
    if (!token) {
      setAuthChecked(true);
      return;
    }
    api
      .me(token)
      .then(setUser)
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
      })
      .finally(() => setAuthChecked(true));
  }, [token]);

  // Load form metadata once authenticated
  useEffect(() => {
    if (user) {
      api.metadata().then(setMetadata).catch(console.error);
    }
  }, [user]);

  useEffect(() => {
    if (view === "history" && user) {
      setHistoryLoading(true);
      api
        .history(token)
        .then(setHistory)
        .catch(console.error)
        .finally(() => setHistoryLoading(false));
    }
  }, [view, user, token]);

  function handleAuthenticated({ access_token, user }) {
    localStorage.setItem(TOKEN_KEY, access_token);
    setToken(access_token);
    setUser(user);
  }

  function handleLogout() {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setResult(null);
  }

  async function handleForecast(formValues) {
    setPredicting(true);
    setPredictError("");
    try {
      const res = await api.predict(formValues, token);
      setResult(res);
      setLastCrop(formValues.Crop);
      setSubmittedSnapshot(JSON.stringify(formValues));
    } catch (err) {
      setPredictError(err.message);
      setResult(null);
    } finally {
      setPredicting(false);
    }
  }

  // Fires on every keystroke/field change in the form (even before the
  // first submit), so we can tell whether the currently displayed result
  // still matches what's in the form.
  function handleFormChange(formValues) {
    setLiveSnapshot(JSON.stringify(formValues));
  }

  const isStale =
    !!result && submittedSnapshot !== null && liveSnapshot !== null && liveSnapshot !== submittedSnapshot;

  if (!authChecked) {
    return <div className="loading-screen">Loading…</div>;
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="app-shell">
      <Header user={user} onLogout={handleLogout} view={view} setView={setView} />

      <main className="app-main">
        {view === "forecast" && (
          <>
            {!metadata ? (
              <p className="loading-screen">Loading field data…</p>
            ) : (
              <div className="forecast-grid">
                <PredictionForm
                  metadata={metadata}
                  onSubmit={handleForecast}
                  onChange={handleFormChange}
                  submitting={predicting}
                />
                <div className="forecast-sticky">
                  <ResultPanel
                    result={result}
                    crop={lastCrop}
                    yieldRange={lastCrop ? metadata.yield_ranges[lastCrop] : null}
                    loading={predicting}
                    error={predictError}
                    stale={isStale}
                  />
                </div>
              </div>
            )}
          </>
        )}

        {view === "history" && (
          <div className="history-page">
            <h2 className="page-heading">Your forecast history</h2>
            <HistoryPanel history={history} loading={historyLoading} />
          </div>
        )}
      </main>
    </div>
  );
}
