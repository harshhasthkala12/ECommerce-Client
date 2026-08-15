import Link from "next/link";
import {
  BadgeCheck,
  Camera,
  ChevronDown,
  LockKeyhole,
  MapPin,
  MessageCircle,
  PackageCheck,
  Phone,
  Play,
  Send,
  Sparkles,
  Users,
} from "lucide-react";
import { footerNavigation } from "@/config/navigation";
import { BrandLogo } from "../BrandLogo";

const socialLinks = [
  { label: "Instagram", href: "https://instagram.com", icon: Camera },
  { label: "Facebook", href: "https://facebook.com", icon: Users },
  { label: "Pinterest", href: "https://pinterest.com", icon: MapPin },
  { label: "YouTube", href: "https://youtube.com", icon: Play },
  {
    label: "WhatsApp",
    href: "https://wa.me/917470675398",
    icon: MessageCircle,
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
    <footer className="bg-foreground text-background mt-auto">
      <div className="container-wrapper py-14 lg:py-20">
        <div className="grid gap-12 xl:grid-cols-[1.1fr_1.7fr_1.2fr] xl:gap-16">
          <div>
            <div className="[&_span]:text-background">
              <BrandLogo />
            </div>
            <p className="text-small text-background/70 mt-5 max-w-sm leading-6">
              Thoughtful, handcrafted gifts designed to turn your favourite
              memories into pieces worth keeping.
            </p>
            <div className="mt-6 flex gap-2">
              {socialLinks.map(({ label, href, icon: Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={label}
                  className="center bg-background/10 text-background hover:bg-primary size-11 rounded-full transition-colors"
                >
                  <Icon
                    aria-hidden="true"
                    className="size-4.5"
                    strokeWidth={1.7}
                  />
                </a>
              ))}
            </div>
          </div>
          <nav
            aria-label="Footer navigation"
            className="border-background/15 divide-background/15 border-y sm:grid sm:grid-cols-3 sm:gap-8 sm:divide-y-0 sm:border-0"
          >
            {footerNavigation.map((group) => (
              <details
                key={group.title}
                className="footer-details group border-background/15 border-b last:border-b-0 sm:border-0"
              >
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between text-sm font-semibold marker:content-none sm:min-h-0 sm:cursor-default [&::-webkit-details-marker]:hidden">
                  {group.title}
                  <ChevronDown
                    aria-hidden
                    className="size-4 transition-transform group-open:rotate-180 sm:hidden"
                  />
                </summary>
                <ul className="space-y-1 pb-5 sm:mt-4 sm:space-y-3 sm:pb-0">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-small text-background/65 hover:text-background flex min-h-11 items-center transition-colors sm:min-h-0"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </nav>
          <div>
            <h2 className="text-small font-semibold">
              A little joy, delivered
            </h2>
            <p className="text-small text-background/65 mt-3 leading-6">
              New designs, gifting inspiration, and occasional offers—sent
              thoughtfully.
            </p>
            <form className="mt-5" action="/" method="get">
              <label htmlFor="newsletter-email" className="sr-only">
                Email address
              </label>
              <div className="bg-background flex min-h-12 rounded-xl p-1 sm:rounded-full">
                <input
                  id="newsletter-email"
                  type="email"
                  placeholder="Email address"
                  className="text-small text-foreground placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent px-4 outline-none"
                />
                <button
                  type="submit"
                  className="center bg-primary text-primary-foreground hover:bg-primary-hover size-11 shrink-0 rounded-lg transition-colors sm:rounded-full"
                  aria-label="Subscribe to newsletter"
                >
                  <Send aria-hidden="true" className="size-4" />
                </button>
              </div>
            </form>
            <address className="text-small text-background/65 mt-6 space-y-2 not-italic">
              <a
                href="mailto:hello@harshhasthkala.com"
                className="hover:text-background block"
              >
                hello@harshhasthkala.com
              </a>
              <a
                href="tel:+917470675398"
                className="hover:text-background inline-flex items-center gap-2"
              >
                <Phone aria-hidden="true" className="size-3.5" />
                +91 74706 75398
              </a>
              <p>Mon–Sat · 10:00–18:00 IST</p>
            </address>
          </div>
        </div>
        <ul
          aria-label="Our commitments"
          className="bg-background/15 mt-14 grid grid-cols-2 gap-px overflow-hidden rounded-xl lg:grid-cols-4"
        >
          {trustItems.map(({ label, icon: Icon }) => (
            <li
              key={label}
              className="bg-foreground flex items-center justify-center gap-2.5 px-3 py-5 text-xs font-medium"
            >
              <Icon aria-hidden="true" className="text-primary size-4.5" />
              {label}
            </li>
          ))}
        </ul>
        <div className="border-background/15 text-caption text-background/55 mt-8 flex flex-col gap-4 border-t pt-7 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} Harsh Hasthkala. All rights reserved.
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/policies/privacy" className="hover:text-background">
              Privacy
            </Link>
            <Link href="/policies/terms" className="hover:text-background">
              Terms
            </Link>
            <Link href="/policies/refund" className="hover:text-background">
              Refunds
            </Link>
            <Link href="/policies/shipping" className="hover:text-background">
              Shipping
            </Link>
          </div>
          <div
            aria-label="Accepted payment methods"
            className="flex items-center gap-2"
          >
            <span className="border-background/20 rounded-sm border px-2 py-1">
              UPI
            </span>
            <span className="border-background/20 rounded-sm border px-2 py-1">
              VISA
            </span>
            <span className="border-background/20 rounded-sm border px-2 py-1">
              MC
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
