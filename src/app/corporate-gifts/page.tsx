import type { Metadata } from "next";
import { fraunces, workSans } from "@/app/brand-fonts";
import {
  Trophy,
  Medal,
  Printer,
  Shirt,
  Coffee,
  NotebookPen,
  Package,
  Gift,
  Frame,
  Truck,
  Clock,
  BadgeCheck,
  Mail,
  Phone,
  MapPin,
  ArrowRight,
  type LucideIcon,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";

export const metadata: Metadata = {
  title: "Corporate Gifts | Harsh Hasthkala",
  description:
    "Bulk corporate gifting from Harsh Hasthkala, Jabalpur. Trophies, awards, personalised printed products, gift hampers and branded keepsakes for teams, clients and events.",
};

const EMAIL = "harshhasthkala@gmail.com";
const WHATSAPP = "917470675398";

type Category = {
  icon: LucideIcon;
  title: string;
  text: string;
  items: string[];
};

const CATEGORIES: Category[] = [
  {
    icon: Trophy,
    title: "Trophies & awards",
    text: "Acrylic, wood and crystal-finish pieces for annual days, sales targets and long-service recognition.",
    items: ["Acrylic trophies", "Wooden plaques", "Medals & ribbons"],
  },
  {
    icon: Printer,
    title: "Personalised printing",
    text: "Your logo and message, printed cleanly on everyday items your team will actually use.",
    items: ["Mugs & bottles", "Photo tiles", "Name & logo prints"],
  },
  {
    icon: Gift,
    title: "Gift hampers",
    text: "Curated boxes for festive seasons, client thank-yous and new-joiner kits, packed by hand.",
    items: ["Festive hampers", "Welcome kits", "Custom box inserts"],
  },
  {
    icon: NotebookPen,
    title: "Desk & stationery",
    text: "Branded diaries, pen sets, desk organisers and calendars that stay on the table all year.",
    items: ["Diaries", "Pen sets", "Desk organisers"],
  },
  {
    icon: Frame,
    title: "Frames & portraits",
    text: "Team photos, farewell frames and custom portraits finished for the office wall.",
    items: ["Team frames", "Farewell gifts", "Custom portraits"],
  },
  {
    icon: Shirt,
    title: "Apparel & merchandise",
    text: "T-shirts, caps and tote bags with your branding for events, staff and giveaways.",
    items: ["T-shirts & caps", "Tote bags", "Event merchandise"],
  },
];

type Tier = {
  qty: string;
  title: string;
  text: string;
};

const TIERS: Tier[] = [
  {
    qty: "25 – 99 pieces",
    title: "Team & small events",
    text: "Good for department gifts, workshops and recognition nights. Standard personalisation included.",
  },
  {
    qty: "100 – 499 pieces",
    title: "Company-wide gifting",
    text: "Festive hampers, onboarding kits and conference giveaways with tiered bulk pricing.",
  },
  {
    qty: "500+ pieces",
    title: "Large & recurring orders",
    text: "Custom packaging, staged delivery and a dedicated contact for repeat or multi-city orders.",
  },
];

type Promise = {
  icon: LucideIcon;
  title: string;
  text: string;
};

const PROMISES: Promise[] = [
  {
    icon: BadgeCheck,
    title: "Proof before production",
    text: "You approve a mock-up of your logo and text on the actual product before we make a single piece.",
  },
  {
    icon: Clock,
    title: "Deadlines we respect",
    text: "Tell us the event date. We plan backwards from it and keep you updated at each stage.",
  },
  {
    icon: Package,
    title: "Packed to arrive well",
    text: "Every piece is checked by hand and boxed individually, so nothing reaches your client scratched.",
  },
  {
    icon: Truck,
    title: "Delivery across India",
    text: "Made in Jabalpur and shipped to your office, venue or multiple addresses.",
  },
];

type Step = {
  n: string;
  title: string;
  text: string;
};

const STEPS: Step[] = [
  {
    n: "1",
    title: "Tell us what you need",
    text: "Share the occasion, quantity, budget and date by email or WhatsApp. A rough idea is enough.",
  },
  {
    n: "2",
    title: "Get a quote & mock-up",
    text: "We send options with bulk pricing and a visual of your branding on the product.",
  },
  {
    n: "3",
    title: "Approve & we craft",
    text: "Confirm the design and advance. Our artisans make and personalise your order in-house.",
  },
  {
    n: "4",
    title: "Delivered on time",
    text: "Quality-checked, packed and shipped to your address, with tracking shared with you.",
  },
];

const OCCASIONS = [
  "Annual days",
  "Employee recognition",
  "Client thank-yous",
  "Festive gifting",
  "Conferences & events",
  "New-joiner kits",
  "Farewells",
  "School & college awards",
];

type Tag = {
  icon: LucideIcon;
  label: string;
  rotate: string;
  top: string;
};

const TAGS: Tag[] = [
  { icon: Trophy, label: "Trophies & Awards", rotate: "-rotate-3", top: "top-0" },
  { icon: Printer, label: "Your Logo, Printed", rotate: "rotate-2", top: "top-16" },
  { icon: Coffee, label: "Branded Keepsakes", rotate: "-rotate-1", top: "top-32" },
  { icon: Medal, label: "Medals & Plaques", rotate: "rotate-3", top: "top-48" },
];

const whatsappLink = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(
  "Hello Harsh Hasthkala, I'd like a quote for corporate gifts."
)}`;

export default function CorporateGiftsPage() {
  return (
    <div
      className={`${fraunces.variable} ${workSans.variable} min-h-screen bg-[#FBF3E9] text-[#2B1F1B]`}
    >
      <style>{`
        .font-serif-brand { font-family: var(--font-fraunces), serif; }
        .font-sans-brand { font-family: var(--font-work-sans), sans-serif; }
      `}</style>

      <div className="font-sans-brand">

        {/* Hero */}
        <section className="max-w-6xl mx-auto px-6 lg:px-10 pt-16 pb-20 grid lg:grid-cols-[1.05fr_0.95fr] gap-16 items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#8C333A]/25 bg-[#F3DCD2]/60 px-3.5 py-1.5 text-sm text-[#732A30] mb-7">
              <span className="w-1.5 h-1.5 rounded-full bg-[#8C333A]" />
              Bulk orders from 25 pieces
            </div>
            <h1 className="font-serif-brand text-[2.75rem] leading-[1.08] sm:text-6xl sm:leading-[1.05] font-semibold tracking-tight mb-6">
              Corporate gifts people keep.
            </h1>
            <p className="text-[17px] leading-relaxed text-[#2B1F1B]/75 max-w-md mb-9">
              Trophies, awards, hampers and personalised printed products,
              handcrafted in Jabalpur and made in bulk for your team, clients
              and events. Your brand, finished with care.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <a
                href="#quote"
                className="inline-flex items-center gap-2 rounded-full bg-[#8C333A] text-[#FBF3E9] px-6 py-3 text-[15px] font-medium hover:bg-[#732A30] transition-colors"
              >
                Request a bulk quote
                <ArrowRight size={16} />
              </a>
              <a
                href="#range"
                className="inline-flex items-center gap-2 rounded-full border border-[#2B1F1B]/20 px-6 py-3 text-[15px] font-medium hover:border-[#8C333A] hover:text-[#8C333A] transition-colors"
              >
                Browse the range
              </a>
            </div>
          </div>

          {/* Hanging tag cluster */}
          <div className="relative h-[380px] hidden sm:block">
            <div className="absolute left-1/2 top-0 bottom-0 w-px bg-[#2B1F1B]/15" />
            {TAGS.map((tag, i) => {
              const Icon = tag.icon;
              return (
                <div
                  key={tag.label}
                  className={`absolute ${tag.top} ${tag.rotate} ${i % 2 === 0 ? "left-[8%]" : "right-[8%]"
                    } w-52`}
                >
                  <div className="relative bg-[#F3DCD2] border border-[#8C333A]/20 rounded-md px-5 py-4 shadow-[0_10px_24px_-12px_rgba(43,31,27,0.35)]">
                    <span className="absolute -top-2 left-5 w-3.5 h-3.5 rounded-full bg-[#FBF3E9] border border-[#2B1F1B]/25" />
                    <Icon size={20} className="text-[#8C333A] mb-2.5" />
                    <div className="font-serif-brand text-[15px] font-medium leading-snug">
                      {tag.label}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Product range */}
        <section
          id="range"
          className="bg-[#F3DCD2]/40 border-y border-[#2B1F1B]/10"
        >
          <div className="max-w-6xl mx-auto px-6 lg:px-10 py-20">
            <h2 className="font-serif-brand text-3xl sm:text-4xl font-semibold mb-3 max-w-lg">
              Everything your brand needs to say thank you.
            </h2>
            <p className="text-[#2B1F1B]/70 max-w-xl mb-14">
              Pick from the range below or tell us what you have in mind. We
              customise size, material, finish and packaging.
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
              {CATEGORIES.map((c) => {
                const Icon = c.icon;
                return (
                  <div key={c.title}>
                    <div className="w-11 h-11 rounded-full bg-[#8C333A] flex items-center justify-center mb-4">
                      <Icon size={19} className="text-[#FBF3E9]" />
                    </div>
                    <h3 className="font-serif-brand text-lg font-medium mb-2">
                      {c.title}
                    </h3>
                    <p className="text-[14.5px] leading-relaxed text-[#2B1F1B]/70 mb-4">
                      {c.text}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {c.items.map((item) => (
                        <span
                          key={item}
                          className="text-xs font-medium px-2.5 py-1 rounded-full bg-[#F3DCD2] text-[#732A30]"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Bulk tiers */}
        <section className="max-w-6xl mx-auto px-6 lg:px-10 py-20">
          <h2 className="font-serif-brand text-3xl sm:text-4xl font-semibold mb-3">
            Order sizes we handle
          </h2>
          <p className="text-[#2B1F1B]/70 max-w-xl mb-10">
            The more you order, the better the per-piece price. Quotes are
            tailored to your product, branding and timeline.
          </p>
          <div className="divide-y divide-[#2B1F1B]/10 border-t border-b border-[#2B1F1B]/10">
            {TIERS.map((t) => (
              <div
                key={t.qty}
                className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-6"
              >
                <div className="sm:max-w-xl">
                  <h3 className="font-serif-brand text-xl font-medium mb-2">
                    {t.title}
                  </h3>
                  <p className="text-[14.5px] leading-relaxed text-[#2B1F1B]/70 mb-3">
                    {t.text}
                  </p>
                  <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[#F3DCD2] text-[#732A30]">
                    {t.qty}
                  </span>
                </div>
                <a
                  href={`mailto:${EMAIL}?subject=${encodeURIComponent(
                    `Corporate gifts quote: ${t.qty}`
                  )}`}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#8C333A] group-hover:gap-2.5 transition-all shrink-0"
                >
                  Get a quote
                  <ArrowRight size={15} />
                </a>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-wrap gap-2">
            <span className="text-sm text-[#2B1F1B]/70 mr-2 py-1">
              Popular for:
            </span>
            {OCCASIONS.map((o) => (
              <span
                key={o}
                className="text-xs font-medium px-2.5 py-1.5 rounded-full bg-[#2B1F1B]/[0.05] text-[#2B1F1B]/70"
              >
                {o}
              </span>
            ))}
          </div>
        </section>

        {/* Promises */}
        <section className="bg-[#F3DCD2]/40 border-y border-[#2B1F1B]/10">
          <div className="max-w-6xl mx-auto px-6 lg:px-10 py-20">
            <h2 className="font-serif-brand text-3xl sm:text-4xl font-semibold mb-14 max-w-lg">
              Bulk orders, still made by hand.
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {PROMISES.map((p) => {
                const Icon = p.icon;
                return (
                  <div key={p.title}>
                    <div className="w-11 h-11 rounded-full bg-[#8C333A] flex items-center justify-center mb-4">
                      <Icon size={19} className="text-[#FBF3E9]" />
                    </div>
                    <h3 className="font-serif-brand text-lg font-medium mb-2">
                      {p.title}
                    </h3>
                    <p className="text-[14.5px] leading-relaxed text-[#2B1F1B]/70">
                      {p.text}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Process */}
        <section className="bg-[#2B1F1B] text-[#FBF3E9]">
          <div className="max-w-6xl mx-auto px-6 lg:px-10 py-20">
            <h2 className="font-serif-brand text-3xl sm:text-4xl font-semibold mb-14 max-w-lg">
              How a bulk order works
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-10">
              {STEPS.map((s) => (
                <div key={s.n}>
                  <div className="font-serif-brand text-3xl text-[#A9824C] mb-4">
                    {s.n}
                  </div>
                  <h3 className="font-medium text-[16px] mb-2">{s.title}</h3>
                  <p className="text-[14px] leading-relaxed text-[#FBF3E9]/65">
                    {s.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA / contact */}
        <section
          id="quote"
          className="max-w-6xl mx-auto px-6 lg:px-10 py-20 text-center"
        >
          <h2 className="font-serif-brand text-3xl sm:text-4xl font-semibold mb-4">
            Planning a gifting order? Let&apos;s talk.
          </h2>
          <p className="text-[#2B1F1B]/70 max-w-md mx-auto mb-9">
            Send us the occasion, quantity and date. We&apos;ll reply with
            options and a quote.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 mb-10">
            <a
              href={whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#8C333A] text-[#FBF3E9] px-6 py-3 text-[15px] font-medium hover:bg-[#732A30] transition-colors"
            >
              <FaWhatsapp size={18} />
              Quote on WhatsApp
            </a>
            <a
              href={`mailto:${EMAIL}?subject=${encodeURIComponent(
                "Corporate gifts enquiry"
              )}`}
              className="inline-flex items-center gap-2 rounded-full border border-[#2B1F1B]/20 px-6 py-3 text-[15px] font-medium hover:border-[#8C333A] hover:text-[#8C333A] transition-colors"
            >
              <Mail size={16} />
              Email your requirements
            </a>
          </div>
          <div className="flex flex-wrap justify-center gap-6 text-sm">
            <a
              href={`mailto:${EMAIL}`}
              className="inline-flex items-center gap-2 hover:text-[#8C333A] transition-colors"
            >
              <Mail size={16} />
              {EMAIL}
            </a>
            <a
              href="tel:+917470675398"
              className="inline-flex items-center gap-2 hover:text-[#8C333A] transition-colors"
            >
              <Phone size={16} />
              +91 74706 75398
            </a>
            <span className="inline-flex items-center gap-2 text-[#2B1F1B]/70">
              <MapPin size={16} />
              1137, Sanjeevani Nagar, Jabalpur, MP
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
