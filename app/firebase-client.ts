"use client";
import { initializeApp, getApps } from "firebase/app";
import {
  getAuth,
  inMemoryPersistence,
  setPersistence,
  signInWithCustomToken,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  signInWithEmailAndPassword,
} from "firebase/auth";
export const enabled =
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID === "riderstory" &&
  !!process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
function client() {
  return getAuth(
    getApps()[0] ||
      initializeApp({
        projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
        apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
        appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
        authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
        messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      }),
  );
}
export async function identity(
  method: "google" | "custom" | "password",
  value = "",
  password = "",
) {
  const auth = client();
  try {
    await setPersistence(auth, inMemoryPersistence);
    const google = new GoogleAuthProvider();
    google.setCustomParameters({ prompt: "select_account" });
    const result =
      method === "custom"
        ? await signInWithCustomToken(auth, value)
        : method === "password"
          ? await signInWithEmailAndPassword(auth, value, password)
          : await signInWithPopup(auth, google);
    return await result.user.getIdToken();
  } catch (e: any) {
    throw Error(
      (
        {
          "auth/popup-blocked": "Allow popups for this site and try again.",
          "auth/popup-closed-by-user": "Google sign-in cancelled.",
          "auth/unauthorized-domain": "Open the site on an authorized domain.",
          "auth/multi-factor-auth-required":
            "Complete your existing multi-factor sign-in to continue.",
        } as Record<string, string>
      )[e.code] ||
        (method === "password"
          ? "Email or password is incorrect."
          : "Unable to sign in. Please try again."),
    );
  } finally {
    await signOut(auth);
  }
}
