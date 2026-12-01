import {
  renderFormBuilder,
  bindFormBuilder
} from "./form-builder.js";
import { auth, db, storage } from "./firebase.js";

import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "firebase/auth";

import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  serverTimestamp,
  query,
  orderBy
} from "firebase/firestore";

import {
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from "firebase/storage";

import "./style.css";

const app = document.getElementById("app");

let currentUser = null;
let activePage = "dashboard";
let editingEventId = null;
let selectedPoster = null;

const esc = value => String(value ?? "").replace(
  /[&<>"']/g,
  char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]
);

const notify = message => alert(message);

function loginScreen() {
  app.innerHTML = `
    <section class="login-wrap">
      <div class="login-card">
        <div class="brand-logo">SM</div>
        <h1>StarMaker</h1>
        <p class="muted">EVENT OWNER CONTROL PANEL</p>

        <form id="loginForm">
          <label>OWNER EMAIL</label>
          <input id="email" type="email"
            placeholder="Owner email" required>

          <label>PASSWORD</label>
          <input id="password" type="password"
            placeholder="Password" required>

          <button class="primary full" type="submit">
            SIGN IN
          </button>
          <p id="loginError" class="error"></p>
        </form>
      </div>
    </section>
  `;

  document.getElementById("loginForm")
    .addEventListener("submit", async e => {
      e.preventDefault();

      const email = document.getElementById("email").value.trim();
      const password = document.getElementById("password").value;

      try {
        await signInWithEmailAndPassword(auth, email, password);
      } catch (error) {
        document.getElementById("loginError").textContent =
          error.message;
      }
    });
}

function shell() {
  app.innerHTML = `
    <div class="layout">
      <aside class="sidebar">
        <div class="side-brand">
          <div class="brand-logo small">SM</div>
          <div>
            <strong>StarMaker</strong>
            <small>OWNER PANEL</small>
          </div>
        </div>

        <nav>
          <button data-page="dashboard">▦ Dashboard</button>
          <button data-page="events">▣ Manage Events</button>
          <button data-page="create">＋ Create Event</button>
          <button data-page="registrations">☷ Registrations</button>
        </nav>

        <div class="side-bottom">
          <small>${esc(currentUser.email)}</small>
          <button id="logout" class="logout">Sign Out</button>
        </div>
      </aside>

      <main class="main-content">
        <header class="topbar">
          <div>
            <h2 id="pageTitle">Dashboard</h2>
            <p>StarMaker Official Event Management</p>
          </div>
          <span class="admin-tag">OWNER ACCESS</span>
        </header>

        <section id="content"></section>
      </main>
    </div>
  `;

  document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => {
      navigate(button.dataset.page);
    });
  });

  document.getElementById("logout").onclick = async () => {
    await signOut(auth);
  };

  navigate(activePage);
}

function navigate(page) {
  activePage = page;

  const titles = {
    dashboard: "Dashboard",
    events: "Manage Events",
    create: editingEventId ? "Edit Event" : "Create Event",
    registrations: "Registrations"
  };

  document.getElementById("pageTitle").textContent =
    titles[page] || "Dashboard";

  if (page === "dashboard") dashboard();
  if (page === "events") eventsPage();
  if (page === "create") createEventPage();
  if (page === "registrations") registrationsPage();
}

function content() {
  return document.getElementById("content");
}

async function getEvents() {
  const snapshot = await getDocs(
    query(collection(db, "events"), orderBy("createdAt", "desc"))
  );
  return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
}

async function getRegistrations() {
  const snapshot = await getDocs(
    query(collection(db, "registrations"), orderBy("submittedAt", "desc"))
  );
  return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
}

async function dashboard() {
  content().innerHTML = `<div class="loading">Loading dashboard...</div>`;

  try {
    const [eventData, registrationData] = await Promise.all([
      getEvents(),
      getRegistrations()
    ]);

    const published = eventData.filter(e => e.published).length;
    const pending = registrationData.filter(
      r => r.status === "Submitted"
    ).length;

    content().innerHTML = `
      <div class="stats-grid">
        <div class="stat-card">
          <span>Total Events</span>
          <strong>${eventData.length}</strong>
        </div>
        <div class="stat-card">
          <span>Published Events</span>
          <strong>${published}</strong>
        </div>
        <div class="stat-card">
          <span>Total Registrations</span>
          <strong>${registrationData.length}</strong>
        </div>
        <div class="stat-card">
          <span>Pending Requests</span>
          <strong>${pending}</strong>
        </div>
      </div>

      <div class="panel">
        <div class="section-head">
          <h3>Recent Events</h3>
          <button class="primary" id="newEvent">+ Create Event</button>
        </div>
        ${eventData.slice(0, 5).map(event => `
          <div class="event-row">
            <div>
              <strong>${esc(event.title)}</strong>
              <small>${esc(event.date || "Date not set")}</small>
            </div>
            <span class="status ${event.published ? "approved" : "pending"}">
              ${event.published ? "Published" : "Unpublished"}
            </span>
          </div>
        `).join("") || "<p>No events created yet.</p>"}
      </div>
    `;

    document.getElementById("newEvent").onclick = () => {
      editingEventId = null;
      navigate("create");
    };
  } catch (error) {
    content().innerHTML = `<p class="error">${esc(error.message)}</p>`;
  }
}

