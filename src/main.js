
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
  getDownloadURL,
  deleteObject
} from "firebase/storage";

const OWNER_EMAIL = "bg7940960@gmail.com";
const app = document.getElementById("app");

let currentUser = null;
let events = [];
let editingId = null;
let oldPosterPath = "";

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function message(value, error = false) {
  const el = document.getElementById("message");
  if (!el) return;
  el.textContent = value;
  el.style.color = error ? "#ff7777" : "#75e6a5";
}

function loginScreen() {
  app.innerHTML = `
    <div style="max-width:420px;margin:60px auto;padding:25px;background:#17182a;color:white;border-radius:15px;font-family:Arial">
      <h2>StarMaker Owner Panel</h2>
      <p>Official Owner Login</p>
      <form id="loginForm">
        <input id="email" type="email" placeholder="Owner Gmail" required style="width:100%;padding:13px;margin:10px 0;box-sizing:border-box">
        <input id="password" type="password" placeholder="Password" required style="width:100%;padding:13px;margin:10px 0;box-sizing:border-box">
        <button style="width:100%;padding:13px;background:#a855f7;color:white;border:0;border-radius:8px">Login</button>
      </form>
      <p id="message"></p>
    </div>
  `;

  document.getElementById("loginForm").addEventListener("submit", async e => {
    e.preventDefault();
    const email = document.getElementById("email").value.trim().toLowerCase();
    const password = document.getElementById("password").value;

    if (email !== OWNER_EMAIL) {
      message("Access denied: Owner Gmail only.", true);
      return;
    }

    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
      message(error.message, true);
    }
  });
}

async function uploadPoster(file) {
  if (!file) return null;

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Only JPG, PNG and WebP images allowed.");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Poster must be below 5 MB.");
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `event-posters/${Date.now()}-${safeName}`;
  const posterRef = ref(storage, path);

  await uploadBytes(posterRef, file, {
    contentType: file.type
  });

  return {
    url: await getDownloadURL(posterRef),
    path
  };
}

function dashboard() {
  app.innerHTML = `
    <div style="max-width:1100px;margin:auto;padding:20px;color:white;font-family:Arial">
      <header style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
        <h2>⭐ StarMaker Owner Panel</h2>
        <button id="logout" style="padding:12px;background:#ef4444;color:white;border:0;border-radius:8px">Logout</button>
      </header>

      <div style="background:#17182a;padding:20px;border-radius:15px;margin-top:20px">
        <h3 id="formTitle">Create New Event</h3>

        <form id="eventForm">
          <input id="title" placeholder="Event Title" required style="width:100%;padding:13px;margin:8px 0;box-sizing:border-box">
          <input id="date" type="date" required style="width:100%;padding:13px;margin:8px 0;box-sizing:border-box">
          <input id="time" type="time" required style="width:100%;padding:13px;margin:8px 0;box-sizing:border-box">
          <input id="venue" placeholder="Venue / Room ID" style="width:100%;padding:13px;margin:8px 0;box-sizing:border-box">
          <input id="host" placeholder="Host Name" style="width:100%;padding:13px;margin:8px 0;box-sizing:border-box">

          <label style="display:block;margin:15px 0 8px">Upload Event Poster</label>
          <input id="eventPoster" type="file" accept="image/jpeg,image/png,image/webp" style="width:100%;padding:10px;background:#292a40;border-radius:8px">

          <img id="posterPreview" alt="Poster Preview" style="display:none;width:100%;max-width:350px;margin-top:15px;border-radius:12px">

          <p id="message"></p>

          <button id="saveButton" style="width:100%;padding:14px;margin-top:15px;background:#9333ea;color:white;border:0;border-radius:8px">Publish Event</button>
          <button type="button" id="cancelEdit" style="display:none;width:100%;padding:12px;margin-top:8px">Cancel Edit</button>
        </form>
      </div>

      <h3 style="margin-top:30px">Published Events</h3>
      <div id="eventList">Loading events...</div>
    </div>
  `;

  document.getElementById("logout").onclick = () => signOut(auth);
  document.getElementById("eventPoster").addEventListener("change", previewPoster);
  document.getElementById("eventForm").addEventListener("submit", saveEvent);
  document.getElementById("cancelEdit").onclick = resetForm;

  loadEvents();
}

let previewURL = "";

function previewPoster(e) {
  const file = e.target.files[0];
  const preview = document.getElementById("posterPreview");

  if (previewURL) URL.revokeObjectURL(previewURL);

  if (!file) {
    preview.style.display = "none";
    return;
  }

  previewURL = URL.createObjectURL(file);
  preview.src = previewURL;
  preview.style.display = "block";
}

