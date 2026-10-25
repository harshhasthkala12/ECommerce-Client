import type { Hamper } from "@/types/hamper";
import { HamperCard } from "./HamperCard";
import { HamperEmptyState } from "./HamperStates";

export function HamperGrid({ hampers }: { hampers: readonly Hamper[] }) {
  if (!hampers.length) return <HamperEmptyState />;

  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-11 min-[390px]:grid-cols-2 sm:gap-x-5 md:grid-cols-3 md:gap-y-14 xl:grid-cols-4 xl:gap-x-6">
      {hampers.map((hamper, index) => (
        <HamperCard key={hamper._id} hamper={hamper} priority={index < 4} />
      ))}
    </div>
  );
}