async function eventsPage() {
  content().innerHTML = `<div class="loading">Loading events...</div>`;

  try {
    const data = await getEvents();

    content().innerHTML = `
      <div class="section-head">
        <h3>All Events</h3>
        <button class="primary" id="newEvent">+ Create Event</button>
      </div>

      <div class="event-grid">
        ${data.map(event => `
          <article class="panel event-card">
            ${event.posterUrl
              ? `<img class="poster" src="${esc(event.posterUrl)}" alt="Event poster">`
              : `<div class="poster-placeholder">NO POSTER</div>`}
            <h3>${esc(event.title)}</h3>
            <p>${esc(event.details)}</p>
            <small>${esc(event.date || "Date not set")}</small>
            <p>
              <span class="status ${event.published ? "approved" : "pending"}">
                ${event.published ? "Published" : "Unpublished"}
              </span>
            </p>
            <div class="actions">
              <button class="secondary edit" data-id="${event.id}">Edit</button>
              <button class="primary toggle" data-id="${event.id}">
                ${event.published ? "Unpublish" : "Publish"}
              </button>
            </div>
          </article>
        `).join("") || "<p>No events available.</p>"}
      </div>
    `;

    document.getElementById("newEvent").onclick = () => {
      editingEventId = null;
      navigate("create");
    };

    document.querySelectorAll(".edit").forEach(button => {
      button.onclick = () => {
        editingEventId = button.dataset.id;
        navigate("create");
      };
    });

    document.querySelectorAll(".toggle").forEach(button => {
      button.onclick = async () => {
        try {
          const event = data.find(e => e.id === button.dataset.id);
          await updateDoc(doc(db, "events", event.id), {
            published: !event.published,
            updatedAt: serverTimestamp()
          });
          eventsPage();
        } catch (error) {
          notify(error.message);
        }
      };
    });
  } catch (error) {
    content().innerHTML = `<p class="error">${esc(error.message)}</p>`;
  }
}

async function createEventPage() {
  let event = null;

  if (editingEventId) {
    const snapshot = await getDoc(doc(db, "events", editingEventId));
    if (!snapshot.exists()) {
      editingEventId = null;
    } else {
      event = snapshot.data();
    }
  }

  content().innerHTML = `
    <div class="panel form-panel">
      <h3>${event ? "Edit Event" : "Create New Event"}</h3>

      <form id="eventForm">
        <label>EVENT NAME</label>
        <input id="eventTitle" required maxlength="120"
          value="${esc(event?.title || "")}"
          placeholder="Enter event name">

        <label>EVENT DETAILS</label>
        <textarea id="eventDetails" rows="4"
          placeholder="Enter event description">${esc(event?.details || "")}</textarea>

        <label>EVENT DATE</label>
        <input id="eventDate" type="date"
          value="${esc(event?.date || "")}">

        <label>EVENT POSTER</label>
        <input id="poster" type="file"
          accept="image/png,image/jpeg,image/webp">

        ${event?.posterUrl
          ? `<img class="poster-preview" src="${esc(event.posterUrl)}" alt="Current poster">`
          : ""}

        <label>REGISTRATION FORM FIELDS</label>
        <p class="muted">
          Select which details should be collected.
          App support for these settings requires the matching Android update.
        </p>

        ${[
          ["applicantName", "User Name"],
          ["profileId", "StarMaker ID Number"],
          ["idLevel", "ID Level"],
          ["roomNumber", "Room Number"]
        ].map(([key, label]) => `
          <label class="check-row">
            <input type="checkbox" name="fields" value="${key}"
              ${(event?.registrationFields || [
                "applicantName", "profileId", "idLevel", "roomNumber"
              ]).includes(key) ? "checked" : ""}>
            ${label}
          </label>
        `).join("")}

        <label class="check-row">
          <input id="published" type="checkbox"
            ${event?.published ? "checked" : ""}>
          Publish event immediately
        </label>

        <button class="primary full" type="submit">
          ${event ? "SAVE CHANGES" : "CREATE EVENT"}
        </button>
        <button class="secondary full" type="button" id="cancel">
          CANCEL
        </button>
      </form>
    </div>
  `;

  document.getElementById("cancel").onclick = () => {
    editingEventId = null;
    navigate("events");
  };

  document.getElementById("eventForm").onsubmit = async e => {
    e.preventDefault();

    const title = document.getElementById("eventTitle").value.trim();
    const details = document.getElementById("eventDetails").value.trim();
    const date = document.getElementById("eventDate").value;
    const published = document.getElementById("published").checked;

    const registrationFields = [
      ...document.querySelectorAll('input[name="fields"]:checked')
    ].map(input => input.value);

    if (!title) return notify("Enter event name.");
    if (!registrationFields.length) {
      return notify("Select at least one registration field.");
    }

    const saveButton = e.submitter;
    saveButton.disabled = true;
    saveButton.textContent = "SAVING...";

    try {
      const eventId = editingEventId || doc(collection(db, "events")).id;
      let posterUrl = event?.posterUrl || "";
      let posterPath = event?.posterPath || "";

      const file = document.getElementById("poster").files[0];

      if (file) {
        if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
          throw new Error("Only PNG, JPG and WEBP images are allowed.");
        }

        if (file.size > 5 * 1024 * 1024) {
          throw new Error("Poster size must be 5 MB or less.");
        }

        const path = `event-posters/${eventId}/${Date.now()}-${file.name}`;
        const fileRef = ref(storage, path);

        await uploadBytes(fileRef, file, {
          contentType: file.type
        });

        posterUrl = await getDownloadURL(fileRef);
        posterPath = path;
      }

      const payload = {
        title,
        eventName: title,
        details,
        date,
        posterUrl,
        posterPath,
        registrationFields,
        published,
        updatedAt: serverTimestamp()
      };

      if (editingEventId) {
        await updateDoc(doc(db, "events", eventId), payload);
      } else {
        await import("firebase/firestore").then(({ setDoc }) =>
          setDoc(doc(db, "events", eventId), {
            ...payload,
            createdAt: serverTimestamp(),
            createdBy: currentUser.uid
          })
        );
      }

      notify("Event saved successfully.");
      editingEventId = null;
      navigate("events");
    } catch (error) {
      notify(error.message);
      saveButton.disabled = false;
      saveButton.textContent = event ? "SAVE CHANGES" : "CREATE EVENT";
    }
  };
}

