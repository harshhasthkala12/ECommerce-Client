import React from "react";

export const metadata = {
  title: "Payment Policy | Harsh Hasthkala",
  description: "Explore unique handcrafted gifts that create lasting memories.",
};

const page = () => {
  return (
    <div className="mx-auto my-10 flex max-w-screen-xl flex-col justify-center space-y-8 px-4">
      {/* Header Section */}
      <h1 className="mb-4 text-center font-serif text-3xl font-extrabold text-[#BD1818]">
        Welcome to HarshHasthkala!
      </h1>
      <p className="text-center text-lg text-gray-600">
        Your one-stop shop for all handcrafted arts and crafts.
      </p>

      {/* Payment Section */}
      <div className="rounded-lg bg-[#FFE5E5] p-6 shadow-md">
        <h2 className="mb-3 text-center font-serif text-2xl font-bold text-[#BD1818]">
          Payment Options
        </h2>
        <p className="mb-6 text-center text-base text-gray-700">
          We strive to offer you a convenient and secure shopping experience.
          Choose your preferred payment method at checkout:
        </p>

        {/* Payment Methods List */}
        <ul className="list-inside list-disc space-y-2 text-gray-700">
          <li>
            <span className="font-semibold">Cash on Delivery (COD):</span> Pay
            in cash upon receiving your order (subject to location and minimum
            order value).
          </li>
          <li>
            <span className="font-semibold">Partial COD:</span> Pay 30% now
            using UPI. The remaining 70% will be collected on delivery.
          </li>
          <li>
            <span className="font-semibold">UPI:</span> Pay the full online
            amount securely using your preferred UPI app.
          </li>
        </ul>

        {/* Notes Section */}
        <div className="mt-8">
          <h3 className="font-serif text-xl font-bold text-[#BD1818]">
            Please note:
          </h3>
          <p className="mt-2 text-gray-700">
            We take all necessary precautions to ensure your payment information
            remains secure.
          </p>
          <p className="mt-2 text-gray-700">
            Any additional terms or conditions related to a specific payment
            method will be presented at checkout.
          </p>
          <p className="mt-2 text-gray-700">
            For any questions regarding our payment policy, please don&apos;t
            hesitate to contact us.
          </p>
        </div>
      </div>

      {/* Closing Section */}
      <div className="mt-10 text-center">
        <h4 className="font-serif text-xl font-bold text-[#BD1818]">
          Happy Shopping!
        </h4>
        <h4 className="font-serif text-xl font-bold text-[#BD1818]">
          HarshHasthkala
        </h4>
      </div>
    </div>
  );
};

export default page;
