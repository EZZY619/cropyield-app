# Imbuto — Rwanda Crop Yield Prediction System

A machine-learning decision-support system that predicts crop yield (tons/ha)
from soil, climate and location data, and surfaces smart-farming
recommendations to support planting decisions in Rwanda.

This implements Objective iv from the project ("design and implement a user
interface that generates and presents crop-yield predictions from the
selected model") on top of the model trained in
`crop_yield_rwanda_ml_pipeline.ipynb`.

## Architecture

```
┌─────────────────┐        HTTPS/JSON        ┌──────────────────────┐
│  React frontend  │ ───────────────────────▶ │   FastAPI backend     │
│  (Vite, port 5173)│ ◀─────────────────────── │   (port 8000)          │
└─────────────────┘                           │                        │
                                               │  • JWT auth            │
                                               │  • /predict            │
                                               │  • saved model         │
                                               │    (Gradient Boosting) │
                                               │  • SHAP explanations   │
                                               │  • SQLite (users +     │
                                               │    prediction history) │
                                               └──────────────────────┘
```

**Why these choices:**
- **FastAPI** — async, automatic OpenAPI docs at `/docs`, strong typing via Pydantic that matches the exact feature schema the model was trained on.
- **JWT auth** — lightweight, no server-side session state, standard approach for an API consumed by a separate frontend.
- **SQLite** — zero external setup for a student/demo deployment; swap `DATABASE_URL` for Postgres in production without changing any other code (see `backend/app/database.py`).
- **SHAP (TreeExplainer)** — the model's `feature_importances_` is a single *global* ranking that doesn't change per input. SHAP gives a *local*, signed explanation per prediction ("this specific forecast went up because of X, down because of Y"), which is what a decision-support tool actually needs.

## What's implemented vs. out of scope

| In scope (this build) | Out of scope (documented as future work) |
|---|---|
| Account registration & login (JWT) | Role-based access / admin panel |
| Enter farm, crop, climate & soil data | Dataset management UI |
| Yield prediction from the trained model | Retraining models from the UI |
| Per-prediction SHAP explanations | Audit logs |
| Rule-based smart-farming recommendations | Scenario analysis / "what-if" comparisons |
| Forecast history per user | Report export (PDF) |

This split keeps the delivered system tightly matched to the stated
objectives while leaving room to note the fuller system vision (see the use
case diagram) as future work in your report.

## Project structure

```
cropyield-app/
├── backend/
│   ├── app/
│   │   ├── main.py          FastAPI app & routes
│   │   ├── auth.py          Password hashing (bcrypt) + JWT
│   │   ├── database.py      SQLAlchemy engine/session
│   │   ├── models.py        User, PredictionRecord ORM models
│   │   ├── schemas.py       Pydantic request/response schemas
│   │   ├── ml.py            Model loading, prediction, SHAP, recommendations
│   │   ├── crop_yield_best_model.joblib   Trained pipeline (from the notebook)
│   │   └── crop_yield_rwanda.csv          Reference data (for form ranges/history)
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── App.jsx                Root component, auth state, routing
    │   ├── api.js                 Fetch wrapper for the backend
    │   ├── index.css, app.css     Design tokens & styles
    │   └── components/
    │       ├── AuthScreen.jsx
    │       ├── Header.jsx
    │       ├── PredictionForm.jsx
    │       ├── ResultPanel.jsx    Gauge + SHAP factors + recommendations
    │       └── HistoryPanel.jsx
    ├── index.html
    └── package.json
```

## Running it locally

### 1. Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API runs at `http://localhost:8000`. Interactive docs (Swagger UI) are
automatically available at `http://localhost:8000/docs` — useful for testing
endpoints directly.

On first run it creates `app/cropyield.db` (SQLite) automatically.

**Environment variables (optional):**
- `SECRET_KEY` — JWT signing secret. **Set this to a random value in any real deployment** (the default is dev-only).
- `DATABASE_URL` — defaults to SQLite; set to a Postgres URL for production.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

The app runs at `http://localhost:5173`.

The frontend reads the backend URL from `frontend/.env`:
```
VITE_API_URL=http://localhost:8000
```
Update this if you deploy the backend elsewhere.

### 3. Using it

1. Open `http://localhost:5173`, create an account.
2. Pick a district (auto-fills province/elevation/coordinates), crop, and
   season, then adjust the climate and soil values (pre-filled with dataset
   averages as a starting point).
3. Click **Forecast yield** to get a predicted yield, estimated production,
   the specific soil/climate factors driving *that* forecast, and
   smart-farming notes.
4. Past forecasts are saved under **History**.

## Notes on the recommendations

The "smart-farming notes" are transparent, threshold-based rules (pH,
nitrogen, organic carbon, rainfall, slope) layered on top of the model's
prediction — not a second model. They're intentionally conservative/general
guidance; real agronomic decisions should still involve a local extension
officer and an actual soil test. See `backend/app/ml.py:generate_recommendations`
for the exact thresholds used.

## Known limitations

- Trained on a synthetic dataset (per the data dictionary) — treat absolute
  accuracy numbers as illustrative, not production-grade, until validated on
  real NISR/Meteo Rwanda/SoilGrids data.
- CORS is currently open (`allow_origins=["*"]`) for local development —
  restrict this to your actual frontend origin before any public deployment.
- No password reset flow (out of scope for this build).
