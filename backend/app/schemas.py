from datetime import datetime
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, ConfigDict


# ---- Auth ----

class UserCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, description="At least 8 characters")


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    full_name: str
    email: EmailStr
    created_at: datetime


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---- Prediction ----

class PredictionRequest(BaseModel):
    District: str
    Province: str
    Crop: Literal["Maize", "Beans", "Rice", "Irish Potatoes"]
    Year: int = Field(2025, ge=2015, le=2035)
    Area_Harvested: float = Field(..., gt=0, description="Hectares")
    Rainfall_mm: float = Field(..., ge=0)
    Temperature_C: float
    Humidity: float = Field(..., ge=0, le=100)
    Elevation: float = Field(..., ge=0)
    Soil_pH: float = Field(..., ge=0, le=14)
    Nitrogen: float = Field(..., ge=0)
    Phosphorus: float = Field(..., ge=0)
    Potassium: float = Field(..., ge=0)
    Organic_Carbon: float = Field(..., ge=0)
    Soil_Moisture: float = Field(..., ge=0, le=1)
    Slope: float = Field(..., ge=0)
    Latitude: float
    Longitude: float


class TopFactor(BaseModel):
    feature: str
    value: str | None = None
    importance: float
    direction: Literal["increases", "decreases"] | None = None
    message: str


class Recommendation(BaseModel):
    severity: Literal["good", "watch", "action"]
    message: str


class PredictionResponse(BaseModel):
    predicted_yield: float
    unit: str = "tons/ha"
    estimated_production: float
    top_factors: list[TopFactor]
    recommendations: list[Recommendation]


class PredictionHistoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    district: str
    province: str
    crop: str
    area_harvested: float
    predicted_yield: float
    estimated_production: float
    created_at: datetime
