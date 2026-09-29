"use client";

import { useState } from "react";
import { Heart, LoaderCircle } from "lucide-react";
import toast from "react-hot-toast";
import { likeBlog } from "@/services/blog";

export function BlogLikeButton({
  slug,
  initialLikes,
}: {
  slug: string;
  initialLikes: number;
}) {
  const [likes, setLikes] = useState(initialLikes);
  const [submitting, setSubmitting] = useState(false);

  const handleLike = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const response = await likeBlog(slug);
      setLikes(response.data.data.likes);
    } catch {
      toast.error("We couldn’t add your like. Please try again.", {
        id: `blog-like-${slug}`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleLike}
      disabled={submitting}
      aria-label={`Like this article. ${likes} ${likes === 1 ? "like" : "likes"}`}
      className="button-base border-border bg-surface hover:border-primary/40 hover:text-primary rounded-full border px-5"
    >
      {submitting ? (
        <LoaderCircle aria-hidden className="size-4 animate-spin" />
      ) : (
        <Heart aria-hidden className="size-4" />
      )}
      <span aria-live="polite">{likes}</span>
    </button>
  );
}
