"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { ProductCustomization } from "@/types";
import type { StoredProductCustomization } from "@/features/products";
import { isSpotifyLink } from "@/features/products";
import { CustomizationImage } from "./CustomizationImage";

const MESSAGE_LIMIT = 250;

export function CustomizationInputs({
  enabled,
  value,
  onChange,
  onReset,
  onPreparingChange,
}: {
  enabled: ProductCustomization;
  value: StoredProductCustomization;
  onChange: Dispatch<SetStateAction<StoredProductCustomization>>;
  onReset: () => void;
  onPreparingChange: (preparing: boolean) => void;
}) {
  const [imageError, setImageError] = useState("");
  const [reading, setReading] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const readingRef = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // Keep async file reads from overwriting edits to text or Spotify fields.
  const update = (patch: Partial<StoredProductCustomization>) =>
    onChange((current) => ({ ...current, ...patch }));
  if (!enabled.text && !enabled.images && !enabled.spotifyLink) return null;
  const selectImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length || readingRef.current) return;
    if (files.length > 1) {
      setImageError("Choose one customization image per cart item.");
      return;
    }
    if (files.some((file) => file.size > 20 * 1024 * 1024)) {
      setImageError("Each image must be 20 MB or smaller.");
      return;
    }
    if (
      files.some(
        (file) =>
          !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(
            file.type,
          ),
      )
    ) {
      setImageError("Choose JPEG, PNG, WebP or GIF images.");
      return;
    }
    readingRef.current = true;
    setReading(true);
    setPendingFiles(files);
    onPreparingChange(true);
    setImageError("");
    try {
      const images = await Promise.all(
        files.map(
          (file) =>
            new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () =>
                typeof reader.result === "string"
                  ? resolve(reader.result)
                  : reject(new Error("Image could not be read."));
              reader.onerror = () =>
                reject(
                  new Error("Image could not be read. Please select it again."),
                );
              reader.onabort = () =>
                reject(new Error("Image selection was interrupted."));
              reader.readAsDataURL(file);
            }),
        ),
      );
      if (!mounted.current) return;
      onChange((current) => ({
        ...current,
        images,
      }));
    } catch (error) {
      if (!mounted.current) return;
      setImageError(
        error instanceof Error
          ? error.message
          : "Images could not be saved. Try smaller files.",
      );
    } finally {
      if (mounted.current) {
        readingRef.current = false;
        setReading(false);
        setPendingFiles([]);
        onPreparingChange(false);
      }
    }
  };
  const invalidSpotify = Boolean(
    value.spotifyLink && !isSpotifyLink(value.spotifyLink),
  );

  return (
    <section
      aria-labelledby="customize-product"
      className="border-border mt-7 space-y-6 border-y py-6"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id="customize-product" className="text-sm font-semibold">
          Customize your product
        </h2>
        <button
          type="button"
          disabled={reading}
          onClick={onReset}
          className="text-muted-foreground hover:text-foreground text-xs underline underline-offset-4"
        >
          Reset
        </button>
      </div>
      {enabled.text ? (
        <label className="block text-sm font-medium">
          Your Message
          <textarea
            value={value.text}
            maxLength={MESSAGE_LIMIT}
            onChange={(event) => update({ text: event.target.value })}
            className="border-border bg-surface mt-2 min-h-24 w-full rounded-xl border p-3 text-sm"
          />
          <span className="text-muted-foreground mt-1 block text-right text-xs">
            {value.text.length} / {MESSAGE_LIMIT}
          </span>
        </label>
      ) : null}
      {enabled.images ? (
        <div>
          <p className="text-sm font-medium">Your image</p>
          <ul className="mt-2 flex flex-wrap gap-3">
            {pendingFiles.map((file, index) => (
              <li
                key={`${index}-${file.name}`}
                className="bg-muted relative size-24 overflow-hidden rounded-xl"
              >
                <CustomizationImage
                  source={file}
                  alt={`Selected image ${index + 1}`}
                />
              </li>
            ))}
            {value.images.map((source, index) => (
              <li key={source}>
                <span className="bg-muted relative block size-24 overflow-hidden rounded-xl">
                  <CustomizationImage
                    source={source}
                    alt={`Customization image ${index + 1}`}
                  />
                </span>
                <button
                  type="button"
                  disabled={reading}
                  onClick={() =>
                    update({
                      images: value.images.filter((_, i) => i !== index),
                    })
                  }
                  aria-label={`Remove image ${index + 1}`}
                  className="text-danger min-h-11 text-sm"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <label className="border-border focus-within:ring-ring mt-2 inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm focus-within:ring-2">
            {reading ? "Preparing image..." : "Choose image"}
            <input
              type="file"
              disabled={reading}
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={selectImage}
              className="sr-only"
            />
          </label>
          {imageError ? (
            <p role="alert" className="text-danger mt-2 text-sm">
              {imageError}
            </p>
          ) : null}
        </div>
      ) : null}
      {enabled.spotifyLink ? (
        <label className="block text-sm font-medium">
          Spotify URL
          <input
            type="url"
            value={value.spotifyLink}
            placeholder="Paste Spotify song or playlist link"
            aria-invalid={invalidSpotify}
            onChange={(event) => update({ spotifyLink: event.target.value })}
            className="border-border bg-surface aria-invalid:border-danger mt-2 h-12 w-full rounded-xl border px-3 text-sm"
          />
          {invalidSpotify ? (
            <span className="text-danger mt-1 block text-xs">
              Enter a valid Spotify song or playlist URL.
            </span>
          ) : null}
        </label>
      ) : null}
    </section>
  );
}
