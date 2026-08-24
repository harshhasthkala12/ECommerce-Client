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
    const user = getFirebaseAuth().currentUser;
    return user ? user.getIdToken() : null;
  } catch {
    return null;
  }
}
