const sqlDisplay = document.getElementById("sql-display");
const resultArea = document.getElementById("result-area");
const statusEl = document.getElementById("status");

async function checkHealth() {
  try {
    const res = await fetch("/api/health");
    const data = await res.json();
    if (data.ok) {
      statusEl.textContent = "● Live";
      statusEl.className = "db-pill connected";
      return true;
    }
  } catch {}
  statusEl.textContent = "● Offline";
  statusEl.className = "db-pill error";
  return false;
}

function renderTable(rows) {
  if (!rows.length) {
    return '<p class="result-empty">Query ran — 0 rows returned</p>';
  }

  const cols = Object.keys(rows[0]);
  const head = cols.map((c) => `<th>${c}</th>`).join("");
  const body = rows
    .map(
      (row) =>
        `<tr>${cols.map((c) => `<td>${row[c] ?? "NULL"}</td>`).join("")}</tr>`
    )
    .join("");

  return `<table class="result-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

async function runQuery(id, btn) {
  const ok = await checkHealth();
  if (!ok) {
    resultArea.innerHTML =
      '<p class="result-error">Server offline. Double-click <strong>Open Starbucks GUI.command</strong> on Desktop.</p>';
    return;
  }

  btn.classList.add("loading");
  resultArea.innerHTML = '<p class="result-placeholder">Running…</p>';

  try {
    const res = await fetch("/api/run-query", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const data = await res.json();

    sqlDisplay.textContent = data.sql || "—";

    if (!res.ok) {
      resultArea.innerHTML = `<p class="result-error">${data.error}</p>`;
      return;
    }

    resultArea.innerHTML = `
      <p class="result-meta"><strong>✓ Success</strong> — ${data.rowCount} row(s)</p>
      ${renderTable(data.rows)}
    `;
  } catch {
    resultArea.innerHTML = '<p class="result-error">Could not reach server.</p>';
  } finally {
    btn.classList.remove("loading");
  }
}

document.querySelectorAll(".sql-btn").forEach((btn) => {
  btn.addEventListener("click", () => runQuery(btn.dataset.id, btn));
});

checkHealth();
