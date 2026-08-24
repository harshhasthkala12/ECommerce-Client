import Link from "next/link";
import {
  BadgeCheck,
  ChevronDown,
  LockKeyhole,
  PackageCheck,
  Phone,
  Send,
  Sparkles,
} from "lucide-react";
import {
  FaInstagram,
  FaLinkedinIn,
  FaPinterestP,
  FaAmazon,
  FaWhatsapp,
  FaMapMarkerAlt,
  FaGlobe,
} from "react-icons/fa";
import { SiFlickr } from "react-icons/si";
import { footerNavigation } from "@/config/navigation";
import { BrandLogo } from "../BrandLogo";

const socialLinks = [
  {
    label: "Instagram",
    href: "https://www.instagram.com/harshhasthkala/?hl=en",
    icon: FaInstagram,
    color: "hover:text-pink-400",
  },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/company/harsh-hasthkala/",
    icon: FaLinkedinIn,
    color: "hover:text-blue-400",
  },
  {
    label: "Pinterest",
    href: "https://in.pinterest.com/hhkgifts/",
    icon: FaPinterestP,
    color: "hover:text-red-400",
  },
  {
    label: "Amazon",
    href: "https://www.amazon.in/stores/HarshHasthkala/page/6CB8FF25-7AC8-4EEA-8652-5F41560237BB?language=en_IN&ref_=cm_sw_r_ud_sf_stores_R84R6MZFCPRZNXHKF2ZQ",
    icon: FaAmazon,
    color: "hover:text-yellow-400",
  },
  {
    label: "Flipkart",
    href: "https://www.flipkart.com/search?q=harsh+hasthkala",
    icon: SiFlickr,
    color: "hover:text-blue-300",
  },
  {
    label: "Website",
    href: "https://www.harshhasthkala.com",
    icon: FaGlobe,
    color: "hover:text-blue-300",
  },
  {
    label: "Location",
    href: "https://maps.app.goo.gl/yYQFekezn9Dgi8k78",
    icon: FaMapMarkerAlt,
    color: "hover:text-green-400",
  },
  {
    label: "WhatsApp",
    href: "https://api.whatsapp.com/send?phone=7470675398&text=I%20would%20like%20to%20know%20more%20about%20your%20range%20of%20customized%20products.",
    icon: FaWhatsapp,
    color: "hover:text-green-500",
  },
] as const;

const trustItems = [
  { label: "Secure payment", icon: LockKeyhole },
  { label: "Made in India", icon: Sparkles },
  { label: "Fast shipping", icon: PackageCheck },
  { label: "Premium quality", icon: BadgeCheck },
] as const;

export function Footer() {
  return (
    <footer className="mt-auto bg-foreground text-background">
      <div className="container-wrapper py-12 md:py-16 lg:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_1.6fr_1.1fr] lg:gap-16">
          {/* Brand */}
          <div className="space-y-6">
            <div className="[&_span]:text-background">
              <BrandLogo />
            </div>

            <p className="max-w-sm text-sm leading-6 text-background/70">
              Thoughtful, handcrafted gifts designed to turn your favourite
              memories into keepsakes you&apos;ll treasure for years.
            </p>

            <div className="mt-6">
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.22em] text-background/45">
                Follow Us
              </p>

              <div className="grid grid-cols-4 gap-3 sm:flex sm:flex-wrap">
                {socialLinks.map(({ label, href, icon: Icon, color }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={label}
                    className={`group flex h-12 w-12 items-center justify-center rounded-2xl border border-background/10 bg-background/5 text-background/70 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-background/20 hover:bg-background/10 ${color}`}
                  >
                    <Icon className="text-xl transition-transform duration-300 group-hover:scale-110" />
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav aria-label="Footer navigation">
            {/* Mobile Accordion */}
            <div className="divide-y divide-background/10 lg:hidden">
              {footerNavigation.map((group) => (
                <details key={group.title} className="group">
                  <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">
                    {group.title}
                    <ChevronDown className="h-4 w-4 transition-transform duration-300 group-open:rotate-180" />
                  </summary>

                  <ul className="space-y-1 pb-4">
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          className="flex min-h-[44px] items-center text-sm text-background/70 transition-colors hover:text-background"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>

            {/* Desktop */}
            <div className="hidden lg:grid lg:grid-cols-3 lg:gap-10">
              {footerNavigation.map((group) => (
                <div key={group.title}>
                  <h3 className="text-sm font-semibold">{group.title}</h3>

                  <ul className="mt-4 space-y-3">
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          className="text-sm text-background/70 transition-colors hover:text-background"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </nav>

          {/* Newsletter */}
          <div className="space-y-6">
            <div>
              <h2 className="text-base font-semibold">
                A little joy, delivered
              </h2>

              <p className="mt-3 text-sm leading-6 text-background/70">
                New designs, gifting inspiration, and thoughtful offers—shared
                occasionally.
              </p>
            </div>

            <form action="/" method="get">
              <label htmlFor="newsletter-email" className="sr-only">
                Email address
              </label>

              <div className="rounded-2xl bg-background/10 p-1 backdrop-blur">
                <div className="flex items-center rounded-xl bg-background">
                  <input
                    id="newsletter-email"
                    type="email"
                    placeholder="Email address"
                    className="h-12 flex-1 bg-transparent px-4 text-sm text-foreground outline-none placeholder:text-muted-foreground"
                  />

                  <button
                    type="submit"
                    aria-label="Subscribe"
                    className="m-1 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground transition-all hover:bg-primary-hover hover:scale-105"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </form>

            <address className="space-y-3 text-sm not-italic text-background/70">
              <a
                href="mailto:hello@harshhasthkala.com"
                className="block transition-colors hover:text-background"
              >
                harshhasthkala@gmail.com
              </a>

              <a
                href="tel:+917470675398"
                className="inline-flex items-center gap-2 transition-colors hover:text-background"
              >
                <Phone className="h-4 w-4" />
                +91 74706 75398
              </a>

              <p>Mon–Sat · 10:00–18:00 IST</p>
            </address>
          </div>
        </div>

        {/* Trust Section */}
        <div className="mt-12 md:mt-14">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {trustItems.map(({ label, icon: Icon }) => (
              <div
                key={label}
                className="flex flex-col items-center justify-center rounded-2xl border border-background/10 bg-background/5 px-4 py-5 text-center backdrop-blur-sm transition-colors hover:bg-background/10"
              >
                <Icon className="mb-2 h-5 w-5 text-primary" />
                <span className="text-xs font-medium leading-5">{label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom */}
        <div className="mt-10 border-t border-background/10 pt-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <p className="text-center text-xs text-background/55 lg:text-left">
              © {new Date().getFullYear()} Harsh Hasthkala. All rights reserved.
            </p>

            <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs lg:justify-start">
              <Link href="/policies/privacy" className="hover:text-background">
                Privacy
              </Link>
              <Link href="/policies/payment" className="hover:text-background">
                Payment
              </Link>
              <Link href="/policies/refund" className="hover:text-background">
                Refunds
              </Link>
              <Link href="/policies/shipping" className="hover:text-background">
                Shipping
              </Link>
            </div>

            <div className="flex justify-center gap-2 lg:justify-end">
              {["UPI", "VISA", "MC"].map((item) => (
                <span
                  key={item}
                  className="rounded-md border border-background/20 px-3 py-1 text-[11px] font-medium text-background/70"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
