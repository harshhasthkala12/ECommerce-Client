"use client";

export type AnnouncementBarProps = {
  enabled?: boolean;
  message?: string[];
};

type AnnouncementBarComponentProps = AnnouncementBarProps & {
  hidden?: boolean;
};

export function AnnouncementBar({
  enabled = true,
  message = [
    "🎁 Secured Packaging",
    "🚚 Free Shipping on ₹999+",
    "💝 Handcrafted Gifts",
    "✨ Celebrate Life's Special Moments",
  ],
  hidden = false,
}: AnnouncementBarComponentProps) {
  if (!enabled) return null;

  return (
    <>
      <div
        className={`grid transition-[grid-template-rows] duration-300 ease-out ${
          hidden ? "grid-rows-[0fr]" : "grid-rows-[1fr]"
        }`}
        aria-hidden={hidden || undefined}
      >
        <div className="min-h-0 overflow-hidden">
          <aside
            aria-label="Store announcement"
            className={`bg-foreground text-background transform-gpu overflow-hidden transition-[transform,opacity] duration-300 ease-out ${
              hidden
                ? "-translate-y-full opacity-0"
                : "translate-y-0 opacity-100"
            }`}
          >
            <div className="flex h-8 items-center">
              <div
                className="flex w-max items-center whitespace-nowrap"
                style={{
                  animation: "announcement-scroll 18s linear infinite",
                  animationPlayState: hidden ? "paused" : "running",
                }}
              >
                {[...message, ...message].map((text, i) => (
                  <span
                    key={i}
                    className="mx-8 text-xs font-medium tracking-[0.08em]"
                  >
                    {text}
                    <span className="ml-8 opacity-50">•</span>
                  </span>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>

      <style jsx global>{`
        @keyframes announcement-scroll {
          from {
            transform: translateX(-50%);
          }
          to {
            transform: translateX(0%);
          }
        }
      `}</style>
    </>
  );
}
