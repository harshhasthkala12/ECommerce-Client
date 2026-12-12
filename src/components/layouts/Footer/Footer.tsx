import Link from "next/link";
import { Icon } from "@iconify/react";
import { Globe2 } from "lucide-react";
import { FaAmazon } from "react-icons/fa";
import { SiInstagram, SiWhatsapp } from "react-icons/si";
import type { ReactNode } from "react";
import { footerNavigation } from "@/config/navigation";
import { BrandLogo } from "../BrandLogo";

const brandIconClass =
  "h-5 w-5 transition-transform duration-300 group-hover:scale-110";

function FlipkartIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={brandIconClass}
    >
      <path d="M3.833 1.333a.993.993 0 0 0-.333.061V1c0-.551.449-1 1-1h14.667c.551 0 1 .449 1 1v.333H3.833zm17.334 2.334H2.833c-.551 0-1 .449-1 1V23c0 .551.449 1 1 1h7.3l1.098-5.645h-2.24c-.051 0-5.158-.241-5.158-.241l4.639-.327-.078-.366-1.978-.285 1.882-.158-.124-.449-3.075-.467s3.341-.373 3.392-.373h3.232l.247-1.331c.289-1.616.945-2.807 1.973-3.693 1.033-.892 2.344-1.332 3.937-1.332.643 0 1.053.151 1.231.463.118.186.201.516.279.859.074.352.14.671.095.903-.057.345-.461.465-1.197.465h-.253c-1.327 0-2.134.763-2.405 2.31l-.243 1.355h1.54c.574 0 .781.402.622 1.306-.17.941-.539 1.36-1.111 1.36H14.9L13.804 24h7.362c.551 0 1-.449 1-1V4.667a1 1 0 0 0-.999-1zM20.5 2.333A.334.334 0 0 0 20.167 2H3.833a.334.334 0 0 0-.333.333V3h17v-.667z" />
    </svg>
  );
}

type SocialLink = {
  label: string;
  href: string;
  icon: ReactNode;
};

const socialLinks: SocialLink[] = [
  {
    label: "Instagram",
    href: "https://www.instagram.com/harshhasthkala/?hl=en",
    icon: <SiInstagram className={brandIconClass} aria-hidden="true" />,
  },
  {
    label: "WhatsApp",
    href: "https://api.whatsapp.com/send?phone=7470675398&text=I%20would%20like%20to%20know%20more%20about%20your%20range%20of%20customized%20products.",
    icon: <SiWhatsapp className={brandIconClass} aria-hidden="true" />,
  },
  {
    label: "Amazon",
    href: "https://www.amazon.in/stores/HarshHasthkala/page/6CB8FF25-7AC8-4EEA-8652-5F41560237BB?language=en_IN&ref_=cm_sw_r_ud_sf_stores_R84R6MZFCPRZNXHKF2ZQ",
    icon: <FaAmazon className={brandIconClass} aria-hidden="true" />,
  },
  {
    label: "Flipkart",
    href: "https://www.flipkart.com/search?q=harsh+hasthkala",
    icon: <FlipkartIcon />,
  },
  {
    label: "Website",
    href: "https://www.harshhasthkala.com",
    icon: <Globe2 className={brandIconClass} aria-hidden="true" />,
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
    <footer className="bg-foreground text-background mt-auto">
      <div className="container-wrapper py-14 md:py-18 lg:py-24">
        <div className="grid gap-14 lg:grid-cols-[1.1fr_1.5fr_1.1fr] lg:gap-16">
          {/* Brand */}
          <div className="space-y-8">
            <div className="[&_span]:text-background">
              <BrandLogo />
            </div>

            <p className="text-background/70 max-w-sm text-sm leading-6">
              Thoughtful, handcrafted gifts designed to turn your favourite
              memories into keepsakes you&apos;ll treasure for years.
            </p>

            <div>
              <p className="text-background/45 mb-3 text-xs font-medium">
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
                    className="group bg-background/10 text-background/75 ring-background/10 hover:bg-background/15 hover:text-background flex h-11 w-11 items-center justify-center rounded-full ring-1 transition-all duration-300 hover:-translate-y-0.5"
                  >
                    {social.icon}
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav aria-label="Footer navigation">
            {/* Mobile accordion */}
            <div className="divide-background/10 divide-y lg:hidden">
              {footerNavigation.map((group) => (
                <details key={group.title} className="group">
                  <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">
                    {group.title}
                    <Icon
                      icon="lucide:chevron-down"
                      className="text-background/50 h-4 w-4 transition-transform duration-300 group-open:rotate-180"
                    />
                  </summary>

                  <ul className="space-y-1 pb-4">
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          className="text-background/70 hover:text-background flex min-h-11 items-center text-sm transition-colors"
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
                          className="text-background/70 hover:text-background text-sm transition-colors"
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

              <p className="text-background/70 mt-2 text-sm leading-6">
                New designs, gifting inspiration, and thoughtful offers, shared
                occasionally.
              </p>
            </div>

            <form action="/" method="get">
              <label htmlFor="newsletter-email" className="sr-only">
                Email address
              </label>

              <div className="border-background/15 bg-background/5 focus-within:border-background/30 flex items-center rounded-xl border pr-1.5 pl-4 backdrop-blur-sm">
                <input
                  id="newsletter-email"
                  type="email"
                  placeholder="Email address"
                  className="text-background placeholder:text-background/45 h-12 flex-1 bg-transparent text-sm outline-none"
                />

                <button
                  type="submit"
                  aria-label="Subscribe"
                  className="bg-primary text-primary-foreground hover:bg-primary-hover flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all hover:scale-105"
                >
                  <Icon icon="lucide:send" className="h-4 w-4" />
                </button>
              </div>
            </form>

            <address className="text-background/70 space-y-3 text-sm not-italic">
              <a
                href="mailto:harshhasthkala@gmail.com"
                className="hover:text-background block transition-colors"
              >
                harshhasthkala@gmail.com
              </a>

              <a
                href="tel:+917470675398"
                className="hover:text-background inline-flex items-center gap-2 transition-colors"
              >
                <Icon icon="lucide:phone" className="h-4 w-4" />
                +91 74706 75398
              </a>

              <p className="text-background/50">Mon-Sat, 10:00-18:00 IST</p>
            </address>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="border-background/10 mt-12 flex flex-col gap-6 border-t pt-6 lg:flex-row lg:items-center lg:justify-between">
          <p className="text-background/55 order-3 text-center text-xs lg:order-1 lg:text-left">
            © {new Date().getFullYear()} Harsh Hasthkala. All rights reserved.
          </p>

          <div className="order-1 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs lg:order-2 lg:justify-start">
            <Link
              href="/policies/privacy"
              className="text-background/70 hover:text-background"
            >
              Privacy
            </Link>
            <Link
              href="/policies/payment"
              className="text-background/70 hover:text-background"
            >
              Payment
            </Link>
            <Link
              href="/policies/refund"
              className="text-background/70 hover:text-background"
            >
              Refunds
            </Link>
            <Link
              href="/policies/shipping"
              className="text-background/70 hover:text-background"
            >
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
