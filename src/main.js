
import { auth, db } from "./firebase.js";

import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "firebase/auth";

import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from "firebase/firestore";

// =====================================
// CONFIGURATION
// =====================================

const CLOUD_NAME = "x0bgvsgy";
const UPLOAD_PRESET = "starmaker_event_posters";
const OWNER_EMAIL = "bg7940960@gmail.com";

const app = document.getElementById("app");

let events = [];
let editingId = null;
let oldPosterURL = "";
let oldPosterPublicId = "";
let previewURL = "";
let saving = false;

// =====================================
// SECURITY
// =====================================

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

// =====================================
// MESSAGE
// =====================================

function showMessage(message, error = false) {
  const el = document.getElementById("message");

  if (!el) return;

  el.textContent = message;
  el.style.color = error ? "#ff7777" : "#75e6a5";
}

// =====================================
// LOGIN SCREEN
// =====================================

function loginScreen() {
  app.innerHTML = `
    <div style="
      max-width:420px;
      margin:60px auto;
      padding:25px;
      background:#17182a;
      color:white;
      border-radius:15px;
      font-family:Arial;
    ">

      <h2>⭐ StarMaker Owner Panel</h2>
      <p>Official Owner Login</p>

      <form id="loginForm">

        <input
          id="email"
          type="email"
          placeholder="Owner Gmail"
          required
          autocomplete="username"
          style="
            width:100%;
            padding:13px;
            margin:10px 0;
            box-sizing:border-box;
          "
        >

        <input
          id="password"
          type="password"
          placeholder="Password"
          required
          autocomplete="current-password"
          style="
            width:100%;
            padding:13px;
            margin:10px 0;
            box-sizing:border-box;
          "
        >

        <button
          id="loginButton"
          type="submit"
          style="
            width:100%;
            padding:13px;
            background:#9333ea;
            color:white;
            border:0;
            border-radius:8px;
          "
        >
          Login
        </button>

      </form>

      <p id="message"></p>

    </div>
  `;

  document.getElementById("loginForm")
    .addEventListener("submit", async e => {

      e.preventDefault();

      const button = document.getElementById("loginButton");

      const email = document.getElementById("email")
        .value.trim().toLowerCase();

      const password = document.getElementById("password").value;

      if (email !== OWNER_EMAIL) {
        showMessage("Access denied: Owner Gmail only.", true);
        return;
      }

      button.disabled = true;
      button.textContent = "Logging in...";

      try {
        await signInWithEmailAndPassword(
          auth,
          email,
          password
        );

      } catch (error) {
        showMessage(error.message, true);

      } finally {
        button.disabled = false;
        button.textContent = "Login";
      }

    });
}

// =====================================
// CLOUDINARY POSTER UPLOAD
// =====================================

async function uploadPoster(file) {

  if (!file) return null;

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error("Only JPG, PNG and WebP images are allowed.");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Poster must be smaller than 5 MB.");
  }

  const formData = new FormData();

  formData.append("file", file);
  formData.append("upload_preset", UPLOAD_PRESET);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    {
      method: "POST",
      body: formData
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.error?.message || "Cloudinary upload failed."
    );
  }

  return {
    url: result.secure_url,
    publicId: result.public_id
  };
}

// =====================================
// OWNER DASHBOARD
// =====================================

