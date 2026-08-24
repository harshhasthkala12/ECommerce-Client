import React from "react";
import {
  ShieldCheck,
  UserRound,
  FileEdit,
  Lock,
  Database,
  Mail,
  Heart,
} from "lucide-react";

export const metadata = {
  title: "Terms & Conditions | Harsh Hasthkala",
  description:
    "Terms & Conditions and privacy information for Harsh Hasthkala.",
};

const TermsAndConditions = () => {
  return (
    <div className="min-h-screen bg-white py-16 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header Section */}
        <div className="text-center mb-12">
          <h1 className="font-serif font-bold text-4xl md:text-5xl text-[#bd1818]">
            HarshHasthkala Terms & Conditions
          </h1>
        </div>

        {/* Privacy Policy */}
        <div className="bg-[#FFE5E5] p-8 rounded-lg shadow-lg backdrop-blur-sm mb-12">
          <div className="flex items-center justify-center mb-6">
            <ShieldCheck
              size={40}
              className="text-[#bd1818] mr-4"
            />
            <h2 className="font-serif font-bold text-3xl text-center text-[#bd1818]">
              Privacy Policy
            </h2>
          </div>

          <p className="text-lg leading-relaxed text-gray-800">
            This Privacy Policy describes how HarshHasthkala manages personal
            information and respects your privacy. This policy may be amended
            from time to time.
          </p>
        </div>

        {/* Collection of Personal Information */}
        <div className="bg-[#FFE5E5] p-8 rounded-lg shadow-lg backdrop-blur-sm mb-12">
          <div className="flex items-center justify-center mb-6">
            <UserRound
              size={40}
              className="text-[#bd1818] mr-4"
            />
            <h2 className="font-serif font-bold text-3xl text-center text-[#bd1818]">
              Collection of Personal Information
            </h2>
          </div>

          <p className="text-lg leading-relaxed text-gray-800">
            You can engage in many activities without providing any Personal
            Information. However, when you register to use HarshHasthkala, we
            may collect your contact information, such as name, phone numbers,
            address, email, and details about your interactions with us.
          </p>
        </div>

        {/* Updating your Personal Information */}
        <div className="bg-[#FFE5E5] p-8 rounded-lg shadow-lg backdrop-blur-sm mb-12">
          <div className="flex items-center justify-center mb-6">
            <FileEdit
              size={40}
              className="text-[#bd1818] mr-4"
            />
            <h2 className="font-serif font-bold text-3xl text-center text-[#bd1818]">
              Updating your Personal Information
            </h2>
          </div>

          <p className="text-lg leading-relaxed text-gray-800">
            You have the right to access and correct your Personal Information
            at any time by accessing &quot;My Profile&quot;. Certain information may only
            be changed by contacting support.
          </p>
        </div>

        {/* How your Personal Information is used */}
        <div className="bg-[#FFE5E5] p-8 rounded-lg shadow-lg backdrop-blur-sm mb-12">
          <div className="flex items-center justify-center mb-6">
            <Lock
              size={40}
              className="text-[#bd1818] mr-4"
            />
            <h2 className="font-serif font-bold text-3xl text-center text-[#bd1818]">
              How your Personal Information is used
            </h2>
          </div>

          <p className="text-lg leading-relaxed text-gray-800">
            HarshHasthkala uses your information to process transactions,
            service orders, respond to customer service requests, and keep you
            informed about special offers. Your information is protected and
            not sold or rented to third parties.
          </p>
        </div>

        {/* Information Sharing with Service Providers */}
        <div className="bg-[#FFE5E5] p-8 rounded-lg shadow-lg backdrop-blur-sm mb-12">
          <div className="flex items-center justify-center mb-6">
            <Database
              size={40}
              className="text-[#bd1818] mr-4"
            />
            <h2 className="font-serif font-bold text-3xl text-center text-[#bd1818]">
              Information Sharing with Service Providers
            </h2>
          </div>

          <p className="text-lg leading-relaxed text-gray-800">
            HarshHasthkala shares Personal Information with companies
            performing services on our behalf, such as payment processing,
            under strict confidentiality agreements.
          </p>
        </div>

        {/* Data Retention */}
        <div className="bg-[#FFE5E5] p-8 rounded-lg shadow-lg backdrop-blur-sm mb-12">
          <h2 className="font-serif font-bold text-3xl text-center text-[#bd1818] mb-6">
            Data Retention
          </h2>

          <p className="text-lg leading-relaxed text-gray-800">
            Your information will be retained as long as your account is active
            or as needed for legal obligations. You may request deletion by
            contacting us at{" "}
            <a
              href="mailto:harshhasthkala@gmail.com"
              className="text-[#bd1818] font-semibold hover:underline"
            >
              harshhasthkala@gmail.com
            </a>
            .
          </p>
        </div>

        {/* Unsubscribe/Opt-Out */}
        <div className="bg-[#FFE5E5] p-8 rounded-lg shadow-lg backdrop-blur-sm mb-12">
          <h2 className="font-serif font-bold text-3xl text-center text-[#bd1818] mb-6">
            Unsubscribe/Opt-Out
          </h2>

          <p className="text-lg leading-relaxed text-gray-800">
            You may opt out of receiving newsletters and promotional emails by
            updating your preferences in &quot;My Profile&quot;. However, service-related
            emails cannot be opted out.
          </p>
        </div>

        {/* Protection of your Personal Information */}
        <div className="bg-[#FFE5E5] p-8 rounded-lg shadow-lg backdrop-blur-sm mb-12">
          <div className="flex items-center justify-center mb-6">
            <ShieldCheck
              size={40}
              className="text-[#bd1818] mr-4"
            />
            <h2 className="font-serif font-bold text-3xl text-center text-[#bd1818]">
              Protection of your Personal Information
            </h2>
          </div>

          <p className="text-lg leading-relaxed text-gray-800">
            Your Personal Information is stored on secure servers with limited
            access and is encrypted during transmission. While we take steps to
            protect your data, no method is 100% secure.
          </p>
        </div>

        {/* Have Questions? Contact Us! */}
        <div className="bg-[#FFE5E5] p-8 rounded-lg shadow-lg backdrop-blur-sm mb-12">
          <div className="flex items-center justify-center mb-6">
            <Mail
              size={40}
              className="text-[#bd1818] mr-4"
            />
            <h2 className="font-serif font-bold text-3xl text-center text-[#bd1818]">
              Have Questions? Contact Us!
            </h2>
          </div>

          <div className="text-lg leading-relaxed text-gray-800 text-center">
            <p>
              Email:{" "}
              <a
                href="mailto:harshhasthkala@gmail.com"
                className="text-[#bd1818] font-semibold hover:underline"
              >
                harshhasthkala@gmail.com
              </a>{" "}
              | Phone: 74706 75398
            </p>
          </div>
        </div>

        {/* Closing Section */}
        <div className="text-center mt-16">
          <div className="flex items-center justify-center mb-6">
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

export default TermsAndConditions;
