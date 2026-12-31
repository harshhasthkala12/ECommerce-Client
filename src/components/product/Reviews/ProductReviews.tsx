"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { useAuthStatus } from "@/features/auth/store/auth-hooks";
import { reviewService, type Review, type ReviewInput } from "@/services/review/review.service";

const imageTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];

function Stars({ rating }: { rating: number }) {
  return <span aria-label={`${rating} out of 5 stars`} className="text-amber-500">{"★".repeat(Math.round(rating))}{"☆".repeat(5 - Math.round(rating))}</span>;
}

function ReviewForm({ initial, onSave, onCancel, busy }: {
  initial?: Review;
  onSave: (input: ReviewInput) => void;
  onCancel: () => void;
  busy: boolean;
}) {
  const [rating, setRating] = useState(initial?.rating ?? 5);
  const [comment, setComment] = useState(initial?.comment ?? "");
  const [images, setImages] = useState<File[]>([]);
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!comment.trim() || comment.length > 5000) {
      setError("Enter a comment of up to 5000 characters.");
      return;
    }
    onSave({ rating, comment, images });
  }

  return <form onSubmit={submit} className="mt-5 space-y-4 rounded-xl border p-5">
    <label className="block text-sm font-medium">Rating
      <select value={rating} onChange={(event) => setRating(Number(event.target.value))} className="mt-2 block w-full rounded-md border bg-background p-3" disabled={busy}>
        {[5, 4, 3, 2, 1].map((value) => <option value={value} key={value}>{value} stars</option>)}
      </select>
    </label>
    <label className="block text-sm font-medium">Your review
      <textarea value={comment} onChange={(event) => setComment(event.target.value)} maxLength={5000} required rows={4} disabled={busy} className="mt-2 block w-full rounded-md border bg-background p-3" />
    </label>
    <label className="block text-sm font-medium">Images (optional, up to 5)
      <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" multiple disabled={busy} className="mt-2 block w-full text-sm" onChange={(event) => {
        const selected = Array.from(event.target.files ?? []);
        if (selected.length > 5 || selected.some((file) => !imageTypes.includes(file.type) || file.size > 10 * 1024 * 1024 || file.size === 0)) {
          setError("Choose up to 5 JPEG, PNG, GIF or WEBP images, each under 10 MB.");
          setImages([]);
          event.target.value = "";
        } else {
          setError("");
          setImages(selected);
        }
      }} />
    </label>
    {initial && <p className="text-muted-foreground text-sm">Selecting new images replaces your existing images. Editing sends this review back for moderation.</p>}
    {error && <p role="alert" className="text-red-600 text-sm">{error}</p>}
    <div className="flex gap-3">
      <button disabled={busy} type="submit" className="bg-primary text-primary-foreground rounded-md px-5 py-3 disabled:opacity-50">{busy ? "Saving…" : initial ? "Save review" : "Submit review"}</button>
      <button disabled={busy} type="button" onClick={onCancel} className="rounded-md border px-5 py-3">Cancel</button>
    </div>
  </form>;
}

function ReviewCard({ review, owner = false }: { review: Review; owner?: boolean }) {
  return <article className="border-b py-6">
    <div className="flex flex-wrap items-center gap-3">
      <strong>{review.customer_name}</strong><Stars rating={review.rating} />
      {owner && review.status && <span className="rounded-full border px-2 py-1 text-xs capitalize">{review.status}</span>}
    </div>
    <p className="text-muted-foreground mt-1 text-sm">{new Date(review.createdAt).toLocaleDateString()}</p>
    <p className="mt-3 whitespace-pre-wrap">{review.comment}</p>
    {review.images?.length > 0 && <div className="mt-4 flex flex-wrap gap-3">{review.images.map((url) => <a key={url} href={url} target="_blank" rel="noopener noreferrer" aria-label="Open review image"><Image src={url} alt="Customer review image" width={100} height={100} unoptimized className="size-24 rounded-md object-cover" /></a>)}</div>}
  </article>;
}