function dashboard() {

  app.innerHTML = `

    <div style="
      max-width:1100px;
      margin:auto;
      padding:20px;
      background:#101020;
      color:white;
      font-family:Arial;
      min-height:100vh;
      box-sizing:border-box;
    ">

      <header style="
        display:flex;
        justify-content:space-between;
        align-items:center;
        flex-wrap:wrap;
        gap:10px;
      ">

        <h2>⭐ StarMaker Owner Panel</h2>

        <button
          id="logout"
          style="
            padding:12px;
            background:#dc2626;
            color:white;
            border:0;
            border-radius:8px;
          "
        >
          Logout
        </button>

      </header>

      <section style="
        background:#1b1b32;
        padding:20px;
        border-radius:15px;
        margin-top:20px;
      ">

        <h3 id="formTitle">Create New Event</h3>

        <form id="eventForm">

          <label>Event Title</label>

          <input
            id="title"
            required
            maxlength="150"
            placeholder="Enter Event Title"
            style="
              width:100%;
              padding:13px;
              margin:8px 0;
              box-sizing:border-box;
            "
          >

          <label>Event Date</label>

          <input
            id="date"
            type="date"
            required
            style="
              width:100%;
              padding:13px;
              margin:8px 0;
              box-sizing:border-box;
            "
          >

          <label>Event Time</label>

          <input
            id="time"
            type="time"
            required
            style="
              width:100%;
              padding:13px;
              margin:8px 0;
              box-sizing:border-box;
            "
          >

          <label>Venue / Room ID</label>

          <input
            id="venue"
            maxlength="100"
            placeholder="Enter Venue"
            style="
              width:100%;
              padding:13px;
              margin:8px 0;
              box-sizing:border-box;
            "
          >

          <label>Host Name</label>

          <input
            id="host"
            maxlength="100"
            placeholder="Enter Host Name"
            style="
              width:100%;
              padding:13px;
              margin:8px 0;
              box-sizing:border-box;
            "
          >

          <!-- EVENT POSTER UPLOAD -->

          <div style="
            margin-top:20px;
            padding:18px;
            background:#292943;
            border:1px solid #555577;
            border-radius:12px;
          ">

            <h3 style="color:white;margin-top:0">
              📸 Event Poster Upload
            </h3>

            <label for="eventPoster" style="
              display:flex;
              align-items:center;
              justify-content:center;
              gap:10px;
              width:100%;
              min-height:60px;
              padding:15px;
              background:#9333ea;
              color:white;
              border-radius:10px;
              font-size:16px;
              font-weight:bold;
              cursor:pointer;
              box-sizing:border-box;
            ">
              📤 CHOOSE EVENT POSTER
            </label>

            <input
              id="eventPoster"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              style="display:none"
            >

            <img
              id="posterPreview"
              alt="Event Poster Preview"
              style="
                display:none;
                width:100%;
                max-width:350px;
                margin-top:15px;
                border-radius:12px;
              "
            >

            <p style="font-size:12px;color:#aaa">
              JPG / PNG / WebP · Maximum 5 MB
            </p>

          </div>

          <p id="message"></p>

          <button
            id="saveButton"
            type="submit"
            style="
              width:100%;
              padding:15px;
              margin-top:15px;
              background:#9333ea;
              color:white;
              border:0;
              border-radius:9px;
              font-size:16px;
              font-weight:bold;
              cursor:pointer;
            "
          >
            Publish Event
          </button>

          <button
            id="cancelEdit"
            type="button"
            style="
              display:none;
              width:100%;
              padding:13px;
              margin-top:10px;
              background:#555;
              color:white;
              border:0;
              border-radius:8px;
            "
          >
            Cancel Edit
          </button>

        </form>

      </section>

      <h3 style="margin-top:30px">
        📅 Published Events
      </h3>

      <div id="eventList">
        Loading events...
      </div>

    </div>
  `;

  document.getElementById("logout").onclick = async () => {
    await signOut(auth);
  };

  document.getElementById("eventPoster")
    .addEventListener("change", previewPoster);

  document.getElementById("eventForm")
    .addEventListener("submit", saveEvent);

  document.getElementById("cancelEdit")
    .addEventListener("click", resetForm);

  document.getElementById("eventList")
    .addEventListener("click", handleEventAction);

  loadEvents();
}

// =====================================
// POSTER PREVIEW
// =====================================

function previewPoster(event) {

  const file = event.target.files[0];

  const preview = document.getElementById("posterPreview");

  if (!file) return;

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(file.type)) {
    showMessage("Select JPG, PNG or WebP image.", true);
    event.target.value = "";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showMessage("Poster must be smaller than 5 MB.", true);
    event.target.value = "";
    return;
  }

  if (previewURL) {
    URL.revokeObjectURL(previewURL);
  }

  previewURL = URL.createObjectURL(file);

  preview.src = previewURL;
  preview.style.display = "block";

  showMessage("Poster selected successfully.");
}

// =====================================
// CREATE / UPDATE EVENT
// =====================================

async function saveEvent(event) {

  event.preventDefault();

  if (saving) return;

  saving = true;

  const button = document.getElementById("saveButton");

  const wasEditing = Boolean(editingId);
  const currentEditingId = editingId;

  button.disabled = true;
  button.textContent = "Please wait...";

  try {

    const title = document.getElementById("title")
      .value.trim();

    const date = document.getElementById("date").value;

    const time = document.getElementById("time").value;

    const venue = document.getElementById("venue")
      .value.trim();

    const host = document.getElementById("host")
      .value.trim();

    const file = document.getElementById("eventPoster")
      .files[0];

    let posterURL = oldPosterURL;
    let posterPublicId = oldPosterPublicId;

    if (file) {

      showMessage("Uploading poster to Cloudinary...");

      const uploaded = await uploadPoster(file);

      posterURL = uploaded.url;
      posterPublicId = uploaded.publicId;
    }

    const eventData = {
      title,
      date,
      time,
      venue,
      host,
      posterURL,
      posterPublicId,
      updatedAt: serverTimestamp()
    };

    if (wasEditing && currentEditingId) {

      await updateDoc(
        doc(db, "events", currentEditingId),
        eventData
      );

    } else {

      eventData.status = "published";
      eventData.createdAt = serverTimestamp();

      await addDoc(
        collection(db, "events"),
        eventData
      );
    }

    resetForm();

    await loadEvents();

    showMessage(
      wasEditing
        ? "Event updated successfully!"
        : "Event published successfully!"
    );

  } catch (error) {

    showMessage(error.message, true);

  } finally {

    saving = false;

    const currentButton = document.getElementById("saveButton");

    if (currentButton) {
      currentButton.disabled = false;
      currentButton.textContent = editingId
        ? "Update Event"
        : "Publish Event";
    }

  }
}

// =====================================
// LOAD EVENTS
// =====================================

