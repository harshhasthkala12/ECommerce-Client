export type AnnouncementBarProps = { enabled?: boolean; message?: string };

export function AnnouncementBar({
  enabled = true,
  message = "Free shipping on orders over ₹999",
}: AnnouncementBarProps) {
  if (!enabled) return null;
  return (
    <aside
      aria-label="Store announcement"
      className="bg-foreground text-background"
    >
      <div className="container-wrapper flex h-7 items-center justify-center">
        <p className="text-[0.6875rem] font-medium tracking-[0.08em]">
          {message}
        </p>
      </div>
    </aside>
  );
}
