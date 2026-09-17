import type { Metadata } from "next";
import { Fraunces, Work_Sans } from "next/font/google";
import { Mail, Phone, MapPin, ArrowRight, HelpCircle } from "lucide-react";
import FAQAccordion from "./FAQAccordion";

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
  title: "FAQs | Harsh Hasthkala",
  description:
    "Answers to common questions about Harsh Hasthkala — our gifts, customization, ordering, shipping and returns.",
};

type FaqItem = {
  question: string;
  answer: string;
};

const FAQ_DATA: FaqItem[] = [
  {
    question: "What is HarshHasthkala?",
    answer:
      "HarshHasthkala is a gift company based in Jabalpur, Madhya Pradesh, India. We offer a wide range of unique and personalized gifts for all occasions.",
  },
  {
    question: "What kind of gifts do you sell?",
    answer:
      "We sell a variety of gifts, including personalized items and handicraft items.",
  },
  {
    question: "Do you offer customization on gifts?",
    answer:
      "Yes, we offer customization on many of our gifts. You can personalize them with names, dates, messages, and more.",
  },
  {
    question: "How do I place an order?",
    answer:
      "You can easily place an order on our website https://harshhasthkala.com/. Browse our selection of gifts, choose the ones you like, and add them to your cart. Then, proceed to checkout and enter your shipping information.",
  },
  {
    question: "What are your shipping rates?",
    answer:
      "Shipping rates are calculated based on the weight and destination of your order. You can see the estimated shipping cost during checkout.",
  },
  {
    question: "Do you offer international shipping?",
    answer: "We currently only offer shipping within India.",
  },
  {
    question: "How long will it take to receive my order?",
    answer:
      "Delivery times vary depending on your location and the products you order. Most orders are delivered within 3-5 business days.",
  },
  {
    question: "What payment methods do you accept?",
    answer:
      "We want you to be happy with your purchase. If you are not satisfied with your order, you can return it for a full refund within 14 days of receipt. Please see our return policy for more details.",
  },
  {
    question: "Do you have a physical store?",
    answer:
      "We currently do not have a physical store. However, you can browse and purchase our gifts conveniently online.",
  },
  {
    question: "How can I contact you?",
    answer:
      "You can contact us by email at harshhasthkala@gmail.com or by phone at 7470675398.",
  },
];

export default function FAQPage() {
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
        <section className="max-w-4xl mx-auto px-6 lg:px-10 pt-16 pb-14 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#8C333A]/25 bg-[#F3DCD2]/60 px-3.5 py-1.5 text-sm text-[#732A30] mb-7">
            <HelpCircle size={14} className="text-[#8C333A]" />
            Frequently asked questions
          </div>
          <h1 className="font-serif-brand text-[2.5rem] leading-[1.1] sm:text-5xl sm:leading-[1.08] font-semibold tracking-tight mb-6">
            Questions, answered.
          </h1>
          <p className="text-[17px] leading-relaxed text-[#2B1F1B]/75 max-w-xl mx-auto">
            Everything you need to know about ordering, customizing and
            receiving your Harsh Hasthkala gifts. Can't find what you're
            looking for? Reach out and we'll help directly.
          </p>
        </section>

        {/* FAQ list */}
        <section className="max-w-3xl mx-auto px-6 lg:px-10 pb-20">
          <FAQAccordion items={FAQ_DATA} />
        </section>

        {/* CTA / contact */}
        <section className="bg-[#2B1F1B] text-[#FBF3E9]">
          <div className="max-w-6xl mx-auto px-6 lg:px-10 py-20 text-center">
            <h2 className="font-serif-brand text-3xl sm:text-4xl font-semibold mb-4">
              Still have a question?
            </h2>
            <p className="text-[#FBF3E9]/70 max-w-md mx-auto mb-10">
              Write to us or call — we're happy to help you find the right
              gift.
            </p>
            <div className="flex flex-wrap justify-center gap-6 text-sm mb-10">
              <a
                href="mailto:harshhasthkala@gmail.com"
                className="inline-flex items-center gap-2 hover:text-[#A9824C] transition-colors"
              >
                <Mail size={16} />
                harshhasthkala@gmail.com
              </a>
              <a
                href="tel:+917470675398"
                className="inline-flex items-center gap-2 hover:text-[#A9824C] transition-colors"
              >
                <Phone size={16} />
                +91 74706 75398
              </a>
              <span className="inline-flex items-center gap-2 text-[#FBF3E9]/70">
                <MapPin size={16} />
                1137, Sanjeevani Nagar, Jabalpur, MP
              </span>
            </div>
            <a
              href="https://harshhasthkala.com/"
              className="inline-flex items-center gap-2 rounded-full bg-[#8C333A] text-[#FBF3E9] px-6 py-3 text-[15px] font-medium hover:bg-[#732A30] transition-colors"
            >
              Visit the shop
              <ArrowRight size={16} />
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}