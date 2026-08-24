import {
  browserLocalPersistence,
  setPersistence,
  type Auth,
} from "firebase/auth";

const PROFILE_STORAGE_KEY = "hhk_auth_profile";

export interface StoredAuthProfile {
  uid: string;
  fullName: string;
  phoneNumber: string;
}

export function enableLocalAuthPersistence(auth: Auth): Promise<void> {
  return setPersistence(auth, browserLocalPersistence);
}

export function readStoredAuthProfile(): StoredAuthProfile | null {
  if (typeof window === "undefined") return null;

  try {
    const value = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!value) return null;
    const profile = JSON.parse(value) as Partial<StoredAuthProfile>;
    if (
      typeof profile.uid !== "string" ||
      typeof profile.fullName !== "string" ||
      typeof profile.phoneNumber !== "string"
    ) {
      return null;
    }
    return profile as StoredAuthProfile;
  } catch {
    return null;
  }
}

export function writeStoredAuthProfile(profile: StoredAuthProfile): void {
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Firebase remains the session source of truth if storage is unavailable.
  }
}

export function clearStoredAuthProfile(): void {
  try {
    window.localStorage.removeItem(PROFILE_STORAGE_KEY);
  } catch {
    // Storage may be unavailable in privacy-focused browsing modes.
  }
}
