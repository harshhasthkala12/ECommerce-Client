import {
  getDownloadURL,
  getStorage,
  ref,
  uploadBytesResumable,
} from "firebase/storage";
import { firebaseApp } from "./client";

/** Uses the existing Firebase app/session; guest access is governed by bucket rules. */
export async function uploadCustomizationImage(
  source: string,
  path: string,
): Promise<string> {
  if (!firebaseApp.options.storageBucket) {
    throw new Error(
      "Image uploads are unavailable: Firebase Storage is not configured.",
    );
  }
  if (!/^data:image\/(jpeg|png|webp|gif);base64,/i.test(source)) {
    throw new Error(
      "A saved customization image is no longer available. Remove and re-add that item with the image selected again.",
    );
  }
  const blob = await fetch(source).then((r) => r.blob());

  const MAX_SIZE = 20 * 1024 * 1024; // 20MB

  if (blob.size > MAX_SIZE) {
    throw new Error("Image exceeds the 20 MB upload limit.");
  }
  const storage = getStorage(firebaseApp, firebaseApp.options.storageBucket);
  storage.maxUploadRetryTime = 60_000;
  storage.maxOperationRetryTime = 30_000;
  const task = uploadBytesResumable(ref(storage, path), blob, {
    contentType: blob.type,
  });
  // Bound the entire operation, including download URL resolution, so checkout unlocks on failure.
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      task.cancel();
      reject(
        new Error(
          "Image upload timed out. Your bag is safe; please try again.",
        ),
      );
    }, 90_000);
    void (async () => {
      try {
        const snapshot = await task;
        resolve(await getDownloadURL(snapshot.ref));
      } catch (error) {
        reject(error);
      } finally {
        clearTimeout(timeout);
      }
    })();
  });
}
