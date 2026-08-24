import React from "react";

export const metadata = {
  title: "Payment Policy | Harsh Hasthkala",
  description: "Explore unique handcrafted gifts that create lasting memories.",
};

const page = () => {
  return (
    <div className="flex flex-col space-y-8 mx-auto max-w-screen-xl justify-center my-10 px-4">
      {/* Header Section */}
      <h1 className="font-serif font-extrabold text-3xl text-center text-[#BD1818] mb-4">
        Welcome to HarshHasthkala!
      </h1>
      <p className="text-lg text-center text-gray-600">
        Your one-stop shop for all handcrafted arts and crafts.
      </p>

      {/* Payment Section */}
      <div className="bg-[#FFE5E5] p-6 rounded-lg shadow-md">
        <h2 className="font-serif font-bold text-2xl text-[#BD1818] mb-3 text-center">
          We Accept All Forms of Payment
        </h2>
        <p className="text-base text-gray-700 mb-6 text-center">
          We strive to offer you a convenient and secure shopping experience. Choose your preferred payment method at checkout:
        </p>

        {/* Payment Methods List */}
        <ul className="list-disc list-inside text-gray-700 space-y-2">
          <li>
            <span className="font-semibold">Credit Card:</span> We accept all major credit cards for a quick and secure payment.
          </li>
          <li>
            <span className="font-semibold">Debit Card:</span> Use your debit card for a seamless purchasing experience.
          </li>
          <li>
            <span className="font-semibold">Net Banking:</span> Pay directly from your bank account using our secure net banking gateway.
          </li>
          <li>
            <span className="font-semibold">Wallet:</span> Make payments using popular wallets like PhonePe, Paytm for added ease.
          </li>
          <li>
            <span className="font-semibold">Cash on Delivery (COD):</span> Pay in cash upon receiving your order (subject to location and minimum order value).
          </li>
        </ul>

        {/* Notes Section */}
        <div className="mt-8">
          <h3 className="font-serif font-bold text-xl text-[#BD1818]">Please note:</h3>
          <p className="text-gray-700 mt-2">
            We take all necessary precautions to ensure your payment information remains secure.
          </p>
          <p className="text-gray-700 mt-2">
            Any additional terms or conditions related to a specific payment method will be presented at checkout.
          </p>
          <p className="text-gray-700 mt-2">
            For any questions regarding our payment policy, please don&apos;t hesitate to contact us.
          </p>
        </div>
      </div>

      {/* Closing Section */}
      <div className="text-center mt-10">
        <h4 className="font-serif font-bold text-xl text-[#BD1818]">Happy Shopping!</h4>
        <h4 className="font-serif font-bold text-xl text-[#BD1818]">HarshHasthkala</h4>
      </div>
    </div>
  );
};

export default page;
