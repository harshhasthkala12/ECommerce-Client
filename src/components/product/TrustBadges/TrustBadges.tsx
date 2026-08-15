import {
  CreditCard,
  Gift,
  Headphones,
  PackageCheck,
  Sparkles,
  Truck,
} from "lucide-react";

const items = [
  [CreditCard, "Secure payment"],
  [Sparkles, "Handmade"],
  [Gift, "Customization"],
  [Truck, "Fast shipping"],
  [Headphones, "Easy support"],
  [PackageCheck, "Premium packaging"],
] as const;

export function TrustBadges() {
  return (
    <section
      aria-label="Why shop with us"
      className="border-border bg-border grid grid-cols-2 gap-px overflow-hidden rounded-2xl border sm:grid-cols-3 lg:grid-cols-6"
    >
      {items.map(([Icon, label]) => (
        <div
          key={label}
          className="bg-surface flex min-h-28 flex-col items-center justify-center gap-3 p-4 text-center"
        >
          <Icon aria-hidden className="size-5" strokeWidth={1.4} />
          <p className="text-xs font-medium">{label}</p>
        </div>
      ))}
    </section>
  );
}