export function ProductReviews({ productId, rating }: { productId: string; rating?: unknown }) {
  const displayRating =
    typeof rating === "number" && Number.isFinite(rating)
      ? Math.min(5, Math.max(0, rating))
      : 0;
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState("");
  const authStatus = useAuthStatus();
  const authenticated = authStatus === "authenticated";
  const queryClient = useQueryClient();
  const router = useRouter();
  const publicKey = ["reviews", "product", productId, page] as const;
  const mineKey = ["reviews", "mine"] as const;
  const publicReviews = useQuery({ queryKey: publicKey, queryFn: ({ signal }) => reviewService.product(productId, page, signal) });
  const mine = useInfiniteQuery({ queryKey: mineKey, initialPageParam: 1, queryFn: ({ pageParam, signal }) => reviewService.mine(pageParam, signal), getNextPageParam: (last) => last.pagination.page < last.pagination.totalPages ? last.pagination.page + 1 : undefined, enabled: authenticated });
  const ownReview = mine.data?.pages.flatMap((result) => result.reviews).find((review) => review.product_id === productId);
  const myHasMore = mine.hasNextPage;
  const refresh = () => { void queryClient.invalidateQueries({ queryKey: ["reviews"] }); router.refresh(); };
  const create = useMutation({ mutationFn: (input: ReviewInput) => reviewService.create(productId, input), onSuccess: () => { setEditing(false); setNotice("Review submitted. It is awaiting moderation and will appear publicly once approved."); refresh(); }, onError: (error: Error) => toast.error(error.message) });
  const update = useMutation({ mutationFn: (input: ReviewInput) => reviewService.update(ownReview!._id, input), onSuccess: () => { setEditing(false); setNotice("Review saved. It is awaiting moderation again."); refresh(); }, onError: (error: Error) => toast.error(error.message) });
  const remove = useMutation({ mutationFn: () => reviewService.remove(ownReview!._id), onSuccess: () => { setConfirmDelete(false); setNotice("Your review was deleted."); refresh(); }, onError: (error: Error) => toast.error(error.message) });
  const busy = create.isPending || update.isPending || remove.isPending;
  const loginHref = `/auth?returnTo=${encodeURIComponent(typeof window === "undefined" ? "/products" : window.location.pathname)}`;

  return <section aria-labelledby="reviews-heading" className="mx-auto max-w-3xl py-12 sm:py-16">
    <h2 id="reviews-heading" className="font-display text-3xl">Customer reviews</h2>
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <strong className="text-2xl">{displayRating.toFixed(1)}</strong><Stars rating={displayRating} />
      <span className="text-muted-foreground">{publicReviews.data ? `${publicReviews.data.pagination.total} approved reviews` : publicReviews.isPending ? "Loading review count…" : "Review count unavailable"}</span>
    </div>
    {notice && <p role="status" className="mt-5 rounded-md bg-green-50 p-3 text-green-800">{notice}</p>}
    {authStatus === "unauthenticated" && <Link href={loginHref} className="mt-6 inline-block rounded-md border px-5 py-3">Log in to write a review</Link>}
    {authenticated && <div className="mt-6">
      {mine.isPending && <p>Checking your reviews…</p>}
      {mine.isError && <div role="alert">Could not load your reviews. <button type="button" onClick={() => void mine.refetch()} className="underline">Try again</button></div>}
      {ownReview && <div className="rounded-xl border p-5"><h3 className="font-semibold">Your review</h3><ReviewCard review={ownReview} owner />
        {!editing && <div className="flex gap-4"><button type="button" className="underline" onClick={() => setEditing(true)}>Edit</button><button type="button" className="underline" onClick={() => setConfirmDelete(true)}>Delete</button></div>}
        {confirmDelete && <div className="mt-4" role="alertdialog" aria-label="Delete your review"><p>Delete your review permanently?</p><button disabled={busy} type="button" onClick={() => remove.mutate()} className="mr-4 text-red-600 underline">Confirm delete</button><button type="button" onClick={() => setConfirmDelete(false)} className="underline">Cancel</button></div>}
      </div>}
      {mine.isSuccess && !ownReview && myHasMore && <button type="button" disabled={mine.isFetchingNextPage} onClick={() => void mine.fetchNextPage()} className="underline">{mine.isFetchingNextPage ? "Checking…" : "Check older reviews"}</button>}
      {mine.isSuccess && !ownReview && !myHasMore && !editing && <button type="button" onClick={() => setEditing(true)} className="rounded-md border px-5 py-3">Write a Review</button>}
      {editing && <ReviewForm initial={ownReview} busy={busy} onCancel={() => setEditing(false)} onSave={(input) => ownReview ? update.mutate(input) : create.mutate(input)} />}
    </div>}
    <div className="mt-10">
      {publicReviews.isPending && <p role="status">Loading reviews…</p>}
      {publicReviews.isError && <div role="alert">Reviews could not be loaded. <button type="button" onClick={() => void publicReviews.refetch()} className="underline">Try again</button></div>}
      {publicReviews.data?.reviews.length === 0 && <p className="text-muted-foreground">No approved reviews yet.</p>}
      {publicReviews.data?.reviews.map((review) => <ReviewCard key={review._id} review={review} />)}
      {publicReviews.data && publicReviews.data.pagination.totalPages > 1 && <nav aria-label="Review pages" className="mt-6 flex items-center gap-4"><button disabled={page === 1} type="button" onClick={() => setPage(page - 1)} className="underline disabled:opacity-40">Previous</button><span>Page {page} of {publicReviews.data.pagination.totalPages}</span><button disabled={page >= publicReviews.data.pagination.totalPages} type="button" onClick={() => setPage(page + 1)} className="underline disabled:opacity-40">Next</button></nav>}
    </div>
  </section>;
}
