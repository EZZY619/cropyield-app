"""
Model loading, prediction, and simple rule-based "smart-farming"
recommendations layered on top of the model's own output.

The recommendations are intentionally transparent, threshold-based rules
(not a second model) -- they explain *why* a number came out the way it did
in terms an extension officer can act on, using the same soil-science
thresholds visible in the EDA (Section 3.7-3.8 of the training notebook).
"""

from pathlib import Path

import joblib
import pandas as pd
import shap

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "crop_yield_best_model.joblib"
DATA_PATH = BASE_DIR / "crop_yield_rwanda.csv"

_model = None
_reference_df = None
_explainer = None


def load_artifacts():
    global _model, _reference_df, _explainer
    if not MODEL_PATH.exists():
        raise RuntimeError(f"Model file not found at {MODEL_PATH}")
    _model = joblib.load(MODEL_PATH)
    _reference_df = pd.read_csv(DATA_PATH)

    # SHAP TreeExplainer gives per-prediction ("local") feature contributions,
    # unlike model.feature_importances_ which is a single global ranking that
    # doesn't change per input. This lets the UI say *why this specific
    # prediction* came out the way it did.
    try:
        tree_model = _model.named_steps["model"]
        _explainer = shap.TreeExplainer(tree_model)
    except Exception:
        _explainer = None

    return _model, _reference_df


def get_model():
    if _model is None:
        load_artifacts()
    return _model


def get_reference_df():
    if _reference_df is None:
        load_artifacts()
    return _reference_df


def clean_feature_name(name: str) -> str:
    return name.split("__", 1)[-1].replace("_", " ")


# Human-readable labels and units for the agronomic inputs a farmer actually
# controls. Location/crop/year/coordinates are deliberately excluded from
# "top factors" -- the farmer already chose those, and numbers like
# "Longitude" or "Year" mean nothing actionable to someone deciding what to
# do differently before planting.
FEATURE_META = {
    "Rainfall_mm": {"label": "Rainfall", "unit": "mm"},
    "Temperature_C": {"label": "Temperature", "unit": "°C"},
    "Humidity": {"label": "Humidity", "unit": "%"},
    "Soil_pH": {"label": "Soil pH", "unit": ""},
    "Nitrogen": {"label": "Nitrogen", "unit": "kg/ha"},
    "Phosphorus": {"label": "Phosphorus", "unit": "kg/ha"},
    "Potassium": {"label": "Potassium", "unit": "kg/ha"},
    "Organic_Carbon": {"label": "Organic carbon", "unit": "%"},
    "Soil_Moisture": {"label": "Soil moisture", "unit": ""},
    "Slope": {"label": "Slope", "unit": "%"},
    "Area_Harvested": {"label": "Area harvested", "unit": "ha"},
}


def predict_yield(payload: dict) -> tuple[float, list[dict]]:
    model = get_model()
    input_df = pd.DataFrame([payload])
    prediction = float(model.predict(input_df)[0])
    prediction = max(prediction, 0.0)

    top_factors = _local_shap_factors(input_df)
    if not top_factors:
        top_factors = _global_importance_factors(model)

    return prediction, top_factors


def _local_shap_factors(input_df: pd.DataFrame, top_n: int = 5) -> list[dict]:
    """Per-instance feature contributions via SHAP, signed by direction and
    written out as a plain-language sentence with the actual value, so the
    explanation is useful to read on its own -- not just a technical label.

    Only the agronomic inputs in FEATURE_META are considered: location/crop
    dummy variables and non-actionable fields (year, lat/long, elevation)
    are excluded, since the farmer already chose those and can't "act" on
    coordinates.
    """
    if _explainer is None:
        return []
    try:
        model = get_model()
        transformed = model.named_steps["preprocessor"].transform(input_df)
        if hasattr(transformed, "toarray"):
            transformed = transformed.toarray()
        names = model.named_steps["preprocessor"].get_feature_names_out()

        shap_values = _explainer.shap_values(transformed)
        row = shap_values[0]

        pairs = []
        for n, v in zip(names, row):
            raw_key = n.split("__", 1)[-1]  # e.g. "num__Rainfall_mm" -> "Rainfall_mm"
            if raw_key in FEATURE_META:
                pairs.append((raw_key, v))

        pairs = sorted(pairs, key=lambda p: abs(p[1]), reverse=True)[:top_n]

        factors = []
        for raw_key, v in pairs:
            meta = FEATURE_META[raw_key]
            value = input_df.iloc[0][raw_key]
            value_str = f"{value:.1f}{meta['unit']}" if meta["unit"] else f"{value:.1f}"
            direction = "increases" if v > 0 else "decreases"
            verb = "pushed this forecast up" if direction == "increases" else "pulled this forecast down"
            factors.append({
                "feature": meta["label"],
                "value": value_str,
                "importance": round(float(abs(v)), 4),
                "direction": direction,
                "message": f"{meta['label']} ({value_str}) {verb}.",
            })
        return factors
    except Exception:
        return []


