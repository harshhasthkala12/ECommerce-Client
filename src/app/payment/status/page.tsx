import type { Metadata } from "next";
import { PaymentStatusPage } from "@/features/payment/components/PaymentStatusPage";

export const metadata: Metadata = {
  title: "Payment Status",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <PaymentStatusPage />;
}
