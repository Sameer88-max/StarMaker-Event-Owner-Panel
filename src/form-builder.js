
const escapeHtml = value => String(value ?? "").replace(
  /[&<>"']/g,
  char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]
);

const allowedTypes = ["text", "number", "date", "dropdown"];

export function renderFormBuilder(fields = []) {
  return `
    <div class="panel form-panel custom-builder">
      <h3>Custom Registration Form Builder</h3>
      <p class="muted">
        Create the questions applicants must answer when registering.
      </p>

      <div id="customFieldsList">
        ${fields.map((field, index) => fieldCard(field, index)).join("")}
      </div>

      <button type="button" class="secondary full" id="addCustomField">
        + ADD CUSTOM FIELD
      </button>
      <p class="muted">
        Each field can be Text, Number, Date or Dropdown.
      </p>
    </div>
  `;
}

function fieldCard(field = {}, index = 0) {
  const type = allowedTypes.includes(field.type) ? field.type : "text";

  return `
    <div class="panel custom-field-card" data-field-index="${index}">
      <div class="section-head">
        <strong>Custom Field ${index + 1}</strong>
        <button type="button" class="reject remove-custom-field">
          Remove
        </button>
      </div>

      <label>FIELD LABEL / QUESTION</label>
      <input
        class="custom-field-label"
        type="text"
        maxlength="100"
        placeholder="Example: Singer Name"
        value="${escapeHtml(field.label || "")}"
        required
      >

      <label>FIELD TYPE</label>
      <select class="custom-field-type">
        ${allowedTypes.map(option => `
          <option value="${option}" ${type === option ? "selected" : ""}>
            ${option.charAt(0).toUpperCase() + option.slice(1)}
          </option>
        `).join("")}
      </select>

      <div class="dropdown-options"
        style="display:${type === "dropdown" ? "block" : "none"}">
        <label>DROPDOWN OPTIONS</label>
        <textarea class="custom-field-options" rows="3"
          placeholder="One option per line">${escapeHtml(
            Array.isArray(field.options) ? field.options.join("\n") : ""
          )}</textarea>
      </div>

      <label class="check-row">
        <input class="custom-field-required" type="checkbox"
          ${field.required !== false ? "checked" : ""}>
        Required field
      </label>
    </div>
  `;
}

export function bindFormBuilder() {
  const list = document.getElementById("customFieldsList");
  const addButton = document.getElementById("addCustomField");

  if (!list || !addButton) {
    throw new Error("Custom Form Builder could not be initialized.");
  }

  function refreshIndexes() {
    [...list.children].forEach((card, index) => {
      card.dataset.fieldIndex = index;
      const heading = card.querySelector("strong");
      if (heading) heading.textContent = `Custom Field ${index + 1}`;
    });
  }

  function addField() {
    const index = list.children.length;
    list.insertAdjacentHTML("beforeend", fieldCard({
      label: "",
      type: "text",
      required: true,
      options: []
    }, index));
  }

  addButton.addEventListener("click", addField);

  list.addEventListener("click", event => {
    const removeButton = event.target.closest(".remove-custom-field");
    if (!removeButton) return;

    removeButton.closest(".custom-field-card")?.remove();
    refreshIndexes();
  });

  list.addEventListener("change", event => {
    if (!event.target.matches(".custom-field-type")) return;

    const card = event.target.closest(".custom-field-card");
    const options = card?.querySelector(".dropdown-options");

    if (options) {
      options.style.display =
        event.target.value === "dropdown" ? "block" : "none";
    }
  });

  return {
    getFields() {
      const result = [];

      [...list.querySelectorAll(".custom-field-card")].forEach(card => {
        const label = card.querySelector(".custom-field-label").value.trim();
        const type = card.querySelector(".custom-field-type").value;
        const required = card.querySelector(".custom-field-required").checked;

        const optionsText =
          card.querySelector(".custom-field-options")?.value || "";

        const options = optionsText
          .split("\n")
          .map(item => item.trim())
          .filter(Boolean);

        if (!label) {
          throw new Error("Please enter a label for every custom field.");
        }

        if (!allowedTypes.includes(type)) {
          throw new Error("Invalid custom field type.");
        }

        if (type === "dropdown" && options.length < 2) {
          throw new Error(
            `Add at least two dropdown options for "${label}".`
          );
        }

        result.push({
          key: `custom_${result.length + 1}`,
          label,
          type,
          required,
          options: type === "dropdown" ? options : []
        });
      });

      return result;
    }
  };
}
