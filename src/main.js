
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

const OWNER_EMAIL = "bg7940960@gmail.com";
const app = document.getElementById("app");

let currentUser = null;

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showError(message) {
  const el = document.getElementById("message");
  if (el) el.textContent = message;
}

function loginScreen() {
  app.innerHTML = `
    <div style="max-width:420px;margin:60px auto;padding:25px;
      background:#17182a;color:white;border-radius:15px;
      font-family:Arial">

      <h2>StarMaker Owner Panel</h2>
      <p>Official Owner Login</p>

      <form id="loginForm">
        <input id="email" type="email"
          placeholder="Owner Gmail" required
          style="width:100%;padding:13px;margin:10px 0;
          box-sizing:border-box">

        <input id="password" type="password"
          placeholder="Password" required
          style="width:100%;padding:13px;margin:10px 0;
          box-sizing:border-box">

        <button style="width:100%;padding:13px;
          background:#a855f7;color:white;border:0;
          border-radius:8px">
          Login
        </button>
      </form>

      <p id="message" style="color:#ff7777"></p>
    </div>
  `;

  document.getElementById("loginForm")
    .addEventListener("submit", async event => {
      event.preventDefault();

      const email = document.getElementById("email")
        .value.trim().toLowerCase();

      const password = document.getElementById("password").value;

      if (email !== OWNER_EMAIL) {
        showError("Access denied: Owner Gmail only.");
        return;
      }

      try {
        await signInWithEmailAndPassword(
          auth, email, password
        );
      } catch (error) {
        showError(error.message);
      }
    });
}

async function loadEvents() {
  const snapshot = await getDocs(collection(db, "events"));

  const rows = snapshot.docs.map(item => {
    const event = item.data();

    return `
      <tr>
        <td>${escapeHTML(event.title || event.eventName || "")}</td>
        <td>${escapeHTML(event.date || "")}</td>
        <td>${event.published ? "Published" : "Unpublished"}</td>
        <td>
          <button data-toggle="${item.id}">
            ${event.published ? "Unpublish" : "Publish"}
          </button>
          <button data-delete="${item.id}">Delete</button>
        </td>
      </tr>
    `;
  }).join("");

  document.getElementById("eventsList").innerHTML =
    rows || "<tr><td colspan='4'>No events found</td></tr>";

  document.querySelectorAll("[data-toggle]").forEach(button => {
    button.addEventListener("click", async () => {
      const id = button.dataset.toggle;
      const item = snapshot.docs.find(x => x.id === id);

      if (!item) return;

      await updateDoc(doc(db, "events", id), {
        published: !item.data().published,
        updatedAt: serverTimestamp()
      });

      await loadEvents();
    });
  });

  document.querySelectorAll("[data-delete]").forEach(button => {
    button.addEventListener("click", async () => {
      if (!confirm("Delete this event?")) return;

      await deleteDoc(doc(db, "events", button.dataset.delete));
      await loadEvents();
    });
  });
}

async function loadRegistrations() {
  const snapshot = await getDocs(
    collection(db, "registrations")
  );

  const rows = snapshot.docs.map(item => {
    const r = item.data();

    return `
      <tr>
        <td>${escapeHTML(r.applicantName || "")}</td>
        <td>${escapeHTML(r.eventName || r.eventId || "")}</td>
        <td>${escapeHTML(r.profileId || "")}</td>
        <td>${escapeHTML(r.status || "")}</td>
        <td>
          <button data-status="${item.id}" data-value="Approved">
            Approve
          </button>
          <button data-status="${item.id}" data-value="Rejected">
            Reject
          </button>
        </td>
      </tr>
    `;
  }).join("");

  document.getElementById("registrationsList").innerHTML =
    rows || "<tr><td colspan='5'>No registrations found</td></tr>";

  document.querySelectorAll("[data-status]").forEach(button => {
    button.addEventListener("click", async () => {
      await updateDoc(
        doc(db, "registrations", button.dataset.status),
        {
          status: button.dataset.value,
          reviewedAt: serverTimestamp()
        }
      );

      await loadRegistrations();
    });
  });

  document.getElementById("exportCSV").onclick = () => {
    const data = snapshot.docs.map(x => x.data());

    const columns = [
      "applicantName",
      "eventName",
      "profileId",
      "idLevel",
      "roomNumber",
      "uid",
      "status"
    ];

    const csv = [
      columns.join(","),
      ...data.map(row =>
        columns.map(key =>
          '"' + String(row[key] ?? "").replace(/"/g, '""') + '"'
        ).join(",")
      )
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = "registrations.csv";
    a.click();

    URL.revokeObjectURL(url);
  };
}

async function shell() {
  app.innerHTML = `
    <div style="background:#090b16;color:white;
      min-height:100vh;padding:20px;font-family:Arial">

      <h1>StarMaker Owner Panel</h1>
      <p>Welcome, ${escapeHTML(currentUser.email)}</p>

      <button id="logout">Logout</button>

      <hr>

      <h2>Create Event</h2>

      <form id="eventForm">
        <input id="eventTitle" placeholder="Event title" required>
        <input id="eventDate" type="date" required>
        <textarea id="eventDetails" placeholder="Event details"></textarea>
        <label>
          <input id="published" type="checkbox">
          Publish event
        </label>
        <button type="submit">Create Event</button>
      </form>

      <h2>Events</h2>
      <div style="overflow-x:auto">
        <table border="1" cellpadding="8">
          <thead>
            <tr>
              <th>Event</th><th>Date</th>
              <th>Status</th><th>Actions</th>
            </tr>
          </thead>
          <tbody id="eventsList"></tbody>
        </table>
      </div>

      <h2>Registrations</h2>
      <button id="exportCSV">Export CSV</button>

      <div style="overflow-x:auto">
        <table border="1" cellpadding="8">
          <thead>
            <tr>
              <th>Applicant</th><th>Event</th>
              <th>Profile ID</th><th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="registrationsList"></tbody>
        </table>
      </div>

      <p id="message"></p>
    </div>
  `;

  document.getElementById("logout").onclick = () => signOut(auth);

  document.getElementById("eventForm").onsubmit =
    async event => {
      event.preventDefault();

      try {
        const title = document.getElementById("eventTitle").value.trim();

        await addDoc(collection(db, "events"), {
          title,
          eventName: title,
          date: document.getElementById("eventDate").value,
          details: document.getElementById("eventDetails").value,
          published: document.getElementById("published").checked,
          registrationFields: [],
          createdBy: currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });

        event.target.reset();
        showError("Event created successfully.");

        await loadEvents();
      } catch (error) {
        showError(error.message);
      }
    };

  try {
    await loadEvents();
    await loadRegistrations();
  } catch (error) {
    showError("Dashboard error: " + error.message);
  }
}

onAuthStateChanged(auth, async user => {
  currentUser = user;

  if (!user) {
    loginScreen();
    return;
  }

  if (
    (user.email || "").trim().toLowerCase() !== OWNER_EMAIL
  ) {
    await signOut(auth);
    loginScreen();
    showError("Access denied. Owner Gmail only.");
    return;
  }

  await shell();
});
