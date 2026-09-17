import Link from "next/link";
import { Icon } from "@iconify/react";
import { footerNavigation } from "@/config/navigation";
import { BrandLogo } from "../BrandLogo";

type SocialLink = {
  label: string;
  href: string;
  icon: string;
};

const socialLinks: SocialLink[] = [
  {
    label: "Instagram",
    href: "https://www.instagram.com/harshhasthkala/?hl=en",
    icon: "simple-icons:instagram",
  },
  {
    label: "WhatsApp",
    href: "https://api.whatsapp.com/send?phone=7470675398&text=I%20would%20like%20to%20know%20more%20about%20your%20range%20of%20customized%20products.",
    icon: "simple-icons:whatsapp",
  },
  {
    label: "Amazon",
    href: "https://www.amazon.in/stores/HarshHasthkala/page/6CB8FF25-7AC8-4EEA-8652-5F41560237BB?language=en_IN&ref_=cm_sw_r_ud_sf_stores_R84R6MZFCPRZNXHKF2ZQ",
    icon: "simple-icons:amazon",
  },
  {
    label: "Flipkart",
    href: "https://www.flipkart.com/search?q=harsh+hasthkala",
    icon: "simple-icons:flipkart",
  },
  {
    label: "Website",
    href: "https://www.harshhasthkala.com",
    icon: "lucide:globe",
  },
];

type PaymentMethod = {
  label: string;
  icon: string;
};

const paymentMethods: PaymentMethod[] = [
  { label: "UPI", icon: "thesvg-color:upi" },
  { label: "Visa", icon: "logos:visa" },
  { label: "Mastercard", icon: "logos:mastercard" },
];  

export function Footer() {
  return (
    <footer className="mt-auto bg-foreground text-background">
      <div className="container-wrapper py-14 md:py-18 lg:py-24">
        <div className="grid gap-14 lg:grid-cols-[1.1fr_1.5fr_1.1fr] lg:gap-16">
          {/* Brand */}
          <div className="space-y-8">
            <div className="[&_span]:text-background">
              <BrandLogo />
            </div>

            <p className="max-w-sm text-sm leading-6 text-background/70">
              Thoughtful, handcrafted gifts designed to turn your favourite
              memories into keepsakes you&apos;ll treasure for years.
            </p>

            <div>
              <p className="mb-3 text-xs font-medium text-background/45">
                Find us elsewhere
              </p>

              <div className="flex flex-wrap gap-2.5">
                {socialLinks.map((social) => (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={social.label}
                    title={social.label}
                    className="group flex h-11 w-11 items-center justify-center rounded-full bg-background/10 text-background/75 ring-1 ring-background/10 transition-all duration-300 hover:-translate-y-0.5 hover:bg-background/15 hover:text-background"
                  >
                    <Icon
                      icon={social.icon}
                      className="h-5 w-5 transition-transform duration-300 group-hover:scale-110"
                    />
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav aria-label="Footer navigation">
            {/* Mobile accordion */}
            <div className="divide-y divide-background/10 lg:hidden">
              {footerNavigation.map((group) => (
                <details key={group.title} className="group">
                  <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">
                    {group.title}
                    <Icon
                      icon="lucide:chevron-down"
                      className="h-4 w-4 text-background/50 transition-transform duration-300 group-open:rotate-180"
                    />
                  </summary>

                  <ul className="space-y-1 pb-4">
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          className="flex min-h-11 items-center text-sm text-background/70 transition-colors hover:text-background"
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

          {/* Newsletter + contact */}
          <div className="space-y-7">
            <div>
              <h2 className="text-base font-semibold">
                A little joy, delivered
              </h2>

              <p className="mt-2 text-sm leading-6 text-background/70">
                New designs, gifting inspiration, and thoughtful offers, shared occasionally.
              </p>
            </div>

            <form action="/" method="get">
              <label htmlFor="newsletter-email" className="sr-only">
                Email address
              </label>

              <div className="flex items-center rounded-xl border border-background/15 bg-background/5 pl-4 pr-1.5 backdrop-blur-sm focus-within:border-background/30">
                <input
                  id="newsletter-email"
                  type="email"
                  placeholder="Email address"
                  className="h-12 flex-1 bg-transparent text-sm text-background outline-none placeholder:text-background/45"
                />

                <button
                  type="submit"
                  aria-label="Subscribe"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-all hover:scale-105 hover:bg-primary-hover"
                >
                  <Icon icon="lucide:send" className="h-4 w-4" />
                </button>
              </div>
            </form>

            <address className="space-y-3 text-sm not-italic text-background/70">
              <a
                href="mailto:harshhasthkala@gmail.com"
                className="block transition-colors hover:text-background"
              >
                harshhasthkala@gmail.com
              </a>

              <a
                href="tel:+917470675398"
                className="inline-flex items-center gap-2 transition-colors hover:text-background"
              >
                <Icon icon="lucide:phone" className="h-4 w-4" />
                +91 74706 75398
              </a>

              <p className="text-background/50">Mon-Sat, 10:00-18:00 IST</p>
            </address>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 flex flex-col gap-6 border-t border-background/10 pt-6 lg:flex-row lg:items-center lg:justify-between">
          <p className="order-3 text-center text-xs text-background/55 lg:order-1 lg:text-left">
            © {new Date().getFullYear()} Harsh Hasthkala. All rights reserved.
          </p>

          <div className="order-1 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs lg:order-2 lg:justify-start">
            <Link href="/policies/privacy" className="text-background/70 hover:text-background">
              Privacy
            </Link>
            <Link href="/policies/payment" className="text-background/70 hover:text-background">
              Payment
            </Link>
            <Link href="/policies/refund" className="text-background/70 hover:text-background">
              Refunds
            </Link>
            <Link href="/policies/shipping" className="text-background/70 hover:text-background">
              Shipping
            </Link>
          </div>

          <div className="order-2 flex justify-center lg:order-3 lg:justify-end">
            {paymentMethods.map((method) => (
              <span
                key={method.label}
                aria-label={method.label}
                title={method.label}
                className="flex h-8 w-11 items-center justify-center"
              >
                <Icon icon={method.icon} className="h-6 w-8" />
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}