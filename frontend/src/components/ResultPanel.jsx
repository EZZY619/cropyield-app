const severityLabel = {
  good: "On track",
  watch: "Worth watching",
  action: "Needs attention",
};

export default function ResultPanel({ result, crop, yieldRange, loading, error, stale }) {
  if (error) {
    return (
      <div className="result-panel result-empty">
        <p className="result-empty-title">Forecast failed</p>
        <p className="result-empty-body">{error}</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="result-panel result-empty">
        <p className="result-empty-title">Running the forecast…</p>
        <p className="result-empty-body">Weighing soil, climate and location factors.</p>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="result-panel result-empty">
        <p className="result-empty-title">No forecast yet</p>
        <p className="result-empty-body">
          Fill in the field conditions on the left and run a forecast to see
          the predicted yield here, along with what's driving it.
        </p>
      </div>
    );
  }

  return (
    <div className={stale ? "result-panel result-stale" : "result-panel"}>
      {stale && (
        <div className="stale-banner">
          <span>You've changed the form. These results are from your last forecast — run it again to update.</span>
        </div>
      )}

      <Gauge value={result.predicted_yield} range={yieldRange} crop={crop} />

      <div className="result-metrics">
        <div>
          <span className="metric-label">Estimated production</span>
          <span className="metric-value">
            {result.estimated_production.toLocaleString()} <em>tons</em>
          </span>
        </div>
      </div>

      <div className="result-block">
        <h3 className="result-heading">What's driving this forecast</h3>
        <ul className="factor-list">
          {result.top_factors.map((f) => (
            <li key={f.feature} className="factor-row-v2">
              <div className="factor-row-top">
                <span className={`factor-direction dir-${f.direction || "neutral"}`}>
                  {f.direction === "increases" ? "▲" : f.direction === "decreases" ? "▼" : "•"}
                </span>
                <span className="factor-message">{f.message}</span>
              </div>
              <span className="factor-bar-track">
                <span
                  className={`factor-bar-fill fill-${f.direction || "neutral"}`}
                  style={{ width: `${Math.min(f.importance * 100 * 4, 100)}%` }}
                />
              </span>
            </li>
          ))}
        </ul>
        {result.top_factors.some((f) => f.direction) && (
          <p className="factor-legend">
            <span className="dir-increases">▲ pushed the forecast up</span>
            <span className="dir-decreases">▼ pulled the forecast down</span>
          </p>
        )}
      </div>

      <div className="result-block">
        <h3 className="result-heading">Smart-farming notes</h3>
        <ul className="rec-list">
          {result.recommendations.map((r, i) => (
            <li key={i} className={`rec-row rec-${r.severity}`}>
              <span className="rec-tag">{severityLabel[r.severity]}</span>
              <span>{r.message}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Gauge({ value, range, crop }) {
  const min = Math.min(range?.min ?? 0, value);
  const max = Math.max(range?.max ?? value * 1.5, value, 0.1);
  const clamped = Math.max(min, Math.min(value, max));
  const pct = (clamped - min) / (max - min || 1);

  // Semicircle gauge: angle from 180deg (left) to 0deg (right)
  const angle = 180 - pct * 180;
  const r = 80;
  const cx = 100;
  const cy = 100;
  const rad = (angle * Math.PI) / 180;
  const needleX = cx + r * Math.cos(rad);
  const needleY = cy - r * Math.sin(rad);

  const arcPath = describeArc(cx, cy, r, 180, 0);
  const fillPath = describeArc(cx, cy, r, 180, angle);

  return (
    <div className="gauge-wrap">
      <span className="gauge-eyebrow">Predicted yield · {crop}</span>
      <svg viewBox="0 0 200 120" className="gauge-svg" role="img" aria-label={`Predicted yield ${value} tons per hectare`}>
        <path d={arcPath} className="gauge-track" />
        <path d={fillPath} className="gauge-fill" />
        <line
          x1={cx}
          y1={cy}
          x2={needleX}
          y2={needleY}
          className="gauge-needle"
        />
        <circle cx={cx} cy={cy} r="4" className="gauge-pivot" />
      </svg>
      <div className="gauge-readout">
        <span className="gauge-number">{value.toFixed(2)}</span>
        <span className="gauge-unit">tons / ha</span>
      </div>
      <div className="gauge-scale">
        <span>{min.toFixed(1)}</span>
        <span>typical range for {crop}</span>
        <span>{max.toFixed(1)}</span>
      </div>
    </div>
  );
}

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy - r * Math.sin(rad) };
}

function describeArc(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArcFlag = startAngle - endAngle <= 180 ? "0" : "1";
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x} ${end.y}`;
}
