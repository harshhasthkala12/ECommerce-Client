import type { Metadata } from "next";
import Link from "next/link";
import { Fraunces, Work_Sans } from "next/font/google";
import {
  Palette,
  Heart,
  Users,
  Sparkles,
  Mail,
  Phone,
  MapPin,
  ArrowRight,
  Gift,
  Frame,
  Music2,
  type LucideIcon,
} from "lucide-react";
import { FaLinkedinIn } from "react-icons/fa";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-fraunces",
});

const workSans = Work_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-work-sans",
});

export const metadata: Metadata = {
  title: "Careers | Harsh Hasthkala",
  description:
    "Join the Harsh Hasthkala studio in Jabalpur. Open roles in craft & personalization, operations, customer care, marketing and design.",
};

type Role = {
  title: string;
  dept: string;
  location: string;
  type: string;
};

const ROLES: Role[] = [
  {
    title: "Craft & Personalization Artisan",
    dept: "Production",
    location: "Jabalpur, MP",
    type: "Full-time",
  },
  {
    title: "Packaging & Fulfilment Associate",
    dept: "Operations",
    location: "Jabalpur, MP",
    type: "Full-time",
  },
  {
    title: "Customer Care Executive",
    dept: "Customer Support",
    location: "Jabalpur, MP",
    type: "Full-time",
  },
  {
    title: "Social Media & Content Creator",
    dept: "Marketing",
    location: "Jabalpur, MP",
    type: "Full-time / Internship",
  },
  {
    title: "Graphic & Product Design Intern",
    dept: "Design",
    location: "Jabalpur, MP",
    type: "Internship",
  },
];

type Value = {
  icon: LucideIcon;
  title: string;
  text: string;
};

const VALUES: Value[] = [
  {
    icon: Palette,
    title: "Hands-on craftsmanship",
    text: "You'll learn and shape techniques across acrylic, wood, canvas and personalization work — not sit behind a spec sheet.",
  },
  {
    icon: Heart,
    title: "Customer-first warmth",
    text: "Every piece we make is going to matter to someone's someone. That responsibility shows up in how we work.",
  },
  {
    icon: Users,
    title: "Small team, real ownership",
    text: "No layers to wade through. A good idea on Monday can be on the shop floor by Friday.",
  },
  {
    icon: Sparkles,
    title: "Room to grow",
    text: "As Harsh Hasthkala grows across India, the people who built it early grow with it.",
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
    title: "Send your resume & portfolio",
    text: "Email us or drop a WhatsApp message — tell us what you make or what you'd like to make.",
  },
  {
    n: "2",
    title: "A quick conversation",
    text: "A short call or in-person chat about the role, your craft, and what you're looking for.",
  },
  {
    n: "3",
    title: "A trial project",
    text: "A small, paid piece of real work — for craft and design roles, this often means a hands-on trial.",
  },
  {
    n: "4",
    title: "Welcome to the studio",
    text: "If it's a fit on both sides, you're in. We'll set you up and get you making from week one.",
  },
];

type Tag = {
  icon: LucideIcon;
  label: string;
  rotate: string;
  top: string;
};

const TAGS: Tag[] = [
  { icon: Frame, label: "Frames & Portraits", rotate: "-rotate-3", top: "top-0" },
  { icon: Gift, label: "Gift Hampers", rotate: "rotate-2", top: "top-16" },
  { icon: Music2, label: "Spotify Keepsakes", rotate: "-rotate-1", top: "top-32" },
];

