
import "./style.css";
import { auth, db, storage } from "./firebase.js";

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

import {
  ref,
  uploadBytes,
  getDownloadURL
} from "firebase/storage";

const OWNER_EMAIL = "bg7940960@gmail.com";
const app = document.getElementById("app");

let currentUser = null;
let currentPage = "dashboard";
let events = [];
let registrations = [];
let posterPreviewURL = null;

const $ = id => document.getElementById(id);

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[c]);
}

function notify(message, error = false) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.className = "toast show" + (error ? " error" : "");

  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => {
    toast.className = "toast";
  }, 4000);
}

function formatDate(value) {
  if (!value) return "Date not set";

  const date = new Date(value + "T00:00:00");

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric"
      });
}

/* LOGIN */

function showLogin() {
  app.innerHTML = `
    <main class="login-screen">
      <section class="login-card">

        <div class="brand-mark">SM</div>

        <div class="eyebrow">OFFICIAL MANAGEMENT PORTAL</div>

        <h1>StarMaker</h1>
        <h2>OWNER PANEL</h2>

        <p class="muted">
          Secure event management access
        </p>

        <form id="loginForm">

          <label>OWNER EMAIL</label>
          <input id="email"
            type="email"
            placeholder="Owner Gmail"
            required>

          <label>PASSWORD</label>
          <input id="password"
            type="password"
            placeholder="Enter password"
            required>

          <button class="btn btn-primary btn-wide">
            Secure Login →
          </button>

          <p id="loginError" class="form-error"></p>

        </form>

        <div class="login-foot">
          Firebase Authentication Protected
        </div>

      </section>
    </main>
  `;

  $("loginForm").onsubmit = async e => {
    e.preventDefault();

    const email = $("email").value.trim().toLowerCase();
    const password = $("password").value;

    if (email !== OWNER_EMAIL) {
      $("loginError").textContent =
        "Access denied. Owner account only.";
      return;
    }

    const button = e.currentTarget.querySelector("button");
    button.disabled = true;
    button.textContent = "Signing in...";

    try {
      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );
    } catch (error) {
      $("loginError").textContent = error.message;
      button.disabled = false;
      button.textContent = "Secure Login →";
    }
  };
}

/* DATA */

async function loadData() {
  const [eventSnapshot, registrationSnapshot] =
    await Promise.all([
      getDocs(collection(db, "events")),
      getDocs(collection(db, "registrations"))
    ]);

  events = eventSnapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));

  registrations = registrationSnapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));
}

/* MAIN LAYOUT */

function showShell() {
  app.innerHTML = `
    <div class="app-shell">

      <aside class="sidebar">

        <div class="brand">
          <div class="brand-mark small">SM</div>
          <div>
            <strong>StarMaker</strong>
            <small>OWNER CONSOLE</small>
          </div>
        </div>

        <div class="nav-caption">WORKSPACE</div>

        <nav class="side-nav">

          <button data-page="dashboard" class="nav-link">
            <span>▦</span> Overview
          </button>

          <button data-page="events" class="nav-link">
            <span>▣</span> Event Management
          </button>

          <button data-page="registrations" class="nav-link">
            <span>♙</span> Registrations
          </button>

        </nav>

        <div class="sidebar-bottom">

          <div class="secure-note">
            <i></i>
            <div>
              <b>System Secure</b>
              <small>Firebase connected</small>
            </div>
          </div>

          <div class="admin-profile">
            <div class="avatar">SA</div>
            <div class="admin-meta">
              <b>Owner Admin</b>
              <small>${escapeHTML(currentUser.email)}</small>
            </div>
          </div>

          <button id="logout" class="logout-btn">
            ↗ Sign out
          </button>

        </div>

      </aside>

      <main class="main-area">

        <header class="topbar">

          <div>
            <div class="eyebrow">
              STARMaker EVENT OPERATIONS
            </div>
            <h1 id="pageTitle">Overview</h1>
          </div>

          <div class="topbar-right">
            <span class="live-pill">
              <i></i> LIVE CONSOLE
            </span>
            <div class="top-avatar">SA</div>
          </div>

        </header>

        <div id="pageContent" class="page-content">
          <div class="loading-card">Loading dashboard...</div>
        </div>

      </main>

      <div id="toast" class="toast"></div>

    </div>
  `;

  document.querySelectorAll("[data-page]").forEach(button => {
    button.onclick = () => {
      currentPage = button.dataset.page;
      renderPage();
    };
  });

  $("logout").onclick = () => signOut(auth);
}

