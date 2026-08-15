import React from "react";
import {
  Phone,
  Mail,
  MapPin,
  Siren,
  Heart,
} from "lucide-react";

export const metadata = {
  title: "Contact Us | Harsh Hasthkala",
  description:
    "Get in touch with Harsh Hasthkala through phone, email, or by visiting us.",
};

const ContactUs = () => {
  return (
    <div className="min-h-screen bg-white py-16 px-4">
      <div className="max-w-5xl mx-auto">

        {/* Header Section */}
        <div className="text-center mb-12">
          <h1 className="font-serif font-bold text-4xl md:text-5xl text-[#bd1818]">
            Contact Us
          </h1>
        </div>

        {/* Call Us */}
        <div className="bg-[#FFE5E5] p-8 rounded-lg shadow-lg backdrop-blur-sm mb-12">
          <div className="flex items-center justify-center mb-6">
            <Phone
              size={40}
              className="text-[#bd1818] mr-4"
            />
            <h2 className="font-serif font-bold text-3xl text-center text-[#bd1818]">
              Call Us
            </h2>
          </div>

          <div className="text-lg leading-relaxed text-gray-800 text-center space-y-3">
            <p>
              Phone:{" "}
              <a
                href="tel:7470675398"
                className="text-[#bd1818] font-semibold hover:underline"
              >
                7470675398
              </a>
            </p>

            <p>
              Available: Mon-Sat, 9 AM - 6 PM
            </p>
          </div>
        </div>

        {/* Mail Us */}
        <div className="bg-[#FFE5E5] p-8 rounded-lg shadow-lg backdrop-blur-sm mb-12">
          <div className="flex items-center justify-center mb-6">
            <Mail
              size={40}
              className="text-[#bd1818] mr-4"
            />
            <h2 className="font-serif font-bold text-3xl text-center text-[#bd1818]">
              Mail Us
            </h2>
          </div>

          <div className="text-lg leading-relaxed text-gray-800 text-center space-y-3">
            <p>
              Email:{" "}
              <a
                href="mailto:harshhasthkala@gmail.com"
                className="text-[#bd1818] font-semibold hover:underline"
              >
                harshhasthkala@gmail.com
              </a>
            </p>

            <p>
              Response Time: Within 24 hours
            </p>
          </div>
        </div>

        {/* Visit Us */}
        <div className="bg-[#FFE5E5] p-8 rounded-lg shadow-lg backdrop-blur-sm mb-12">
          <div className="flex items-center justify-center mb-6">
            <MapPin
              size={40}
              className="text-[#bd1818] mr-4"
            />
            <h2 className="font-serif font-bold text-3xl text-center text-[#bd1818]">
              Visit Us
            </h2>
          </div>

          <div className="text-lg leading-relaxed text-gray-800 text-center space-y-3">
            <p>
              Harsh Hasthkala owned by harshhasthkala pvt limited
            </p>

            <p>
              Address: 1137 Sanjeevni Nagar, Jabalpur, Madhya Pradesh, IN- 482003
            </p>

            <p>
              Office Hours: Mon-Sat, 11 AM - 6 PM
            </p>
          </div>
        </div>

        {/* Emergency Contact Number */}
        <div className="bg-[#FFE5E5] p-8 rounded-lg shadow-lg backdrop-blur-sm mb-12">
          <div className="flex items-center justify-center mb-6">
            <Siren
              size={40}
              className="text-[#bd1818] mr-4"
            />
            <h2 className="font-serif font-bold text-3xl text-center text-[#bd1818]">
              Emergency Contact Number
            </h2>
          </div>

          <div className="text-lg leading-relaxed text-gray-800 text-center space-y-3">
            <p>
              Emergency Number:{" "}
              <a
                href="tel:+7987600654"
                className="text-[#bd1818] font-semibold hover:underline"
              >
                +7987600654
              </a>
            </p>

            <p>
              Available 24/7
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

export default ContactUs;