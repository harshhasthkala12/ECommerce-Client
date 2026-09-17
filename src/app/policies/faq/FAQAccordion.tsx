"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

type FaqItem = {
  question: string;
  answer: string;
};

export default function FAQAccordion({ items }: { items: FaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggle = (i: number) => {
    setOpenIndex((prev) => (prev === i ? null : i));
  };

  return (
    <div className="divide-y divide-[#2B1F1B]/10 border-t border-b border-[#2B1F1B]/10">
      {items.map((item, i) => {
        const isOpen = openIndex === i;
        return (
          <div key={item.question} className="py-2">
            <button
              type="button"
              onClick={() => toggle(i)}
              aria-expanded={isOpen}
              className="w-full flex items-center justify-between gap-6 py-4 text-left group"
            >
              <span className="font-serif-brand text-lg sm:text-xl font-medium text-[#2B1F1B] group-hover:text-[#8C333A] transition-colors">
                {item.question}
              </span>
              <span
                className={`shrink-0 w-8 h-8 rounded-full border border-[#8C333A]/25 bg-[#F3DCD2]/60 flex items-center justify-center transition-transform duration-300 ${
                  isOpen ? "rotate-45 bg-[#8C333A] border-[#8C333A]" : ""
                }`}
              >
                <Plus
                  size={16}
                  className={isOpen ? "text-[#FBF3E9]" : "text-[#8C333A]"}
                />
              </span>
            </button>
            <div
              className={`grid transition-all duration-300 ease-in-out ${
                isOpen
                  ? "grid-rows-[1fr] opacity-100"
                  : "grid-rows-[0fr] opacity-0"
              }`}
            >
              <div className="overflow-hidden">
                <p className="text-[15px] leading-relaxed text-[#2B1F1B]/70 max-w-2xl pb-6 pr-10">
                  {item.answer}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}