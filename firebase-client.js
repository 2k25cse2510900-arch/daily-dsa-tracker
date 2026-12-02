const ready = (async () => {
  let stage = "firebase-config";
  try {
    const response = await fetch("/api/firebase-config", { credentials: "same-origin" });
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "Google sign-in is not configured.");
    const config = await response.json();
    stage = "firebase-sdk-load";
    const [
      { getApps, initializeApp },
      {
        browserLocalPersistence,
        createUserWithEmailAndPassword,
        getAuth,
        GoogleAuthProvider,
        onAuthStateChanged,
        sendPasswordResetEmail,
        setPersistence,
        signInWithEmailAndPassword,
        signInWithPopup,
        signOut,
        updateProfile
      }
    ] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js")
    ]);
    const app = getApps().length ? getApps()[0] : initializeApp(config);
    const auth = getAuth(app);
    stage = "firebase-auth-persistence";
    await setPersistence(auth, browserLocalPersistence);
    if (typeof auth.authStateReady === "function") {
      await auth.authStateReady();
    }
    console.info("[member-auth]", { stage: "firebase-client-ready", outcome: "passed" });
    return {
      auth,
      GoogleAuthProvider,
      onAuthStateChanged,
      signInWithPopup,
      signInWithEmailAndPassword,
      createUserWithEmailAndPassword,
      sendPasswordResetEmail,
      updateProfile,
      signOut
    };
  } catch (error) {
    console.warn("[member-auth]", { stage, outcome: "failed", code: error?.code || "initialization-error" });
    throw error;
  }
})();

window.memberFirebaseAuth = {
  ready,
  async signIn() {
    const { auth, GoogleAuthProvider, signInWithPopup } = await ready;
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    let stage = "popup";
    try {
      console.info("[member-auth]", { stage, outcome: "started" });
      const result = await signInWithPopup(auth, provider);
      console.info("[member-auth]", { stage, outcome: "completed" });
      stage = "id-token-retrieval";
      const idToken = await result.user.getIdToken(true);
      console.info("[member-auth]", { stage, outcome: "completed" });
      return { idToken, uid: result.user.uid };
    } catch (error) {
      console.warn("[member-auth]", { stage, outcome: "failed", code: error?.code || "unknown" });
      throw error;
    }
  },
  async signInWithEmail(email, password) {
    const { auth, signInWithEmailAndPassword } = await ready;
    const result = await signInWithEmailAndPassword(auth, email, password);
    const idToken = await result.user.getIdToken(true);
    return { idToken, uid: result.user.uid };
  },
  async signUpWithEmail(email, password, displayName = "") {
    const { auth, createUserWithEmailAndPassword, updateProfile } = await ready;
    const result = await createUserWithEmailAndPassword(auth, email, password);
    if (displayName && typeof displayName === "string" && displayName.trim()) {
      await updateProfile(result.user, { displayName: displayName.trim() }).catch(() => { });
    }
    const idToken = await result.user.getIdToken(true);
    return { idToken, uid: result.user.uid };
  },
  async resetPassword(email) {
    const { auth, sendPasswordResetEmail } = await ready;
    await sendPasswordResetEmail(auth, email);
  },
  async getCurrentIdToken(forceRefresh = false) {
    const { auth } = await ready;
    if (typeof auth.authStateReady === "function") {
      await auth.authStateReady();
    }
    if (!auth.currentUser) return null;
    try {
      return await auth.currentUser.getIdToken(Boolean(forceRefresh));
    } catch (error) {
      if (forceRefresh) {
        return auth.currentUser.getIdToken(false).catch(() => null);
      }
      throw error;
    }
  },
  onAuthStateChanged(callback) {
    if (typeof callback !== "function") return () => { };
    let unsubscribe = () => { };
    let disposed = false;
    ready.then(({ auth, onAuthStateChanged: subscribe }) => {
      if (disposed || typeof subscribe !== "function") return;
      unsubscribe = subscribe(auth, callback);
    }).catch(() => { });
    return () => {
      disposed = true;
      unsubscribe();
    };
  },
  async signOut() {
    const { auth, signOut } = await ready;
    await signOut(auth);
  }
};
