
const MAX_FIELDS = 20;
const MAX_OPTIONS = 30;
const ALLOWED_TYPES = ["text", "number", "date", "dropdown"];

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

export function renderFormBuilder(fields = []) {
  const safeFields = Array.isArray(fields)
    ? fields.slice(0, MAX_FIELDS)
    : [];

  return `
    <div class="panel form-panel custom-builder">

      <div class="section-head">
        <div>
          <h3>Custom Registration Form Builder</h3>
          <p class="muted">
            Create registration questions for your events.
          </p>
        </div>
        <strong id="customFieldCount">
          ${safeFields.length}/${MAX_FIELDS}
        </strong>
      </div>

      <div id="customFieldsList">
        ${safeFields.map((field, index) =>
          fieldCard(field, index)
        ).join("")}
      </div>

      <button
        type="button"
        class="secondary full"
        id="addCustomField">
        + ADD CUSTOM QUESTION
      </button>

      <p class="muted">
        Maximum ${MAX_FIELDS} questions per event.
      </p>

      <div id="formBuilderMessage"
        class="muted"
        role="status"
        aria-live="polite">
      </div>

    </div>
  `;
}

function fieldCard(field = {}, index = 0) {
  const type = ALLOWED_TYPES.includes(field.type)
    ? field.type
    : "text";

  const options = Array.isArray(field.options)
    ? field.options
    : [];

  return `
    <div class="panel custom-field-card"
      data-field-index="${index}">

      <div class="section-head">
        <strong>Question ${index + 1}</strong>

        <button
          type="button"
          class="reject remove-custom-field">
          Remove
        </button>
      </div>

      <label>QUESTION / FIELD LABEL</label>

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
        ${ALLOWED_TYPES.map(option => `
          <option
            value="${option}"
            ${type === option ? "selected" : ""}>
            ${option.charAt(0).toUpperCase() + option.slice(1)}
          </option>
        `).join("")}
      </select>

      <div class="dropdown-options"
        style="display:${type === "dropdown" ? "block" : "none"}">

        <label>DROPDOWN OPTIONS</label>

        <textarea
          class="custom-field-options"
          rows="4"
          maxlength="3000"
          placeholder="One option per line"
        >${escapeHtml(options.join("\n"))}</textarea>

        <small class="muted">
          Enter at least two options, one per line.
        </small>

      </div>

      <label class="check-row">
        <input
          class="custom-field-required"
          type="checkbox"
          ${field.required !== false ? "checked" : ""}>
        Required Field
      </label>

    </div>
  `;
}

export function bindFormBuilder() {
  const list = document.getElementById("customFieldsList");
  const addButton = document.getElementById("addCustomField");
  const count = document.getElementById("customFieldCount");
  const message = document.getElementById("formBuilderMessage");

  if (!list || !addButton) {
    throw new Error(
      "Custom Form Builder elements are missing."
    );
  }

  function showMessage(value) {
    if (message) message.textContent = value;
  }

  function refreshIndexes() {
    [...list.children].forEach((card, index) => {
      card.dataset.fieldIndex = index;

      const heading = card.querySelector("strong");

      if (heading) {
        heading.textContent = `Question ${index + 1}`;
      }
    });

    if (count) {
      count.textContent = `${list.children.length}/${MAX_FIELDS}`;
    }

    addButton.disabled = list.children.length >= MAX_FIELDS;
  }

  function addField() {
    if (list.children.length >= MAX_FIELDS) {
      showMessage(`Maximum ${MAX_FIELDS} questions allowed.`);
      return;
    }

    list.insertAdjacentHTML(
      "beforeend",
      fieldCard({
        label: "",
        type: "text",
        required: true,
        options: []
      }, list.children.length)
    );

    refreshIndexes();

    const cards = list.querySelectorAll(".custom-field-card");
    const lastCard = cards[cards.length - 1];

    lastCard?.querySelector(".custom-field-label")?.focus();

    showMessage("New question added.");
  }

  addButton.addEventListener("click", addField);

  list.addEventListener("click", event => {
    const removeButton = event.target.closest(
      ".remove-custom-field"
    );

    if (!removeButton) return;

    const card = removeButton.closest(".custom-field-card");

    card?.remove();

    refreshIndexes();

    showMessage("Question removed.");
  });

  list.addEventListener("change", event => {
    if (!event.target.matches(".custom-field-type")) {
      return;
    }

    const card = event.target.closest(".custom-field-card");
    const options = card?.querySelector(".dropdown-options");

    if (options) {
      options.style.display =
        event.target.value === "dropdown"
          ? "block"
          : "none";
    }

    showMessage("Field type updated.");
  });

  function getFields() {
    const cards = [
      ...list.querySelectorAll(".custom-field-card")
    ];

    if (cards.length > MAX_FIELDS) {
      throw new Error(
        `Maximum ${MAX_FIELDS} questions are allowed.`
      );
    }

    const result = [];
    const usedLabels = new Set();

    cards.forEach(card => {
      const labelInput = card.querySelector(
        ".custom-field-label"
      );

      const typeInput = card.querySelector(
        ".custom-field-type"
      );

      const requiredInput = card.querySelector(
        ".custom-field-required"
      );

      const label = labelInput.value.trim();
      const type = typeInput.value;
      const required = requiredInput.checked;

      if (!label) {
        throw new Error(
          "Please enter a label for every question."
        );
      }

      if (label.length > 100) {
        throw new Error(
          "Question labels cannot exceed 100 characters."
        );
      }

      if (usedLabels.has(label.toLowerCase())) {
        throw new Error(
          `Duplicate question: ${label}`
        );
      }

      usedLabels.add(label.toLowerCase());

      if (!ALLOWED_TYPES.includes(type)) {
        throw new Error("Invalid field type.");
      }

      const optionsText =
        card.querySelector(".custom-field-options")?.value || "";

      const options = optionsText
        .split("\n")
        .map(item => item.trim())
        .filter(Boolean);

      if (type === "dropdown") {
        if (options.length < 2) {
          throw new Error(
            `Add at least two options for "${label}".`
          );
        }

        if (options.length > MAX_OPTIONS) {
          throw new Error(
            `Maximum ${MAX_OPTIONS} options allowed for "${label}".`
          );
        }

        if (options.some(option => option.length > 100)) {
          throw new Error(
            `An option in "${label}" is too long.`
          );
        }

        const uniqueOptions = new Set(
          options.map(option => option.toLowerCase())
        );

        if (uniqueOptions.size !== options.length) {
          throw new Error(
            `Duplicate dropdown options in "${label}".`
          );
        }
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

  refreshIndexes();

  return {
    getFields
  };
}
