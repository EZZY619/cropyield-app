"""
Rwanda Crop Yield Prediction API
---------------------------------
Core endpoints:
  POST /auth/register        - create an account
  POST /auth/login           - get a JWT access token
  GET  /auth/me              - current user info
  GET  /metadata             - districts/provinces/crops + input ranges for the form
  POST /predict               - predicted yield + top factors + recommendations (auth required)
  GET  /predict/history       - the current user's past predictions (auth required)

Run with:  uvicorn app.main:app --reload
"""

import hashlib
import json

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from . import auth, ml, models, schemas
from .database import Base, engine, get_db

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Rwanda Crop Yield Prediction API",
    description="Predicts crop yield (tons/ha) from soil, climate and location data, "
                "and surfaces smart-farming recommendations.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten to your real frontend origin in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    ml.load_artifacts()


@app.get("/health")
def health():
    return {"status": "ok"}


# ---------------------------------------------------------------------------
# Auth
# ---------------------------------------------------------------------------

@app.post("/auth/register", response_model=schemas.Token, status_code=status.HTTP_201_CREATED)
def register(payload: schemas.UserCreate, db: Session = Depends(get_db)):
    existing = db.query(models.User).filter(models.User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="An account with this email already exists")

    user = models.User(
        full_name=payload.full_name,
        email=payload.email,
        hashed_password=auth.hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = auth.create_access_token({"sub": str(user.id)})
    return schemas.Token(access_token=token, user=schemas.UserOut.model_validate(user))


@app.post("/auth/login", response_model=schemas.Token)
def login(payload: schemas.UserLogin, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == payload.email).first()
    if not user or not auth.verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Incorrect email or password")

    token = auth.create_access_token({"sub": str(user.id)})
    return schemas.Token(access_token=token, user=schemas.UserOut.model_validate(user))


@app.get("/auth/me", response_model=schemas.UserOut)
def me(current_user: models.User = Depends(auth.get_current_user)):
    return current_user


# ---------------------------------------------------------------------------
# Metadata (public — needed to render the form before login isn't required,
# but kept open since it contains no user data)
# ---------------------------------------------------------------------------

@app.get("/metadata")
def metadata():
    reference_df = ml.get_reference_df()

    districts = (
        reference_df[["District", "Province", "Latitude", "Longitude", "Elevation"]]
        .drop_duplicates("District")
        .sort_values("District")
        .to_dict(orient="records")
    )
    crops = sorted(reference_df["Crop"].unique().tolist())

    numeric_cols = [
        "Rainfall_mm", "Temperature_C", "Humidity", "Soil_pH", "Nitrogen",
        "Phosphorus", "Potassium", "Organic_Carbon", "Soil_Moisture",
        "Slope", "Area_Harvested",
    ]
    ranges = {
        col: {
            "min": round(float(reference_df[col].min()), 3),
            "max": round(float(reference_df[col].max()), 3),
            "mean": round(float(reference_df[col].mean()), 3),
        }
        for col in numeric_cols
    }

    yield_ranges = {
        crop: {
            "min": round(float(reference_df.loc[reference_df["Crop"] == crop, "Yield"].min()), 3),
            "max": round(float(reference_df.loc[reference_df["Crop"] == crop, "Yield"].max()), 3),
            "mean": round(float(reference_df.loc[reference_df["Crop"] == crop, "Yield"].mean()), 3),
        }
        for crop in crops
    }

    return {"districts": districts, "crops": crops, "ranges": ranges, "yield_ranges": yield_ranges}


# ---------------------------------------------------------------------------
# Prediction (requires auth)
# ---------------------------------------------------------------------------

@app.post("/predict", response_model=schemas.PredictionResponse)
def predict(
    request: schemas.PredictionRequest,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    payload = request.model_dump()

    try:
        prediction, top_factors = ml.predict_yield(payload)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Prediction failed: {exc}")

    reference_df = ml.get_reference_df()
    recommendations = ml.generate_recommendations(payload, prediction, reference_df)
    estimated_production = round(prediction * payload["Area_Harvested"], 2)

    # Avoid cluttering history with duplicate rows when someone clicks
    # "Forecast yield" repeatedly without changing anything (e.g. impatient
    # double/triple clicking, or re-reading the same result). We only skip
    # saving if this exact input is identical to the user's *immediately
    # preceding* submission -- if they run the same scenario again later,
    # after trying something else in between, that's a deliberate re-check
    # and still gets logged.
    input_hash = hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()

    last_record = (
        db.query(models.PredictionRecord)
        .filter(models.PredictionRecord.user_id == current_user.id)
        .order_by(models.PredictionRecord.created_at.desc())
        .first()
    )
    is_duplicate = last_record is not None and last_record.input_hash == input_hash

    if not is_duplicate:
        record = models.PredictionRecord(
            user_id=current_user.id,
            district=payload["District"],
            province=payload["Province"],
            crop=payload["Crop"],
            area_harvested=payload["Area_Harvested"],
            predicted_yield=round(prediction, 3),
            estimated_production=estimated_production,
            input_hash=input_hash,
        )
        db.add(record)
        db.commit()

    return schemas.PredictionResponse(
        predicted_yield=round(prediction, 3),
        estimated_production=estimated_production,
        top_factors=top_factors,
        recommendations=recommendations,
    )


@app.get("/predict/history", response_model=list[schemas.PredictionHistoryOut])
def prediction_history(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(models.PredictionRecord)
        .filter(models.PredictionRecord.user_id == current_user.id)
        .order_by(models.PredictionRecord.created_at.desc())
        .limit(50)
        .all()
    )
