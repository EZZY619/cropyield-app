import { useEffect, useMemo, useState } from "react";

const numericFields = [
  { key: "Rainfall_mm", label: "Rainfall", unit: "mm", group: "climate", step: 1 },
  { key: "Temperature_C", label: "Temperature", unit: "°C", group: "climate", step: 0.1 },
  { key: "Humidity", label: "Humidity", unit: "%", group: "climate", step: 1 },
  { key: "Soil_pH", label: "Soil pH", unit: "", group: "soil", step: 0.1 },
  { key: "Nitrogen", label: "Nitrogen (N)", unit: "kg/ha", group: "soil", step: 1 },
  { key: "Phosphorus", label: "Phosphorus (P)", unit: "kg/ha", group: "soil", step: 1 },
  { key: "Potassium", label: "Potassium (K)", unit: "kg/ha", group: "soil", step: 1 },
  { key: "Organic_Carbon", label: "Organic carbon", unit: "%", group: "soil", step: 0.1 },
  { key: "Soil_Moisture", label: "Soil moisture", unit: "fraction", group: "soil", step: 0.01 },
  { key: "Slope", label: "Slope", unit: "%", group: "soil", step: 0.5 },
];

export default function PredictionForm({ metadata, onSubmit, onChange, submitting }) {
  const districtsByName = useMemo(() => {
    const map = {};
    metadata.districts.forEach((d) => (map[d.District] = d));
    return map;
  }, [metadata.districts]);

  const firstDistrict = metadata.districts[0];

  const [form, setForm] = useState(() => {
    const initial = {
      District: firstDistrict.District,
      Province: firstDistrict.Province,
      Crop: metadata.crops[0],
      Year: new Date().getFullYear(),
      Area_Harvested: 1,
      Elevation: firstDistrict.Elevation,
      Latitude: firstDistrict.Latitude,
      Longitude: firstDistrict.Longitude,
    };
    numericFields.forEach((f) => {
      initial[f.key] = metadata.ranges[f.key]?.mean ?? 0;
    });
    return initial;
  });

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleDistrictChange(name) {
    const d = districtsByName[name];
    setForm((prev) => ({
      ...prev,
      District: d.District,
      Province: d.Province,
      Elevation: d.Elevation,
      Latitude: d.Latitude,
      Longitude: d.Longitude,
    }));
  }

  // Let the parent know the live form contents whenever anything changes,
  // so it can tell if a previously displayed result is now out of date.
  useEffect(() => {
    onChange?.(form);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form]);

  function handleSubmit(e) {
    e.preventDefault();
    onSubmit(form);
  }

  const climateFields = numericFields.filter((f) => f.group === "climate");
  const soilFields = numericFields.filter((f) => f.group === "soil");

  return (
    <form className="form" onSubmit={handleSubmit}>
      <fieldset className="form-section">
        <legend>
          <span className="section-index">01</span> Location &amp; crop
        </legend>

        <div className="field-grid">
          <label className="field">
            <span>District</span>
            <select
              value={form.District}
              onChange={(e) => handleDistrictChange(e.target.value)}
            >
              {metadata.districts.map((d) => (
                <option key={d.District} value={d.District}>
                  {d.District}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Province</span>
            <input value={form.Province} disabled />
          </label>

          <label className="field">
            <span>Crop</span>
            <select value={form.Crop} onChange={(e) => updateField("Crop", e.target.value)}>
              {metadata.crops.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Season / year</span>
            <input
              type="number"
              min={2015}
              max={2035}
              value={form.Year}
              onChange={(e) => updateField("Year", Number(e.target.value))}
            />
          </label>

          <label className="field">
            <span>Area to be harvested (ha)</span>
            <input
              type="number"
              min={0.01}
              step="any"
              required
              value={form.Area_Harvested}
              onChange={(e) => updateField("Area_Harvested", Number(e.target.value))}
            />
          </label>

          <label className="field">
            <span>Elevation (m)</span>
            <input type="number" value={form.Elevation} disabled />
          </label>
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>
          <span className="section-index">02</span> Climate conditions
        </legend>
        <div className="field-grid">
          {climateFields.map((f) => (
            <NumberField key={f.key} config={f} value={form[f.key]} onChange={updateField} />
          ))}
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>
          <span className="section-index">03</span> Soil properties
        </legend>
        <div className="field-grid">
          {soilFields.map((f) => (
            <NumberField key={f.key} config={f} value={form[f.key]} onChange={updateField} />
          ))}
        </div>
      </fieldset>

      <button type="submit" className="btn-primary btn-block" disabled={submitting}>
        {submitting ? "Forecasting…" : "Forecast yield"}
      </button>
    </form>
  );
}

function NumberField({ config, value, onChange }) {
  return (
    <label className="field">
      <span>
        {config.label} {config.unit && <em className="unit">({config.unit})</em>}
      </span>
      <input
        type="number"
        step="any"
        required
        value={value}
        onChange={(e) => onChange(config.key, Number(e.target.value))}
      />
    </label>
  );
}
