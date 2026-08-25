function downloadCSV(history) {
  const headers = ["Date", "District", "Province", "Crop", "Area_ha", "Predicted_Yield_t_ha", "Estimated_Production_t"];
  const rows = history.map((row) => [
    new Date(row.created_at).toISOString().slice(0, 10),
    row.district,
    row.province,
    row.crop,
    row.area_harvested,
    row.predicted_yield,
    row.estimated_production,
  ]);

  const csvContent = [headers, ...rows]
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `imbuto-forecast-history-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function HistoryPanel({ history, loading }) {
  if (loading) {
    return <p className="history-empty">Loading your past forecasts…</p>;
  }

  if (!history || history.length === 0) {
    return (
      <div className="history-empty">
        <p className="result-empty-title">No forecasts yet</p>
        <p className="result-empty-body">
          Run your first forecast and it will show up here.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="history-toolbar">
        <button className="btn-ghost" onClick={() => downloadCSV(history)}>
          ⬇ Download CSV
        </button>
      </div>
      <table className="history-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>District</th>
            <th>Crop</th>
            <th>Area (ha)</th>
            <th>Predicted yield</th>
            <th>Est. production</th>
          </tr>
        </thead>
        <tbody>
          {history.map((row) => (
            <tr key={row.id}>
              <td>{new Date(row.created_at).toLocaleDateString()}</td>
              <td>{row.district}</td>
              <td>{row.crop}</td>
              <td>{row.area_harvested}</td>
              <td>
                <span className="mono">{row.predicted_yield.toFixed(2)}</span> t/ha
              </td>
              <td>
                <span className="mono">{row.estimated_production.toLocaleString()}</span> t
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
