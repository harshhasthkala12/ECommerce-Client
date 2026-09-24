import React from "react";

export const metadata = {
  title: "Privacy Policy | Harsh Hasthkala",
  description: "Privacy Policy for Harsh Hasthkala and hhkgifts.com",
};

const PrivacyPolicy = () => {
  return (
    <div className="min-h-screen bg-white px-4 py-16">
      <div className="mx-auto max-w-5xl">
        {/* Header Section */}
        <div className="mb-12 text-center">
          <h1 className="font-serif text-4xl font-bold text-[#bd1818] md:text-5xl">
            Privacy Policy
          </h1>
          <p className="mt-4 text-lg text-gray-700">
            <strong>Last updated:</strong> August 3, 2026
          </p>
        </div>

        {/* Introduction Section */}
        <div className="mb-12 rounded-lg bg-[#FFE5E5] p-8 shadow-lg backdrop-blur-sm">
          <p className="text-lg leading-relaxed text-gray-800">
            This Privacy Policy describes how Harsh Hasthkala (the
            &quot;Site&quot;, &quot;we&quot;, &quot;us&quot;, or
            &quot;our&quot;) collects, uses, and discloses your personal
            information when you visit, use our services, or make a purchase
            from hhkgifts.com (the &quot;Site&quot;) or otherwise communicate
            with us regarding the Site (collectively, the &quot;Services&quot;).
            For purposes of this Privacy Policy, &quot;you&quot; and
            &quot;your&quot; means you as the user of the Services, whether you
            are a customer, website visitor, or another individual whose
            information we have collected pursuant to this Privacy Policy.
          </p>
        </div>

        {/* Changes to This Privacy Policy */}
        <div className="mb-12 rounded-lg bg-[#FFE5E5] p-8 shadow-lg backdrop-blur-sm">
          <h2 className="text-center font-serif text-3xl font-bold text-[#bd1818]">
            Changes to This Privacy Policy
          </h2>

          <p className="text-lg leading-relaxed text-gray-800">
            We may update this Privacy Policy from time to time, including to
            reflect changes to our practices or for other operational, legal, or
            regulatory reasons. We will post the revised Privacy Policy on the
            Site, update the &quot;Last updated&quot; date, and take any other
            steps required by applicable law.
          </p>
        </div>

        {/* How We Collect and Use Your Personal Information */}
        <div className="mb-12 rounded-lg bg-[#FFE5E5] p-8 shadow-lg backdrop-blur-sm">
          <h2 className="text-center font-serif text-3xl font-bold text-[#bd1818]">
            How We Collect and Use Your Personal Information
          </h2>

          <p className="text-lg leading-relaxed text-gray-800">
            To provide the Services, we collect personal information about you
            from a variety of sources. The information we collect and use varies
            depending on how you interact with us.
          </p>
        </div>

        {/* What Personal Information We Collect */}
        <div className="mb-12 rounded-lg bg-[#FFE5E5] p-8 shadow-lg backdrop-blur-sm">
          <h2 className="mb-8 text-center font-serif text-3xl font-bold text-[#bd1818]">
            What Personal Information We Collect
          </h2>

          <div className="space-y-6 text-lg leading-relaxed text-gray-800">
            <p>
              <strong>Directly Provided Information:</strong> Contact details
              (name, address, phone number, email), order details (billing and
              shipping info), account credentials, and customer support
              messages.
            </p>

            <p>
              <strong>Usage Data:</strong> Interaction data such as IP address,
              device details, browser type, and other usage-related information
              via Cookies.
            </p>

            <p>
              <strong>Third-Party Data:</strong> Information from payment
              processors, shipping services, and other service providers.
            </p>
          </div>
        </div>

        {/* How We Use Your Personal Information */}
        <div className="mb-12 rounded-lg bg-[#FFE5E5] p-8 shadow-lg backdrop-blur-sm">
          <h2 className="mb-8 text-center font-serif text-3xl font-bold text-[#bd1818]">
            How We Use Your Personal Information
          </h2>

          <div className="space-y-6 text-lg leading-relaxed text-gray-800">
            <p>
              <strong>Service Fulfillment:</strong> Processing orders, account
              management, and customer communication.
            </p>

            <p>
              <strong>Marketing:</strong> Sending promotional emails or
              personalized advertising.
            </p>

            <p>
              <strong>Security:</strong> Detecting and addressing fraudulent
              activities.
            </p>
          </div>
        </div>

        {/* Cookies */}
        <div className="mb-12 rounded-lg bg-[#FFE5E5] p-8 shadow-lg backdrop-blur-sm">
          <h2 className="mb-6 text-center font-serif text-3xl font-bold text-[#bd1818]">
            Cookies
          </h2>

          <p className="text-lg leading-relaxed text-gray-800">
            We use Cookies to improve user experience and provide tailored
            advertising. You can adjust your browser settings to manage Cookies,
            but doing so may affect the functionality of our Site.
          </p>
        </div>

        {/* How We Disclose Personal Information */}
        <div className="mb-12 rounded-lg bg-[#FFE5E5] p-8 shadow-lg backdrop-blur-sm">
          <h2 className="mb-8 text-center font-serif text-3xl font-bold text-[#bd1818]">
            How We Disclose Personal Information
          </h2>

          <div className="space-y-6 text-lg leading-relaxed text-gray-800">
            <p>
              With vendors providing services like payment processing or
              shipping.
            </p>

            <p>With business partners for advertising purposes.</p>

            <p>
              To comply with legal obligations or protect user and company
              interests.
            </p>
          </div>
        </div>

        {/* Contacts */}
        <div className="mb-12 rounded-lg bg-[#FFE5E5] p-8 shadow-lg backdrop-blur-sm">
          <h2 className="mb-6 text-center font-serif text-3xl font-bold text-[#bd1818]">
            Contacts
          </h2>

          <p className="text-lg leading-relaxed text-gray-800">
            Should you have any questions about our privacy practices or this
            Privacy Policy, or if you would like to exercise any of the rights
            available to you, please call or email us at{" "}
            <a
              href="mailto:harshhasthkala@gmail.com"
              className="font-semibold text-[#bd1818] hover:underline"
            >
              harshhasthkala@gmail.com
            </a>{" "}
            or contact us at Sanjeevani Nagar, garha, Jabalpur, MP, 482003, IN.
          </p>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