async function saveEvent(e) {
  e.preventDefault();

  const button = document.getElementById("saveButton");
  button.disabled = true;
  button.textContent = "Saving...";

  try {
    const title = document.getElementById("title").value.trim();
    const date = document.getElementById("date").value;
    const time = document.getElementById("time").value;
    const venue = document.getElementById("venue").value.trim();
    const host = document.getElementById("host").value.trim();
    const file = document.getElementById("eventPoster").files[0];

    let posterURL = "";
    let posterPath = "";

    if (file) {
      const uploaded = await uploadPoster(file);
      posterURL = uploaded.url;
      posterPath = uploaded.path;
    }

    const data = {
      title,
      date,
      time,
      venue,
      host,
      updatedAt: serverTimestamp()
    };

    if (posterURL) {
      data.posterURL = posterURL;
      data.posterPath = posterPath;
    }

    if (editingId) {
      await updateDoc(doc(db, "events", editingId), data);

      if (posterPath && oldPosterPath) {
        await deleteObject(ref(storage, oldPosterPath)).catch(() => {});
      }

      message("Event updated successfully.");
    } else {
      data.createdAt = serverTimestamp();
      data.status = "published";
      await addDoc(collection(db, "events"), data);
      message("Event published successfully.");
    }

    resetForm();
    await loadEvents();

  } catch (error) {
    message(error.message, true);
  } finally {
    button.disabled = false;
    button.textContent = editingId ? "Update Event" : "Publish Event";
  }
}

async function loadEvents() {
  const list = document.getElementById("eventList");
  if (!list) return;

  list.innerHTML = "Loading events...";

  try {
    const snapshot = await getDocs(collection(db, "events"));
    events = snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    if (!events.length) {
      list.innerHTML = "<p>No events available.</p>";
      return;
    }

    list.innerHTML = events.map(event => `
      <div style="background:#17182a;padding:18px;border-radius:12px;margin:12px 0">
        ${event.posterURL ? `
          <img src="${escapeHTML(event.posterURL)}" alt="Event Poster" style="width:100%;max-width:350px;border-radius:10px;display:block;margin-bottom:12px">
        ` : ""}
        <h3>${escapeHTML(event.title)}</h3>
        <p>Date: ${escapeHTML(event.date || "")}</p>
        <p>Time: ${escapeHTML(event.time || "")}</p>
        <p>Venue: ${escapeHTML(event.venue || "")}</p>
        <p>Host: ${escapeHTML(event.host || "")}</p>
        <button onclick="window.editEvent('${event.id}')" style="padding:10px;background:#2563eb;color:white;border:0;border-radius:6px">Edit</button>
        <button onclick="window.removeEvent('${event.id}')" style="padding:10px;background:#dc2626;color:white;border:0;border-radius:6px">Delete</button>
      </div>
    `).join("");

  } catch (error) {
    list.textContent = "Could not load events: " + error.message;
  }
}

window.editEvent = function(id) {
  const event = events.find(item => item.id === id);
  if (!event) return;

  editingId = id;
  oldPosterPath = event.posterPath || "";

  document.getElementById("title").value = event.title || "";
  document.getElementById("date").value = event.date || "";
  document.getElementById("time").value = event.time || "";
  document.getElementById("venue").value = event.venue || "";
  document.getElementById("host").value = event.host || "";

  const preview = document.getElementById("posterPreview");

  if (event.posterURL) {
    preview.src = event.posterURL;
    preview.style.display = "block";
  } else {
    preview.style.display = "none";
  }

  document.getElementById("formTitle").textContent = "Edit Event";
  document.getElementById("saveButton").textContent = "Update Event";
  document.getElementById("cancelEdit").style.display = "block";

  window.scrollTo({ top: 0, behavior: "smooth" });
};

window.removeEvent = async function(id) {
  if (!confirm("Delete this event?")) return;

  try {
    const event = events.find(item => item.id === id);

    await deleteDoc(doc(db, "events", id));

    if (event?.posterPath) {
      await deleteObject(ref(storage, event.posterPath)).catch(() => {});
    }

    await loadEvents();
  } catch (error) {
    alert(error.message);
  }
};

function resetForm() {
  editingId = null;
  oldPosterPath = "";

  document.getElementById("eventForm").reset();
  document.getElementById("posterPreview").style.display = "none";
  document.getElementById("formTitle").textContent = "Create New Event";
  document.getElementById("saveButton").textContent = "Publish Event";
  document.getElementById("cancelEdit").style.display = "none";
}

onAuthStateChanged(auth, user => {
  if (user && user.email?.toLowerCase() === OWNER_EMAIL) {
    currentUser = user;
    dashboard();
  } else {
    currentUser = null;
    if (user) signOut(auth);
    loginScreen();
  }
});