function setTitle(title) {
  $("pageTitle").textContent = title;

  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === currentPage
    );
  });
}

/* DASHBOARD */

function statCard(name, number, description, symbol) {
  return `
    <article class="stat-card">
      <div class="stat-top">
        <span>${name}</span>
        <b>${symbol}</b>
      </div>
      <strong>${number}</strong>
      <small>${description}</small>
    </article>
  `;
}

function eventCard(event) {
  const name = event.title || event.eventName || "Untitled Event";

  return `
    <article class="event-card">

      <div class="event-poster-wrap">

        ${
          event.posterUrl
            ? `<img class="event-poster"
                src="${escapeHTML(event.posterUrl)}"
                alt="${escapeHTML(name)} poster">`
            : `<div class="poster-empty">
                <span>✦</span>
                <b>NO POSTER</b>
                <small>Artwork not uploaded</small>
              </div>`
        }

        <span class="status-pill ${
          event.published ? "published" : "draft"
        }">
          ${event.published ? "● Published" : "○ Draft"}
        </span>

      </div>

      <div class="event-card-body">

        <div class="event-date">
          ${escapeHTML(formatDate(event.date))}
        </div>

        <h3>${escapeHTML(name)}</h3>

        <p>${escapeHTML(event.details || "No description added.")}</p>

        <div class="event-actions">

          <button class="btn ${
            event.published ? "btn-muted" : "btn-primary"
          }" data-toggle="${escapeHTML(event.id)}">
            ${event.published ? "Unpublish" : "Publish Event"}
          </button>

          <button class="btn btn-danger-soft"
            data-delete="${escapeHTML(event.id)}">
            Delete
          </button>

        </div>

      </div>

    </article>
  `;
}

function dashboardPage() {
  setTitle("Overview");

  const published = events.filter(e => e.published).length;

  const pending = registrations.filter(r =>
    !["Approved", "Rejected"].includes(r.status)
  ).length;

  const recent = [...events]
    .sort((a, b) =>
      (b.createdAt?.seconds || 0) -
      (a.createdAt?.seconds || 0)
    )
    .slice(0, 3);

  $("pageContent").innerHTML = `

    <section class="welcome-banner">
      <div>
        <div class="eyebrow">CONTROL CENTER</div>
        <h2>Welcome back, Owner.</h2>
        <p>
          Manage StarMaker events and registrations.
        </p>
      </div>
      <div class="banner-emblem">✦</div>
    </section>

    <section class="stats-grid">

      ${statCard(
        "TOTAL EVENTS",
        events.length,
        "All created events",
        "▣"
      )}

      ${statCard(
        "PUBLISHED",
        published,
        "Visible to participants",
        "↗"
      )}

      ${statCard(
        "REGISTRATIONS",
        registrations.length,
        "All submissions",
        "♙"
      )}

      ${statCard(
        "PENDING REVIEW",
        pending,
        "Awaiting your decision",
        "◷"
      )}

    </section>

    <section class="section-heading">

      <div>
        <div class="eyebrow">EVENT ACTIVITY</div>
        <h2>Recent Events</h2>
      </div>

      <button class="btn btn-primary" id="goEvents">
        + Create / Manage
      </button>

    </section>

    <section class="event-grid">

      ${
        recent.length
          ? recent.map(eventCard).join("")
          : `<div class="empty-state">
              <div>✦</div>
              <h3>No events yet</h3>
              <p>Create your first event and upload its poster.</p>
              <button id="firstEvent" class="btn btn-primary">
                Create First Event
              </button>
            </div>`
      }

    </section>
  `;

  $("goEvents").onclick = () => {
    currentPage = "events";
    renderPage();
  };

  const first = $("firstEvent");

  if (first) {
    first.onclick = () => {
      currentPage = "events";
      renderPage();
    };
  }

  bindEventActions();
}

/* EVENT MANAGEMENT */

