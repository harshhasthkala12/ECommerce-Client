"use client";

import React, { useState } from "react";
import { HelpCircle, Heart, ChevronDown } from "lucide-react";

const faqData = [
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
      "You can easily place an order on our website [https://harshhasthkala.com/](https://harshhasthkala.com/). Browse our selection of gifts, choose the ones you like, and add them to your cart. Then, proceed to checkout and enter your shipping information.",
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
      "You can contact us by email at [harshhasthkala@gmail.com](mailto\\:harshhasthkala@gmail.com) or by phone at 7470675398.",
  },
];

const FAQPage = () => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const handleToggle = (index: number) => {
    setActiveIndex(activeIndex === index ? null : index);
  };

  return (
    <div className="min-h-screen bg-white py-16 px-4">
      <div className="max-w-5xl mx-auto">

        {/* Header Section */}
        <div className="text-center mb-12">
          <div className="flex items-center justify-center mb-5">
            <HelpCircle
              size={42}
              className="text-[#bd1818] mr-4"
            />

            <h1 className="font-serif font-bold text-4xl md:text-5xl text-[#bd1818]">
              FAQs – Frequently Asked Questions
            </h1>
          </div>
        </div>

        {/* FAQ Section */}
        <div className="space-y-5">
          {faqData.map((faq, index) => (
            <div
              key={index}
              className="bg-[#FFE5E5] rounded-lg shadow-lg overflow-hidden"
            >
              <button
                type="button"
                onClick={() => handleToggle(index)}
                className="w-full flex items-center justify-between text-left p-6 cursor-pointer"
                aria-expanded={activeIndex === index}
              >
                <span className="font-serif font-bold text-xl text-[#bd1818] pr-4">
                  {faq.question}
                </span>

                <ChevronDown
                  size={28}
                  className={`shrink-0 text-[#bd1818] transition-transform duration-300 ${
                    activeIndex === index
                      ? "rotate-180"
                      : "rotate-0"
                  }`}
                />
              </button>

              {activeIndex === index && (
                <div className="px-6 pb-6">
                  <div className="border-t border-[#bd1818]/20 pt-5">
                    <p className="text-lg leading-relaxed text-gray-800">
                      {faq.question === "How do I place an order?" ? (
                        <>
                          You can easily place an order on our website{" "}
                          <a
                            href="https://harshhasthkala.com/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#bd1818] font-semibold hover:underline"
                          >
                            https://harshhasthkala.com/
                          </a>
                          . Browse our selection of gifts, choose the ones you
                          like, and add them to your cart. Then, proceed to
                          checkout and enter your shipping information.
                        </>
                      ) : faq.question === "How can I contact you?" ? (
                        <>
                          You can contact us by email at{" "}
                          <a
                            href="mailto:harshhasthkala@gmail.com"
                            className="text-[#bd1818] font-semibold hover:underline"
                          >
                            harshhasthkala@gmail.com
                          </a>{" "}
                          or by phone at{" "}
                          <a
                            href="tel:7470675398"
                            className="text-[#bd1818] font-semibold hover:underline"
                          >
                            7470675398
                          </a>
                          .
                        </>
                      ) : (
                        faq.answer
                      )}
                    </p>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Closing Section */}
        <div className="text-center mt-16">
          <p className="text-lg text-gray-700 mb-8">
            We hope this FAQ page has answered your questions. If you have any
            other queries, feel free to contact us.
          </p>

          <div className="flex items-center justify-center">
            <Heart
              size={40}
              className="text-[#bd1818] mr-4"
            />

            <h4 className="font-serif font-bold text-3xl text-[#bd1818] shadow-text">
              Spread the Love, One Gift at a Time
            </h4>
          </div>
        </div>

      </div>
    </div>
  );
};

export default FAQPage;