def _global_importance_factors(model, top_n: int = 5) -> list[dict]:
    """Fallback: global feature_importances_ if SHAP is unavailable."""
    try:
        importances = model.named_steps["model"].feature_importances_
        names = model.named_steps["preprocessor"].get_feature_names_out()
        pairs = []
        for n, v in zip(names, importances):
            raw_key = n.split("__", 1)[-1]
            if raw_key in FEATURE_META:
                pairs.append((raw_key, v))
        pairs = sorted(pairs, key=lambda p: p[1], reverse=True)[:top_n]
        return [
            {
                "feature": FEATURE_META[raw_key]["label"],
                "value": None,
                "importance": round(float(v), 4),
                "direction": None,
                "message": f"{FEATURE_META[raw_key]['label']} is generally one of the model's most influential factors.",
            }
            for raw_key, v in pairs
        ]
    except Exception:
        return []


# Rule-of-thumb agronomic thresholds, derived from common guidance ranges.
# These are intentionally conservative/general -- flagged as advisory, not
# prescriptive, since real recommendations should come from a local
# agronomist and soil test.
def generate_recommendations(payload: dict, predicted_yield: float, reference_df: pd.DataFrame) -> list[dict]:
    recs = []
    crop = payload["Crop"]

    crop_mean = reference_df.loc[reference_df["Crop"] == crop, "Yield"].mean()
    if predicted_yield >= crop_mean * 1.05:
        recs.append({
            "severity": "good",
            "message": f"Predicted yield is above the average for {crop} in this dataset "
                       f"({predicted_yield:.2f} vs {crop_mean:.2f} tons/ha) -- current conditions look favorable.",
        })
    elif predicted_yield <= crop_mean * 0.85:
        recs.append({
            "severity": "action",
            "message": f"Predicted yield is notably below the average for {crop} "
                       f"({predicted_yield:.2f} vs {crop_mean:.2f} tons/ha) -- review the factors below before planting.",
        })

    ph = payload["Soil_pH"]
    if ph < 5.5:
        recs.append({"severity": "action", "message": f"Soil pH is low ({ph:.1f}). Acidic soil limits nutrient uptake -- consider liming before the next season."})
    elif ph > 7.5:
        recs.append({"severity": "watch", "message": f"Soil pH is high ({ph:.1f}). Alkaline soil can reduce availability of iron and phosphorus -- monitor plant nutrient symptoms."})

    if payload["Nitrogen"] < reference_df["Nitrogen"].quantile(0.25):
        recs.append({"severity": "watch", "message": "Nitrogen is in the lower quartile for this dataset -- consider split nitrogen application to support vegetative growth."})

    if payload["Organic_Carbon"] < reference_df["Organic_Carbon"].quantile(0.25):
        recs.append({"severity": "watch", "message": "Organic carbon is low -- incorporating compost or crop residue can improve soil structure and water retention over time."})

    if payload["Rainfall_mm"] < reference_df.loc[reference_df["Crop"] == crop, "Rainfall_mm"].quantile(0.2):
        recs.append({"severity": "action", "message": f"Rainfall is on the low end for {crop} in this region -- plan for supplementary irrigation or drought-tolerant variety selection."})

    if payload["Slope"] > reference_df["Slope"].quantile(0.75):
        recs.append({"severity": "watch", "message": "Slope is relatively steep -- prioritize erosion control (terracing, contour planting) to protect topsoil."})

    if not recs:
        recs.append({"severity": "good", "message": "No major risk factors flagged for the values provided -- conditions are broadly in line with typical ranges."})

    return recs
