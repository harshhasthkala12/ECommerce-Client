"use client";

import { useState, type FormEvent } from "react";
import { LoaderCircle, MessageCircle } from "lucide-react";
import toast from "react-hot-toast";
import { ApiError } from "@/services/api";
import { addBlogComment } from "@/services/blog";
import type { AddBlogCommentPayload, PublicBlogComment } from "@/types";

type FormValues = AddBlogCommentPayload;

const EMPTY_FORM: FormValues = { name: "", number: "", comment: "" };

function validationMessage(values: FormValues): string | null {
  if (!values.name.trim()) return "Please enter your name.";
  if (!values.number.trim()) return "Please enter your phone number.";
  if (!values.comment.trim()) return "Please enter a comment.";
  return null;
}

function submissionErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 400) {
    if (error.message.toLowerCase().includes("number")) {
      return "Please enter a valid Indian phone number.";
    }
    return "Please check your details and try again.";
  }
  if (error instanceof ApiError && error.status === 404) {
    return "This article is no longer available for comments.";
  }
  return "We couldn’t submit your comment. Please try again.";
}

export function BlogComments({
  slug,
  initialComments,
}: {
  slug: string;
  initialComments: PublicBlogComment[];
}) {
  const [comments, setComments] = useState(initialComments);
  const [commentCount, setCommentCount] = useState(initialComments.length);
  const [values, setValues] = useState<FormValues>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const update = (field: keyof FormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    if (error) setError("");
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const message = validationMessage(values);
    if (message) {
      setError(message);
      return;
    }

    const payload: AddBlogCommentPayload = {
      name: values.name.trim(),
      number: values.number.trim(),
      comment: values.comment.trim(),
    };

    setError("");
    setSubmitting(true);
    try {
      const response = await addBlogComment(slug, payload);
      setComments((current) => [
        ...current,
        { name: payload.name, comment: payload.comment },
      ]);
      setCommentCount(response.data.data.commentCount);
      setValues(EMPTY_FORM);
      toast.success("Your comment has been added.", {
        id: `blog-comment-${slug}`,
      });
    } catch (submissionError) {
      setError(submissionErrorMessage(submissionError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="comments"
      className="border-border mt-16 border-t pt-12 sm:mt-24 sm:pt-16"
      aria-labelledby="comments-title"
    >
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,.72fr)] lg:gap-16">
        <div>
          <div className="flex items-center gap-3">
            <MessageCircle aria-hidden className="text-primary size-5" />
            <h2
              id="comments-title"
              className="font-display text-3xl sm:text-4xl"
            >
              Comments ({commentCount})
            </h2>
          </div>

          {comments.length ? (
            <ol className="mt-8 space-y-6">
              {comments.map((comment, index) => (
                <li
                  key={`${comment.name}-${index}`}
                  className="border-border bg-surface rounded-xl border p-5 sm:p-6"
                >
                  <p className="font-semibold">{comment.name}</p>
                  <p className="text-muted-foreground mt-2 leading-7 break-words whitespace-pre-wrap">
                    {comment.comment}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <div className="bg-muted mt-8 rounded-xl px-6 py-10 text-center">
              <p className="font-display text-2xl">No comments yet</p>
              <p className="text-muted-foreground mt-2">
                Be the first to share your thoughts.
              </p>
            </div>
          )}
        </div>

        <div>
          <div className="border-border bg-muted/50 rounded-2xl border p-5 sm:p-7 lg:sticky lg:top-28">
            <h3 className="font-display text-2xl">Leave a comment</h3>
            <p className="text-muted-foreground mt-2 text-sm leading-6">
              Your phone number is collected for the business and is never
              displayed publicly.
            </p>

            <form onSubmit={submit} className="mt-7 space-y-5" noValidate>
              <div>
                <label
                  htmlFor="blog-comment-name"
                  className="text-sm font-semibold"
                >
                  Name
                </label>
                <input
                  id="blog-comment-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={100}
                  value={values.name}
                  onChange={(event) => update("name", event.target.value)}
                  disabled={submitting}
                  className="input-base mt-2 disabled:opacity-70"
                  placeholder="Your name"
                />
              </div>

              <div>
                <label
                  htmlFor="blog-comment-number"
                  className="text-sm font-semibold"
                >
                  Phone Number
                </label>
                <input
                  id="blog-comment-number"
                  name="number"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  value={values.number}
                  onChange={(event) => update("number", event.target.value)}
                  disabled={submitting}
                  className="input-base mt-2 disabled:opacity-70"
                  placeholder="9876543210"
                />
              </div>

              <div>
                <label
                  htmlFor="blog-comment-text"
                  className="text-sm font-semibold"
                >
                  Comment
                </label>
                <textarea
                  id="blog-comment-text"
                  name="comment"
                  required
                  maxLength={1000}
                  rows={5}
                  value={values.comment}
                  onChange={(event) => update("comment", event.target.value)}
                  disabled={submitting}
                  className="input-base mt-2 resize-y disabled:opacity-70"
                  placeholder="Share your thoughts"
                />
              </div>

              {error ? (
                <p
                  className="border-danger/25 bg-danger/5 text-danger rounded-lg border px-4 py-3 text-sm"
                  role="alert"
                >
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                className="button-base bg-primary text-primary-foreground hover:bg-primary-hover min-h-12 w-full rounded-full"
              >
                {submitting ? (
                  <LoaderCircle aria-hidden className="size-4 animate-spin" />
                ) : null}
                {submitting ? "Submitting comment" : "Submit Comment"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
