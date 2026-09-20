import { getAuth, type Auth } from "firebase/auth";
import { firebaseApp } from "./client";

let authInstance: Auth | undefined;

export function getFirebaseAuth(): Auth {
  if (typeof window === "undefined") {
    throw new Error(
      "Firebase Authentication is only available in the browser.",
    );
  }

  if (!authInstance) {
    authInstance = getAuth(firebaseApp);
    authInstance.useDeviceLanguage();
  }

  return authInstance;
}

export async function getFirebaseIdToken(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  try {
    const auth = getFirebaseAuth();
    await auth.authStateReady();
    const user = auth.currentUser;
    // Firebase refreshes expired/soon-to-expire tokens; never use a stored token.
    return user ? await user.getIdToken() : null;
  } catch {
    return null;
  }
}