function eventsPage() {
  setTitle("Event Management");

  $("pageContent").innerHTML = `

    <section class="section-heading">
      <div>
        <div class="eyebrow">CREATE · PUBLISH · MANAGE</div>
        <h2>Your Events</h2>
        <p class="muted">
          Create events, upload posters and publish.
        </p>
      </div>

      <span class="count-chip">
        ${events.length} TOTAL
      </span>
    </section>

    <section class="create-panel">

      <div class="panel-heading">
        <div class="panel-icon">+</div>
        <div>
          <h2>Create New Event</h2>
          <p>Event details and official poster artwork</p>
        </div>
      </div>

      <form id="eventForm">

        <div class="form-grid">

          <div class="field full-field">
            <label>EVENT TITLE *</label>
            <input id="eventTitle"
              maxlength="100"
              placeholder="StarMaker Singing Competition"
              required>
          </div>

          <div class="field">
            <label>EVENT DATE *</label>
            <input id="eventDate" type="date" required>
          </div>

          <div class="field">
            <label>EVENT CATEGORY</label>
            <select id="eventCategory">
              <option>Music & Singing</option>
              <option>Special Concert</option>
              <option>Competition</option>
              <option>Birthday Celebration</option>
              <option>Other</option>
            </select>
          </div>

          <div class="field full-field">
            <label>EVENT DESCRIPTION</label>
            <textarea id="eventDetails"
              rows="4"
              maxlength="1500"
              placeholder="Enter event timing, venue and instructions...">
            </textarea>
          </div>

        </div>

        <div class="upload-section">

          <div class="upload-copy">
            <b>EVENT POSTER</b>
            <span>PNG, JPG or WEBP · Maximum 5 MB</span>
          </div>

          <label class="upload-drop" for="eventPoster">

            <input id="eventPoster"
              type="file"
              accept="image/png,image/jpeg,image/webp">

            <span class="upload-icon">↑</span>

            <b>Choose Event Poster</b>

            <small>
              Select poster from your mobile gallery
            </small>

          </label>

          <div id="posterPreview"
            class="poster-preview hidden">
          </div>

        </div>

        <div class="publish-row">

          <label class="switch-label">

            <input id="publishNow" type="checkbox">

            <span class="switch"></span>

            <span>
              <b>Publish event immediately</b>
              <small>
                Make event visible after saving
              </small>
            </span>

          </label>

          <button id="createEventBtn"
            class="btn btn-primary create-btn"
            type="submit">
            Save Event →
          </button>

        </div>

        <p class="form-footnote">
          Poster uploads to Firebase Storage.
          Its URL is saved in the Firestore event document.
        </p>

      </form>

    </section>

    <section class="section-heading list-heading">
      <div>
        <div class="eyebrow">EVENT LIBRARY</div>
        <h2>Published & Draft Events</h2>
      </div>

      <input id="eventSearch"
        class="search-input"
        placeholder="Search events...">
    </section>

    <section id="allEvents" class="event-grid">

      ${
        events.length
          ? events.map(eventCard).join("")
          : `<div class="empty-state">
              <h3>Your event library is empty</h3>
            </div>`
      }

    </section>
  `;

  $("eventPoster").onchange = previewPoster;
  $("eventForm").onsubmit = createEvent;

  $("eventSearch").oninput = e => {
    const query = e.target.value.toLowerCase();

    const filtered = events.filter(event =>
      (event.title || event.eventName || "")
        .toLowerCase()
        .includes(query)
    );

    $("allEvents").innerHTML = filtered.length
      ? filtered.map(eventCard).join("")
      : `<div class="empty-state">No matching events found.</div>`;

    bindEventActions();
  };

  bindEventActions();
}

/* POSTER PREVIEW */

function previewPoster(e) {
  const file = e.target.files?.[0];
  const preview = $("posterPreview");

  if (posterPreviewURL) {
    URL.revokeObjectURL(posterPreviewURL);
    posterPreviewURL = null;
  }

  if (!file) {
    preview.classList.add("hidden");
    preview.innerHTML = "";
    return;
  }

  const allowed = [
    "image/png",
    "image/jpeg",
    "image/webp"
  ];

  if (!allowed.includes(file.type)) {
    e.target.value = "";
    notify("Only PNG, JPG and WEBP images are allowed.", true);
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    e.target.value = "";
    notify("Poster must be smaller than 5 MB.", true);
    return;
  }

  posterPreviewURL = URL.createObjectURL(file);

  preview.innerHTML = `
    <img src="${posterPreviewURL}" alt="Poster preview">

    <div>
      <b>${escapeHTML(file.name)}</b>

      <small>
        ${(file.size / 1048576).toFixed(2)} MB
        · Ready to upload
      </small>

      <button type="button"
        id="removePoster"
        class="text-button">
        Remove Poster
      </button>
    </div>
  `;

  preview.classList.remove("hidden");

  $("removePoster").onclick = () => {
    $("eventPoster").value = "";

    URL.revokeObjectURL(posterPreviewURL);
    posterPreviewURL = null;

    preview.innerHTML = "";
    preview.classList.add("hidden");
  };
}

