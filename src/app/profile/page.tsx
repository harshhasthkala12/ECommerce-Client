import type { Metadata } from "next";
import { ProfileView } from "@/features/profile";

export const metadata: Metadata = {
  title: "My Profile",
  description: "View your Harsh Hasthkala customer profile.",
  robots: { index: false, follow: false },
};

export default function ProfilePage() {
  return (
    <div className="container-wrapper flex-1 py-12 sm:py-20">
      <ProfileView />
    </div>
  );
}
