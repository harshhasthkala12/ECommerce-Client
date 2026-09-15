import Image from "next/image";
import { Star } from "lucide-react";
import reviewsData from "../../../../public/data/reviews/reviews.json";
import { formatDate } from "@/utils/format-date";
import { SectionHeading } from "../SectionHeading";
import styles from "./Testimonials.module.css";

type CustomerReview = {
  review_id?: string;
  rating?: number;
  iso_date?: string;
  location?: string;
  user?: { name?: string; thumbnail?: string; location?: string };
  snippet?: string;
  extracted_snippet?: { original?: string };
};

const reviews: CustomerReview[] = reviewsData.reviews;

function TestimonialCard({ review }: { review: CustomerReview }) {
  const name = review.user?.name?.trim() || "Customer";
  const text =
    review.snippet?.trim() || review.extracted_snippet?.original?.trim();
  const location = review.location || review.user?.location;
  const date = review.iso_date ? new Date(review.iso_date) : null;
  const validDate = date && !Number.isNaN(date.getTime()) ? date : null;
  const rating =
    typeof review.rating === "number" && Number.isFinite(review.rating)
      ? Math.min(5, Math.max(0, review.rating))
      : null;
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("");

  return (
    <li className={`card card-hover ${styles.card}`}>
      <figure className="flex h-full flex-col">
        {rating !== null ? (
          <div
            role="img"
            aria-label={`${rating} out of 5 stars`}
            className="text-warning mb-5 flex gap-1"
          >
            {Array.from({ length: 5 }, (_, star) => (
              <span key={star} className="relative size-4">
                <Star aria-hidden className="size-4" />
                <span
                  className="absolute inset-y-0 left-0 overflow-hidden"
                  style={{
                    width: `${Math.min(1, Math.max(0, rating - star)) * 100}%`,
                  }}
                >
                  <Star aria-hidden className="size-4 fill-current" />
                </span>
              </span>
            ))}
          </div>
        ) : null}
        {text ? (
          <blockquote className="text-foreground mb-6 text-sm leading-7 break-words whitespace-pre-line">
            {text}
          </blockquote>
        ) : null}
        <figcaption className="mt-auto flex items-center gap-3">
          <div
            aria-hidden="true"
            className="center bg-muted text-primary relative size-11 shrink-0 overflow-hidden rounded-full text-sm font-semibold"
          >
            {initials}
            {review.user?.thumbnail ? (
              <Image
                src={review.user.thumbnail}
                alt=""
                width={44}
                height={44}
                sizes="44px"
                className="absolute inset-0 size-11 rounded-full object-cover"
              />
            ) : null}
          </div>
          <div className="min-w-0">
            <p className="text-foreground text-sm font-semibold break-words">
              {name}
            </p>
            {location ? (
              <p className="text-muted-foreground text-xs break-words">
                {location}
              </p>
            ) : null}
            {validDate ? (
              <time
                dateTime={review.iso_date}
                className="text-muted-foreground text-xs"
              >
                {formatDate(validDate, "d MMM yyyy")}
              </time>
            ) : null}
          </div>
        </figcaption>
      </figure>
    </li>
  );
}

function TestimonialGroup({ duplicate = false }: { duplicate?: boolean }) {
  return (
    <ul className={styles.group} aria-hidden={duplicate || undefined}>
      {reviews.map((review, index) => (
        <TestimonialCard key={review.review_id || index} review={review} />
      ))}
    </ul>
  );
}

export function Testimonials() {
  return (
    <section
      className="section container-wrapper"
      aria-labelledby="testimonials-title"
    >
      <SectionHeading
        id="testimonials-title"
        eyebrow="Gifted with love"
        title="A little joy, in their words."
        align="center"
      />
      <div
        className={styles.viewport}
        role="region"
        aria-roledescription="carousel"
        aria-label="Customer testimonials carousel"
        tabIndex={0}
      >
        <div className={styles.track}>
          <TestimonialGroup />
          <TestimonialGroup duplicate />
        </div>
      </div>
    </section>
  );
}