/* CREATE EVENT + UPLOAD POSTER */

async function createEvent(e) {
  e.preventDefault();

  const button = $("createEventBtn");

  const title = $("eventTitle").value.trim();
  const date = $("eventDate").value;
  const details = $("eventDetails").value.trim();
  const category = $("eventCategory").value;
  const file = $("eventPoster").files?.[0] || null;
  const publish = $("publishNow").checked;

  if (!title || !date) {
    notify("Event title and date are required.", true);
    return;
  }

  button.disabled = true;
  button.textContent = "Saving event...";

  let eventRef = null;

  try {

    /* First save event as unpublished draft */

    eventRef = await addDoc(
      collection(db, "events"),
      {
        title,
        eventName: title,
        date,
        details,
        category,
        published: false,
        posterUrl: "",
        posterPath: "",
        registrationFields: [],
        createdBy: currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    );

    let posterUrl = "";
    let posterPath = "";

    /* Upload selected poster */

    if (file) {

      button.textContent = "Uploading poster...";

      const safeName = file.name
        .replace(/[^a-zA-Z0-9._-]/g, "_")
        .slice(-90);

      posterPath =
        "event-posters/" +
        eventRef.id + "/" +
        Date.now() + "-" + safeName;

      const posterRef = ref(storage, posterPath);

      await uploadBytes(
        posterRef,
        file,
        { contentType: file.type }
      );

      posterUrl = await getDownloadURL(posterRef);
    }

    /* Save poster URL and publish status */

    button.textContent = "Publishing event...";

    await updateDoc(eventRef, {
      posterUrl,
      posterPath,
      published: publish,
      updatedAt: serverTimestamp()
    });

    $("eventForm").reset();

    if (posterPreviewURL) {
      URL.revokeObjectURL(posterPreviewURL);
      posterPreviewURL = null;
    }

    await loadData();
    eventsPage();

    notify(
      publish
        ? "Event published successfully with poster!"
        : "Event saved successfully as draft."
    );

  } catch (error) {

    console.error(error);

    notify(
      "Event error: " + error.message,
      true
    );

    try {
      await loadData();
      eventsPage();
    } catch (refreshError) {
      console.error(refreshError);
    }

  } finally {

    const currentButton = $("createEventBtn");

    if (currentButton) {
      currentButton.disabled = false;
      currentButton.textContent = "Save Event →";
    }
  }
}

/* EVENT ACTIONS */

function bindEventActions() {

  document.querySelectorAll("[data-toggle]").forEach(button => {

    button.onclick = async () => {

      const event = events.find(
        item => item.id === button.dataset.toggle
      );

      if (!event) return;

      button.disabled = true;

      try {

        await updateDoc(
          doc(db, "events", event.id),
          {
            published: !event.published,
            updatedAt: serverTimestamp()
          }
        );

        await loadData();
        renderPage();

        notify(
          event.published
            ? "Event unpublished."
            : "Event published."
        );

      } catch (error) {
        notify(error.message, true);
        button.disabled = false;
      }
    };
  });

  document.querySelectorAll("[data-delete]").forEach(button => {

    button.onclick = async () => {

      const event = events.find(
        item => item.id === button.dataset.delete
      );

      if (!event) return;

      if (!confirm("Delete this event permanently?")) return;

      button.disabled = true;

      try {

        await deleteDoc(doc(db, "events", event.id));

        await loadData();
        renderPage();

        notify("Event deleted.");

      } catch (error) {
        notify(error.message, true);
        button.disabled = false;
      }
    };
  });
}

/* REGISTRATIONS */

function registrationsPage() {
  setTitle("Registrations");

  const rows = registrations.map(r => `
    <tr>

      <td>
        <b>${escapeHTML(r.applicantName || "—")}</b>
        <small>${escapeHTML(r.uid || "")}</small>
      </td>

      <td>${escapeHTML(r.eventName || r.eventId || "—")}</td>

      <td>${escapeHTML(r.profileId || "—")}</td>

      <td>${escapeHTML(r.roomNumber || "—")}</td>

      <td>
        <span class="status-pill ${
          r.status === "Approved"
            ? "published"
            : r.status === "Rejected"
              ? "rejected"
              : "draft"
        }">
          ${escapeHTML(r.status || "Submitted")}
        </span>
      </td>

      <td>
        <div class="table-actions">

          <button class="btn btn-approve"
            data-status="${escapeHTML(r.id)}"
            data-value="Approved">
            Approve
          </button>

          <button class="btn btn-danger-soft"
            data-status="${escapeHTML(r.id)}"
            data-value="Rejected">
            Reject
          </button>

        </div>
      </td>

    </tr>
  `).join("");

  $("pageContent").innerHTML = `

    <section class="section-heading">

      <div>
        <div class="eyebrow">PARTICIPANT APPLICATIONS</div>
        <h2>Registration Review</h2>
        <p class="muted">
          Review and manage participant registrations.
        </p>
      </div>

      <button id="exportCSV" class="btn btn-secondary">
        ↓ Export CSV
      </button>

    </section>

    <section class="table-panel">

      <div class="table-scroll">

        <table>

          <thead>
            <tr>
              <th>APPLICANT</th>
              <th>EVENT</th>
              <th>PROFILE ID</th>
              <th>ROOM</th>
              <th>STATUS</th>
              <th>REVIEW</th>
            </tr>
          </thead>

          <tbody>
            ${
              rows ||
              `<tr>
                <td colspan="6" class="table-empty">
                  No registrations received yet.
                </td>
              </tr>`
            }
          </tbody>

        </table>

      </div>

    </section>
  `;

  $("exportCSV").onclick = exportCSV;

  document.querySelectorAll("[data-status]").forEach(button => {

    button.onclick = async () => {

      button.disabled = true;

      try {

        await updateDoc(
          doc(db, "registrations", button.dataset.status),
          {
            status: button.dataset.value,
            reviewedAt: serverTimestamp()
          }
        );

        await loadData();
        registrationsPage();

        notify("Registration updated.");

      } catch (error) {
        notify(error.message, true);
        button.disabled = false;
      }
    };
  });
}

/* CSV EXPORT */

function exportCSV() {

  const columns = [
    "applicantName",
    "eventName",
    "eventId",
    "profileId",
    "idLevel",
    "roomNumber",
    "uid",
    "status"
  ];

  const csv = [
    columns.join(","),

    ...registrations.map(row =>
      columns.map(key =>
        '"' + String(row[key] ?? "").replace(/"/g, '""') + '"'
      ).join(",")
    )

  ].join("\r\n");

  const blob = new Blob(
    ["\uFEFF" + csv],
    { type: "text/csv;charset=utf-8" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "starmaker-registrations.csv";
  link.click();

  URL.revokeObjectURL(url);
}

/* PAGE ROUTING */

function renderPage() {

  if (currentPage === "dashboard") {
    dashboardPage();
  } else if (currentPage === "events") {
    eventsPage();
  } else {
    registrationsPage();
  }
}

/* START APPLICATION */

async function startDashboard() {

  showShell();

  try {

    await loadData();
    renderPage();

  } catch (error) {

    console.error(error);

    $("pageContent").innerHTML = `
      <div class="error-panel">
        <h2>Dashboard could not load</h2>
        <p>${escapeHTML(error.message)}</p>
        <button id="retry" class="btn btn-primary">
          Retry
        </button>
      </div>
    `;

    $("retry").onclick = startDashboard;
  }
}

/* AUTH STATE */

onAuthStateChanged(auth, async user => {

  currentUser = user;

  if (!user) {
    showLogin();
    return;
  }

  if (
    (user.email || "").trim().toLowerCase() !== OWNER_EMAIL
  ) {

    await signOut(auth);
    showLogin();

    if ($("loginError")) {
      $("loginError").textContent =
        "Access denied. Owner account only.";
    }

    return;
  }

  await startDashboard();
});