export default function CareerPage() {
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
              Now hiring in Jabalpur
            </div>
            <h1 className="font-serif-brand text-[2.75rem] leading-[1.08] sm:text-6xl sm:leading-[1.05] font-semibold tracking-tight mb-6">
              Where craft meets career.
            </h1>
            <p className="text-[17px] leading-relaxed text-[#2B1F1B]/75 max-w-md mb-9">
              We're a small studio of artisans turning ordinary moments into
              things people keep for years. If you'd rather make something
              real than sit in on another meeting about it, we'd like to meet
              you.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <a
                href="#openings"
                className="inline-flex items-center gap-2 rounded-full bg-[#8C333A] text-[#FBF3E9] px-6 py-3 text-[15px] font-medium hover:bg-[#732A30] transition-colors"
              >
                View open roles
                <ArrowRight size={16} />
              </a>
              <a
                href="mailto:harshhasthkala@gmail.com"
                className="inline-flex items-center gap-2 rounded-full border border-[#2B1F1B]/20 px-6 py-3 text-[15px] font-medium hover:border-[#8C333A] hover:text-[#8C333A] transition-colors"
              >
                <Mail size={16} />
                Email your portfolio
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

        {/* Values */}
        <section className="bg-[#F3DCD2]/40 border-y border-[#2B1F1B]/10">
          <div className="max-w-6xl mx-auto px-6 lg:px-10 py-20">
            <h2 className="font-serif-brand text-3xl sm:text-4xl font-semibold mb-3 max-w-lg">
              Craft is in the details — so is the work culture.
            </h2>
            <p className="text-[#2B1F1B]/70 max-w-xl mb-14">
              A handful of things stay true no matter which team you join.
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {VALUES.map((v) => {
                const Icon = v.icon;
                return (
                  <div key={v.title}>
                    <div className="w-11 h-11 rounded-full bg-[#8C333A] flex items-center justify-center mb-4">
                      <Icon size={19} className="text-[#FBF3E9]" />
                    </div>
                    <h3 className="font-serif-brand text-lg font-medium mb-2">
                      {v.title}
                    </h3>
                    <p className="text-[14.5px] leading-relaxed text-[#2B1F1B]/70">
                      {v.text}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Openings */}
        <section id="openings" className="max-w-6xl mx-auto px-6 lg:px-10 py-20">
          <h2 className="font-serif-brand text-3xl sm:text-4xl font-semibold mb-3">
            Open positions
          </h2>
          <p className="text-[#2B1F1B]/70 max-w-xl mb-6">
            Every role below works out of our Jabalpur studio. Don't see a
            fit? Write to us anyway — we're growing quickly.
          </p>

          <a
            href="https://www.linkedin.com/company/harsh-hasthkala/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-[#8C333A]/25 bg-[#F3DCD2]/60 px-5 py-3 text-[15px] font-medium text-[#732A30] hover:bg-[#8C333A] hover:text-[#FBF3E9] transition-colors mb-10"
          >
            <FaLinkedinIn size={18} />
            See more job openings on LinkedIn
            <ArrowRight size={16} />
          </a>

          <div className="divide-y divide-[#2B1F1B]/10 border-t border-b border-[#2B1F1B]/10">
            {ROLES.map((role) => (
              <div
                key={role.title}
                className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-6"
              >
                <div>
                  <h3 className="font-serif-brand text-xl font-medium mb-2">
                    {role.title}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[#F3DCD2] text-[#732A30]">
                      {role.dept}
                    </span>
                    <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[#2B1F1B]/[0.05] text-[#2B1F1B]/70 flex items-center gap-1">
                      <MapPin size={11} />
                      {role.location}
                    </span>
                    <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[#2B1F1B]/[0.05] text-[#2B1F1B]/70">
                      {role.type}
                    </span>
                  </div>
                </div>
                <a
                  href={`mailto:harshhasthkala@gmail.com?subject=Application: ${encodeURIComponent(
                    role.title
                  )}`}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#8C333A] group-hover:gap-2.5 transition-all shrink-0"
                >
                  Apply
                  <ArrowRight size={15} />
                </a>
              </div>
            ))}
          </div>
        </section>

        {/* Process */}
        <section className="bg-[#2B1F1B] text-[#FBF3E9]">
          <div className="max-w-6xl mx-auto px-6 lg:px-10 py-20">
            <h2 className="font-serif-brand text-3xl sm:text-4xl font-semibold mb-14 max-w-lg">
              How you'll join us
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
        <section className="max-w-6xl mx-auto px-6 lg:px-10 py-20 text-center">
          <h2 className="font-serif-brand text-3xl sm:text-4xl font-semibold mb-4">
            Spread the love, one gift — and one hire — at a time.
          </h2>
          <p className="text-[#2B1F1B]/70 max-w-md mx-auto mb-10">
            Reach out directly and tell us a little about yourself.
          </p>
          <div className="flex flex-wrap justify-center gap-6 text-sm">
            <a
              href="mailto:harshhasthkala@gmail.com"
              className="inline-flex items-center gap-2 hover:text-[#8C333A] transition-colors"
            >
              <Mail size={16} />
              harshhasthkala@gmail.com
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