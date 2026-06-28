const form = document.getElementById("inventory-form");
const messageEl = document.getElementById("form-message");
const submitBtn = document.getElementById("submit-btn");
const preview = document.querySelector(".preview-content");
const previewChip = document.getElementById("preview-chip");
const chipLabel = document.getElementById("chip-label");
const chipQty = document.getElementById("chip-qty");
const quantityInput = document.getElementById("quantity");

document.querySelectorAll(".qty-ring").forEach((btn) => {
  btn.addEventListener("click", () => {
    const current = parseInt(quantityInput.value, 10) || 0;
    if (btn.dataset.action === "plus") {
      quantityInput.value = Math.min(current + 1, 9999);
    } else {
      quantityInput.value = Math.max(current - 1, 0);
    }
    updatePreview();
  });
});

form.addEventListener("input", updatePreview);
form.addEventListener("change", updatePreview);

function getFormData() {
  const size = form.querySelector('input[name="size"]:checked');
  return {
    name: document.getElementById("name").value.trim(),
    category: document.getElementById("category").value,
    size: size ? size.value : "",
    quantity: parseInt(quantityInput.value, 10) || 0,
    price: document.getElementById("price").value,
  };
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function updatePreview() {
  const d = getFormData();

  if (!d.name && !d.category && !d.size) {
    preview.innerHTML = '<p class="preview-empty">Start filling the form…</p>';
    previewChip.classList.add("hidden");
    return;
  }

  preview.innerHTML = `
    <div class="preview-drink">
      <h2>${escapeHtml(d.name || "Untitled drink")}</h2>
      <div class="preview-meta">
        <div class="preview-row"><span>Category</span><span>${escapeHtml(d.category || "—")}</span></div>
        <div class="preview-row"><span>Size</span><span>${escapeHtml(d.size || "—")}</span></div>
        <div class="preview-row highlight"><span>Units saved</span><span>${d.quantity}</span></div>
        ${d.price ? `<div class="preview-row"><span>Price</span><span>$${parseFloat(d.price).toFixed(2)}</span></div>` : ""}
      </div>
    </div>
  `;

  previewChip.classList.remove("hidden");
  chipLabel.textContent = d.name || "New item";
  chipQty.textContent = `${d.quantity} units`;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  messageEl.textContent = "";
  messageEl.className = "form-message";

  const data = getFormData();

  if (!data.name) {
    messageEl.textContent = "Give your drink a name.";
    messageEl.classList.add("error");
    return;
  }
  if (!data.category) {
    messageEl.textContent = "Pick a category.";
    messageEl.classList.add("error");
    return;
  }
  if (!data.size) {
    messageEl.textContent = "Select a size.";
    messageEl.classList.add("error");
    return;
  }
  if (isNaN(data.quantity) || data.quantity < 0) {
    messageEl.textContent = "How many units do you want saved?";
    messageEl.classList.add("error");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.querySelector("span").textContent = "Saving…";

  try {
    const res = await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    const result = await res.json();

    if (!res.ok) {
      messageEl.textContent = result.error || "Something went wrong.";
      messageEl.classList.add("error");
      return;
    }

    messageEl.textContent = result.message;
    messageEl.classList.add("success");
    form.reset();
    quantityInput.value = "12";
    updatePreview();
  } catch {
    messageEl.textContent = "Server offline — run Open Starbucks GUI.command";
    messageEl.classList.add("error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.querySelector("span").textContent = "Commit to vault";
  }
});

updatePreview();
