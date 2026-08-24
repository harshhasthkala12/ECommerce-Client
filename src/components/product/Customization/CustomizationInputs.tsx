"use client";

import Image from "next/image";
import type { ChangeEvent } from "react";
import type { ProductCustomization } from "@/types";
import type { StoredProductCustomization } from "@/features/products";

const MESSAGE_LIMIT = 250;
const spotifyPattern = /^https:\/\/(open\.)?spotify\.com\/(track|playlist)\/[A-Za-z0-9]+(?:[/?].*)?$/i;

export function CustomizationInputs({ enabled, value, onChange, onReset }: {
  enabled: ProductCustomization;
  value: StoredProductCustomization;
  onChange: (value: StoredProductCustomization) => void;
  onReset: () => void;
}) {
  if (!enabled.text && !enabled.images && !enabled.spotifyLink) return null;
  const update = (patch: Partial<StoredProductCustomization>) => onChange({ ...value, ...patch });
  const selectImage = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => update({ uploadedImage: typeof reader.result === "string" ? reader.result : null });
    reader.readAsDataURL(file);
  };
  const invalidSpotify = Boolean(value.spotifyLink && !spotifyPattern.test(value.spotifyLink));

  return <section aria-labelledby="customize-product" className="border-border mt-7 space-y-6 border-y py-6">
    <div className="flex items-center justify-between gap-4">
      <h2 id="customize-product" className="text-sm font-semibold">Customize your product</h2>
      <button type="button" onClick={onReset} className="text-muted-foreground hover:text-foreground text-xs underline underline-offset-4">Reset</button>
    </div>
    {enabled.text ? <label className="block text-sm font-medium">Your Message
      <textarea value={value.message} maxLength={MESSAGE_LIMIT} required onChange={(event) => update({ message: event.target.value })} className="border-border bg-surface mt-2 min-h-24 w-full rounded-xl border p-3 text-sm" />
      <span className="text-muted-foreground mt-1 block text-right text-xs">{value.message.length} / {MESSAGE_LIMIT}</span>
    </label> : null}
    {enabled.images ? <div>
      <p className="text-sm font-medium">Your Image</p>
      {value.uploadedImage ? <div className="mt-2 flex items-center gap-4">
        <span className="bg-muted relative size-24 overflow-hidden rounded-xl"><Image src={value.uploadedImage} alt="Selected customization preview" fill unoptimized className="object-cover" /></span>
        <div className="flex flex-col gap-2"><label className="border-border cursor-pointer rounded-full border px-4 py-2 text-sm">Replace image<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={selectImage} className="sr-only" /></label><button type="button" onClick={() => update({ uploadedImage: null })} className="text-danger text-sm">Remove image</button></div>
      </div> : <label className="border-border mt-2 inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm">Upload image<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={selectImage} className="sr-only" /></label>}
    </div> : null}
    {enabled.spotifyLink ? <label className="block text-sm font-medium">Spotify URL
      <input type="url" value={value.spotifyLink} placeholder="Paste Spotify song or playlist link" aria-invalid={invalidSpotify} onChange={(event) => update({ spotifyLink: event.target.value })} className="border-border bg-surface aria-invalid:border-danger mt-2 h-12 w-full rounded-xl border px-3 text-sm" />
      {invalidSpotify ? <span className="text-danger mt-1 block text-xs">Enter a valid Spotify song or playlist URL.</span> : null}
    </label> : null}
  </section>;
}
