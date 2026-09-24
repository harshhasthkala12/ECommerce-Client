import { cn } from "@/utils";

export const orderDateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

export const orderCurrencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const statusClasses: Record<string, string> = {
  pending:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-300",
  confirmed: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
  shipped:
    "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300",
  delivered:
    "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  failed: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  returned:
    "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300",
  refunded:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
};

export function formatOrderDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : orderDateFormatter.format(date);
}

export function formatOrderLabel(value: string): string {
  const normalized = value.trim().replaceAll("_", " ");
  if (!normalized) return "Not available";
  return normalized.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function OrderStatusBadge({ status }: { status: string }) {
  const normalizedStatus = status.trim().toLowerCase();

  return (
    <span
      className={cn(
        "inline-flex w-fit rounded-full px-2.5 py-1 text-xs font-semibold",
        statusClasses[normalizedStatus] ?? "bg-muted text-muted-foreground",
      )}
    >
      {formatOrderLabel(status)}
    </span>
  );
}
