let allItems = [];

const cardGrid = document.getElementById("card-grid");
const loading = document.getElementById("loading");
const empty = document.getElementById("empty");
const errorEl = document.getElementById("error");
const dbStatus = document.getElementById("db-status");

function formatDate(iso) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function qtyClass(qty) {
  if (qty === 0) return "out";
  if (qty <= 5) return "low";
  return "ok";
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function renderCards(rows) {
  cardGrid.innerHTML = rows
    .map(
      (item, i) => `
    <article class="inv-card" style="animation-delay:${i * 0.05}s">
      <div class="inv-card-head">
        <h3>${escapeHtml(item.name)}</h3>
        <span class="inv-tag">${escapeHtml(item.category)}</span>
      </div>
      <div class="inv-qty">
        <span class="inv-qty-num ${qtyClass(item.quantity)}">${item.quantity}</span>
        <span class="inv-qty-label">units · ${escapeHtml(item.size)}</span>
      </div>
      <div class="inv-meta">
        <span>Price: <strong>${item.price ? "$" + Number(item.price).toFixed(2) : "—"}</strong></span>
        <span>Updated ${formatDate(item.updated_at)}</span>
      </div>
      <div class="inv-actions">
        <button class="inv-btn" data-edit="${item.id}" data-qty="${item.quantity}">Edit qty</button>
        <button class="inv-btn danger" data-delete="${item.id}">Remove</button>
      </div>
    </article>
  `
    )
    .join("");

  cardGrid.classList.toggle("hidden", rows.length === 0);
  empty.classList.toggle("hidden", rows.length > 0);
}

function updateStats(stats) {
  document.getElementById("stat-items").textContent = stats.item_count;
  document.getElementById("stat-units").textContent = stats.total_units;
  document.getElementById("stat-low").textContent = stats.low_stock;
  document.getElementById("stat-out").textContent = stats.out_of_stock;
}

async function checkHealth() {
  try {
    const res = await fetch("/api/health");
    const data = await res.json();
    if (data.ok) {
      dbStatus.textContent = "● Live";
      dbStatus.className = "db-pill connected";
      return true;
    }
  } catch {}
  dbStatus.textContent = "● Offline";
  dbStatus.className = "db-pill error";
  return false;
}

async function loadInventory() {
  loading.classList.remove("hidden");
  errorEl.classList.add("hidden");
  cardGrid.classList.add("hidden");
  empty.classList.add("hidden");

  const healthy = await checkHealth();
  if (!healthy) {
    loading.classList.add("hidden");
    errorEl.textContent = "Server offline. Double-click Open Starbucks GUI.command.";
    errorEl.classList.remove("hidden");
    return;
  }

  try {
    const res = await fetch("/api/inventory");
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to load");

    allItems = data.items;
    updateStats(data.stats);
    renderCards(allItems);
  } catch (err) {
    errorEl.textContent = err.message;
    errorEl.classList.remove("hidden");
  } finally {
    loading.classList.add("hidden");
  }
}

async function deleteItem(id) {
  if (!confirm("Remove from vault?")) return;
  try {
    const res = await fetch(`/api/inventory/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error("Delete failed");
    loadInventory();
  } catch {
    alert("Could not remove item.");
  }
}

async function editQuantity(id, currentQty) {
  const input = prompt("How many units to save?", currentQty);
  if (input === null) return;
  const qty = parseInt(input, 10);
  if (isNaN(qty) || qty < 0) {
    alert("Enter 0 or more.");
    return;
  }
  try {
    const res = await fetch(`/api/inventory/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity: qty }),
    });
    if (!res.ok) throw new Error("Update failed");
    loadInventory();
  } catch {
    alert("Could not update.");
  }
}

function filterRows(query) {
  const q = query.trim().toLowerCase();
  if (!q) return allItems;
  return allItems.filter(
    (item) =>
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.size.toLowerCase().includes(q)
  );
}

document.getElementById("search").addEventListener("input", (e) => {
  renderCards(filterRows(e.target.value));
});

cardGrid.addEventListener("click", (e) => {
  if (e.target.dataset.delete) deleteItem(Number(e.target.dataset.delete));
  if (e.target.dataset.edit) editQuantity(Number(e.target.dataset.edit), Number(e.target.dataset.qty));
});

document.getElementById("refresh-btn").addEventListener("click", loadInventory);
loadInventory();