async function registrationsPage() {
  content().innerHTML = `<div class="loading">Loading registrations...</div>`;

  try {
    const data = await getRegistrations();

    content().innerHTML = `
      <div class="section-head">
        <h3>Submitted Applications (${data.length})</h3>
      </div>

      <div class="panel table-panel">
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Registration No.</th>
                <th>Applicant</th>
                <th>StarMaker ID</th>
                <th>Level</th>
                <th>Room</th>
                <th>Event</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${data.map(r => `
                <tr>
                  <td>${esc(r.registrationNumber)}</td>
                  <td>${esc(r.applicantName)}</td>
                  <td>${esc(r.profileId)}</td>
                  <td>${esc(r.idLevel)}</td>
                  <td>${esc(r.roomNumber)}</td>
                  <td>${esc(r.eventName)}</td>
                  <td><span class="status ${
                    r.status === "Approved" ? "approved" :
                    r.status === "Rejected" ? "rejected" : "pending"
                  }">${esc(r.status)}</span></td>
                  <td>
                    <button class="secondary details" data-id="${r.id}">View</button>
                    <button class="approve" data-id="${r.id}">✓</button>
                    <button class="reject" data-id="${r.id}">✕</button>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
        ${data.length ? "" : "<p>No registrations received yet.</p>"}
      </div>

      <div id="registrationDetails"></div>
    `;

    document.querySelectorAll(".details").forEach(button => {
      button.onclick = () => {
        const r = data.find(item => item.id === button.dataset.id);
        document.getElementById("registrationDetails").innerHTML = `
          <div class="panel">
            <h3>Registration Details</h3>
            <p><b>Registration:</b> ${esc(r.registrationNumber)}</p>
            <p><b>Applicant:</b> ${esc(r.applicantName)}</p>
            <p><b>StarMaker ID:</b> ${esc(r.profileId)}</p>
            <p><b>ID Level:</b> ${esc(r.idLevel)}</p>
            <p><b>Room Number:</b> ${esc(r.roomNumber)}</p>
            <p><b>Event:</b> ${esc(r.eventName)}</p>
            <p><b>User UID:</b> ${esc(r.uid)}</p>
            <p><b>Status:</b> ${esc(r.status)}</p>
          </div>
        `;
      };
    });

    async function setStatus(id, status) {
      try {
        await updateDoc(doc(db, "registrations", id), {
          status,
          reviewedAt: serverTimestamp(),
          reviewedBy: currentUser.uid
        });
        notify(`Registration ${status}.`);
        registrationsPage();
      } catch (error) {
        notify(error.message);
      }
    }

    document.querySelectorAll(".approve").forEach(button => {
      button.onclick = () => setStatus(button.dataset.id, "Approved");
    });

    document.querySelectorAll(".reject").forEach(button => {
      button.onclick = () => setStatus(button.dataset.id, "Rejected");
    });
  } catch (error) {
    content().innerHTML = `<p class="error">${esc(error.message)}</p>`;
  }
}

onAuthStateChanged(auth, async user => {
  currentUser = user;

  if (!user) {
    loginScreen();
    return;
  }

  try {
    const adminDoc = await getDoc(doc(db, "admins", user.uid));

    if (!adminDoc.exists() || adminDoc.data().active !== true) {
      await signOut(auth);
      app.innerHTML = `
        <section class="login-wrap">
          <div class="login-card">
            <h2>Access Not Authorized</h2>
            <p>Your account is not registered as an Owner.</p>
          </div>
        </section>
      `;
      return;
    }

    shell();
  } catch (error) {
    await signOut(auth);
    app.innerHTML = `<p class="error">${esc(error.message)}</p>`;
  }
});
