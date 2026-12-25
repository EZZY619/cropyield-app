# Imbuto
### Rwanda Crop Yield Prediction System

Imbuto is a machine learning-powered agricultural decision-support application designed to estimate crop yield using soil, climate and geographical information.

The system combines a trained machine learning model with an interactive web application, allowing users to submit agricultural parameters, receive yield estimates, understand the factors influencing predictions and access general farming recommendations.

The project explores how machine learning can be translated into practical agricultural tools for Rwanda.

## Overview

Imbuto brings together predictive modelling, explainable AI and full-stack application development in one system.

Users can:
- Register and securely access their accounts.
- Select agricultural locations, crops and growing seasons.
- Enter soil and climate information.
- Generate crop yield predictions in tonnes per hectare.
- Explore factors influencing individual predictions through SHAP explanations.
- Receive rule-based agricultural recommendations.
- Access their previous prediction records.

## System Architecture

The application follows a frontend-backend architecture.

**Frontend:** React and Vite provide the user interface and handle interactions with the prediction system.

**Backend:** FastAPI manages authentication, input validation, prediction requests and communication with the machine learning pipeline.

**Machine Learning:** A trained Gradient Boosting model generates crop yield estimates. SHAP provides explanations of individual predictions.

**Database:** SQLAlchemy and SQLite manage user accounts and prediction history. PostgreSQL can be configured for a production deployment.

### Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript |
| Backend | Python, FastAPI |
| Machine Learning | Scikit-learn, Gradient Boosting |
| Explainable AI | SHAP |
| Authentication | JWT, bcrypt |
| Database | SQLite, SQLAlchemy |
| Model Storage | Joblib |

## Project Structure

```text
cropyield-app/
│
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── auth.py
│   │   ├── database.py
│   │   ├── models.py
│   │   ├── schemas.py
│   │   ├── ml.py
│   │   ├── crop_yield_best_model.joblib
│   │   └── crop_yield_rwanda.csv
│   │
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AuthScreen.jsx
│   │   │   ├── Header.jsx
│   │   │   ├── PredictionForm.jsx
│   │   │   ├── ResultPanel.jsx
│   │   │   └── HistoryPanel.jsx
│   │   │
│   │   ├── App.jsx
│   │   ├── api.js
│   │   ├── index.css
│   │   └── app.css
│   │
│   ├── index.html
│   └── package.json
│
└── README.md
```

## Getting Started

### Prerequisites

Ensure the following are installed:

- Python 3.10 or later
- Node.js and npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/cropyield-app.git
cd cropyield-app
```

### 2. Set up the backend

```bash
cd backend

python -m venv venv
```

Activate the environment:

**Windows:**
```bash
venv\Scripts\activate
```

**Linux/macOS:**
```bash
source venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Start the API:

```bash
uvicorn app.main:app --reload
```

The backend will be available at:

`http://localhost:8000`

Interactive API documentation:

`http://localhost:8000/docs`

### 3. Set up the frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file in the frontend directory:

```env
VITE_API_URL=http://localhost:8000
```

Start the development server:

```bash
npm run dev
```

Open the application at:

`http://localhost:5173`

## How It Works

1. **User authentication:** Users register or log in to access the application.
2. **Agricultural input:** Users provide information about their crop, location, soil and climate conditions.
3. **Prediction:** The backend validates the submitted information and passes the relevant features to the trained model.
4. **Explainability:** SHAP generates feature-level explanations to help users understand the prediction.
5. **Recommendations:** A rule-based recommendation engine evaluates selected agricultural conditions and provides general farming guidance.
6. **History:** Prediction results are stored and made available to the authenticated user.

## Explainable Predictions

Imbuto integrates SHAP (SHapley Additive exPlanations) to provide insights into how individual input features influence a prediction.

Rather than presenting only a predicted yield, the application aims to make model outputs more interpretable by identifying the relative contributions of input variables.

## Smart Farming Recommendations

The application includes a rule-based recommendation component that evaluates selected agricultural parameters, including:

- Soil pH
- Nitrogen levels
- Organic carbon
- Rainfall
- Terrain slope

These rules provide general agricultural guidance alongside model predictions. They are not generated by a separate machine learning model and should not replace professional agronomic assessments.

## Current Scope and Future Development

**Implemented functionality**

- User registration and authentication.
- Agricultural input forms.
- Machine learning-based yield prediction.
- Individual prediction explanations.
- Rule-based farming recommendations.
- Prediction history.

**Potential future improvements**

- Integration with validated real-world agricultural datasets.
- More extensive crop and location coverage.
- Scenario analysis and comparative predictions.
- PDF report generation.
- Administrative and role-based access.
- Deployment and accessibility improvements.

## Data and Model Limitations

The current trained model uses a synthetic dataset, as described in the accompanying data documentation.

Consequently, the prediction outputs and model performance should be treated as illustrative rather than validated estimates of actual agricultural productivity in Rwanda.

Further validation using suitable real-world agricultural, meteorological and soil datasets is necessary before the system can be used to inform operational agricultural decisions.

## Security and Deployment Considerations

The current configuration is intended primarily for development and demonstration.

Before public deployment:

- Configure a strong, environment-specific JWT signing secret.
- Restrict CORS to trusted frontend origins.
- Configure an appropriate production database.
- Protect user credentials and sensitive configuration.
- Review API security and input validation.

## Project Objective

Imbuto explores the practical application of machine learning and explainable AI in agricultural productivity prediction, with a focus on developing accessible, locally relevant decision-support technology for Rwanda.

**Status:** Under development.
