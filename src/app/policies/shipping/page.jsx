import React from "react";

export const metadata = {
  title: "Shipping Policy | Harsh Hasthkala",
  description: "Explore unique handcrafted gifts that create lasting memories.",
};

const ShippingPolicy = () => {
  return (
    <>
      <div className="flex flex-col space-y-8 mx-auto max-w-screen-xl justify-center my-10 px-4">
        {/* Header Section */}
        <h1 className="font-serif font-extrabold text-3xl text-center text-[#BD1818] mb-4">
          Shipping Policies
        </h1>
        <p className="text-lg text-center text-gray-600">
          All of our goods are shipped by reputable logistics firms. Only a portion of the delivery and packaging fees are paid for by the customer; the remainder is paid for by us.
        </p>

        {/* Policy Details */}
        <div className="bg-[#FFE5E5] p-6 rounded-lg shadow-md">
          {/* Shipping Charges */}
          <h2 className="font-serif font-bold text-2xl text-[#BD1818] mb-3 text-center">
            Shipping Charges
          </h2>
          <p className="text-base text-gray-700 mb-6 text-center">
            The following shipping charges are applied to the invoice value:
          </p>

          {/* Delivery Timeline */}
          <div>
            <h3 className="font-serif font-bold text-xl text-[#BD1818]">Delivery Timeline:</h3>
            <ul className="list-disc list-inside text-gray-700 space-y-2 mt-2">
              <li>
                After an order is confirmed, it is sent and delivered to all metro areas in 4-5 working days.
              </li>
              <li>
                Within 5-7 working days of the order date, orders for the rest of India are delivered.
              </li>
            </ul>
          </div>

          {/* Tracking Information */}
          <div className="mt-6">
            <h3 className="font-serif font-bold text-xl text-[#BD1818]">Tracking Information:</h3>
            <p className="text-gray-700 mt-2">
              After your order is shipped, you will receive an SMS or mail with tracking information and partner details.
            </p>
          </div>

          {/* Delivery Partners */}
          <div className="mt-6">
            <h3 className="font-serif font-bold text-xl text-[#BD1818]">Our Delivery Partners:</h3>
            <ul className="list-disc list-inside text-gray-700 space-y-2 mt-2">
              <li>Delhivery</li>
              <li>Ekart Logistics</li>
              <li>Shadow Fox</li>
              <li>Blue Dart</li>
              <li>DTDC</li>
            </ul>
          </div>

          {/* Order Cancellation */}
          <div className="mt-8">
            <h3 className="font-serif font-bold text-xl text-[#BD1818]">Order Cancellation:</h3>
            <p className="text-gray-700 mt-2">
              We understand that circumstances may arise where you need to cancel your order. You can cancel your order free of charge if it has not yet been processed already.
            </p>
            <ul className="list-disc list-inside text-gray-700 space-y-2 mt-2">
              <li>
                <strong>How to Cancel:</strong> To cancel your order, please reply to your order confirmation email or contact us at <a href="tel:7470675398" className="text-[#BD1818]">7470675398</a> or <a href="mailto:harshhasthkala@gmail.com" className="text-[#BD1818]">harshhasthkala@gmail.com</a> as soon as possible.
              </li>
              <li>
                Please include your order number in your cancellation request. Once your order has shipped, we are unable to cancel it.
              </li>
            </ul>
          </div>
        </div>

        {/* Closing Section */}
        <div className="text-center mt-10">
          <h4 className="font-serif font-bold text-xl text-[#BD1818]">
            We’re committed to getting your orders to you safely and swiftly!
          </h4>
        </div>
      </div>
    </>
  );
};

export default ShippingPolicy;
