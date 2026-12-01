onAuthStateChanged(auth, async user => {
  currentUser = user;

  if (!user) {
    loginScreen();
    return;
  }

  const ownerEmail = "tzindahai15@gmail.com";

  if (
    (user.email || "").trim().toLowerCase() !== ownerEmail
  ) {
    await signOut(auth);
    loginScreen();

    const error = document.getElementById("loginError");
    if (error) {
      error.textContent = "Access denied. Owner Gmail only.";
    }
    return;
  }

  shell();
});