async function loadEvents() {

  const list = document.getElementById("eventList");

  if (!list) return;

  list.innerHTML = "Loading events...";

  try {

    const snapshot = await getDocs(
      collection(db, "events")
    );

    events = snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    events.sort((a, b) => {
      const first = `${a.date || ""} ${a.time || ""}`;
      const second = `${b.date || ""} ${b.time || ""}`;

      return second.localeCompare(first);
    });

    if (!events.length) {
      list.innerHTML = "<p>No events available.</p>";
      return;
    }

    list.innerHTML = events.map(event => `

      <div style="
        background:#1b1b32;
        padding:18px;
        border-radius:12px;
        margin:12px 0;
      ">

        ${
          event.posterURL
            ? `
              <img
                src="${escapeHTML(event.posterURL)}"
                alt="Event Poster"
                loading="lazy"
                style="
                  width:100%;
                  max-width:350px;
                  border-radius:10px;
                  display:block;
                  margin-bottom:12px;
                "
              >
            `
            : "<p>No poster uploaded</p>"
        }

        <h3>${escapeHTML(event.title || "")}</h3>

        <p>Date: ${escapeHTML(event.date || "")}</p>

        <p>Time: ${escapeHTML(event.time || "")}</p>

        <p>Venue: ${escapeHTML(event.venue || "")}</p>

        <p>Host: ${escapeHTML(event.host || "")}</p>

        <p>Status: ${escapeHTML(event.status || "published")}</p>

        <button
          data-action="edit"
          data-id="${escapeHTML(event.id)}"
          style="
            padding:10px;
            background:#2563eb;
            color:white;
            border:0;
            border-radius:6px;
          "
        >
          Edit
        </button>

        <button
          data-action="delete"
          data-id="${escapeHTML(event.id)}"
          style="
            padding:10px;
            background:#dc2626;
            color:white;
            border:0;
            border-radius:6px;
          "
        >
          Delete
        </button>

      </div>

    `).join("");

  } catch (error) {

    list.textContent = "Loading error: " + error.message;

  }
}

// =====================================
// EVENT ACTIONS
// =====================================

function handleEventAction(event) {

  const button = event.target.closest(
    "button[data-action]"
  );

  if (!button) return;

  const id = button.dataset.id;

  if (button.dataset.action === "edit") {
    editEvent(id);
  }

  if (button.dataset.action === "delete") {
    removeEvent(id);
  }
}

// =====================================
// EDIT EVENT
// =====================================

function editEvent(id) {

  const item = events.find(event => event.id === id);

  if (!item) return;

  editingId = id;

  oldPosterURL = item.posterURL || "";
  oldPosterPublicId = item.posterPublicId || "";

  document.getElementById("title").value =
    item.title || "";

  document.getElementById("date").value =
    item.date || "";

  document.getElementById("time").value =
    item.time || "";

  document.getElementById("venue").value =
    item.venue || "";

  document.getElementById("host").value =
    item.host || "";

  const preview = document.getElementById("posterPreview");

  if (previewURL) {
    URL.revokeObjectURL(previewURL);
    previewURL = "";
  }

  document.getElementById("eventPoster").value = "";

  if (oldPosterURL) {

    preview.src = oldPosterURL;
    preview.style.display = "block";

  } else {

    preview.removeAttribute("src");
    preview.style.display = "none";

  }

  document.getElementById("formTitle").textContent =
    "Edit Event";

  document.getElementById("saveButton").textContent =
    "Update Event";

  document.getElementById("cancelEdit").style.display =
    "block";

  showMessage("Editing selected event.");

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

// =====================================
// DELETE EVENT
// =====================================

async function removeEvent(id) {

  const confirmed = confirm(
    "Are you sure you want to delete this event?"
  );

  if (!confirmed) return;

  try {

    await deleteDoc(
      doc(db, "events", id)
    );

    if (editingId === id) {
      resetForm();
    }

    await loadEvents();

  } catch (error) {

    alert("Delete failed: " + error.message);

  }
}

// =====================================
// RESET FORM
// =====================================

function resetForm() {

  editingId = null;

  oldPosterURL = "";
  oldPosterPublicId = "";

  if (previewURL) {
    URL.revokeObjectURL(previewURL);
    previewURL = "";
  }

  const form = document.getElementById("eventForm");

  if (!form) return;

  form.reset();

  const preview = document.getElementById("posterPreview");

  preview.removeAttribute("src");
  preview.style.display = "none";

  document.getElementById("formTitle").textContent =
    "Create New Event";

  document.getElementById("saveButton").textContent =
    "Publish Event";

  document.getElementById("cancelEdit").style.display =
    "none";
}

// =====================================
// AUTHENTICATION CHECK
// =====================================

app.innerHTML = `
  <p style="
    color:white;
    text-align:center;
    padding:50px;
    font-family:Arial;
  ">
    Checking Owner Login...
  </p>
`;

onAuthStateChanged(auth, async user => {

  if (user && user.email?.toLowerCase() === OWNER_EMAIL) {

    dashboard();

  } else {

    if (user) {
      await signOut(auth);
    }

    loginScreen();

  }

});
