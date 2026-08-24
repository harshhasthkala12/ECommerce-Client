import React from "react";

// Metadata for SEO
export const metadata = {
  title: "Refund Policy | Harsh Hasthkala",
  description:
    "Explore our refund policy for a smooth and hassle-free shopping experience.",
};

const Page = () => {
  return (
    <div className="flex flex-col space-y-8 mx-auto max-w-screen-xl justify-center my-10 px-4">
      {/* Header Section */}
      <header>
        <h1 className="font-serif font-extrabold text-3xl text-center text-[#BD1818] mb-4">
          Order Confirmation & Cancellation Policy
        </h1>
      </header>

      {/* Order Confirmation Section */}
      <section className="bg-[#FFE5E5] p-6 rounded-lg shadow-md">
        <h2 className="font-serif font-bold text-2xl text-[#BD1818] mb-3 text-center">
          Order Confirmation
        </h2>
        <p className="text-base text-gray-700 mb-4">
          Thank you for your order with HarshHasthkala! We appreciate your
          business and are excited to get your gifts on their way to you.
        </p>
        <ul className="list-disc list-inside text-gray-700 space-y-2">
          <li>
            <strong>Confirmation Email:</strong> You will receive a confirmation
            email shortly with your order details, including a unique order
            number, a list of the items you purchased, and the estimated
            delivery date.
          </li>
          <li>
            <strong>Order Tracking:</strong> You can track your order status
            anytime by logging into your account on our website or clicking the
            tracking link provided in your confirmation email.
          </li>
        </ul>
        <div className="mt-6">
          <h3 className="font-serif font-bold text-xl text-[#BD1818]">
            Need to Make Changes to Your Order?
          </h3>
          <p className="text-gray-700 mt-2">
            If you need to make changes to your order, please contact us
            immediately at 7470675398. We will do our best to accommodate your
            request, but changes may not be possible once your order has begun
            processing.
          </p>
        </div>
      </section>

      {/* Order Cancellation Section */}
      <section className="bg-gray-100 p-6 rounded-lg shadow-md">
        <h2 className="font-serif font-bold text-2xl text-[#BD1818] mb-3 text-center">
          Order Cancellation
        </h2>
        <p className="text-base text-gray-700 mb-4">
          We understand that circumstances may arise where you need to cancel
          your order. You can cancel your order free of charge if it has not yet
          been processed already.
        </p>
        <ul className="list-disc list-inside text-gray-700 space-y-2">
          <li>
            <strong>How to Cancel:</strong> To cancel your order, please reply
            to your order confirmation email or contact us at 7470675398 or
            harshhasthkala@gmail.com as soon as possible. Please include your
            order number in your cancellation request. Once your order has
            shipped, we are unable to cancel it.
          </li>
        </ul>
      </section>

      <header>
        <h1 className="font-serif font-extrabold text-3xl text-center text-[#BD1818] mb-4">
          Refund Policy
        </h1>
      </header>

      {/* Refund Policy Section */}
      <section className="bg-[#FFE5E5] p-6 rounded-lg shadow-md">
        <p className="text-base text-gray-700 mb-4">
          We have a <strong>7-day return policy</strong>, which means you have 7
          days after receiving your item to request a return.
        </p>
        <p className="text-base text-gray-700 mb-4">
          To be eligible for a return, your item must be in the same condition
          that you received it, unworn or unused, with tags, and in its original
          packaging. You’ll also need the receipt or proof of purchase.
        </p>
        <h3 className="font-serif font-bold text-xl text-[#BD1818] mt-6 mb-2">
          How to Start a Return:
        </h3>
        <p className="text-gray-700">
          To initiate a return, contact us at{" "}
          <a
            href="mailto:harshhasthkala@gmail.com"
            className="text-[#BD1818] underline"
          >
            harshhasthkala@gmail.com
          </a>
          . Returns should be sent to:
        </p>
        <address className="text-gray-700 mt-2">
          1137, Sanjeevani Nagar, <br />
          Jabalpur M.P. - 482003
        </address>
        <p className="text-base text-gray-700 mt-4">
          If your return is accepted, we’ll send you a return shipping label and
          instructions on how and where to send your package. Items sent back
          without prior authorization will not be accepted.
        </p>
        <p className="text-base text-gray-700 mt-4">
          You can always contact us for any return-related questions at{" "}
          <a
            href="mailto:harshhasthkala@gmail.com"
            className="text-[#BD1818] underline"
          >
            harshhasthkala@gmail.com
          </a>
          .
        </p>
      </section>

      {/* Damages and Issues Section */}
      <section className="bg-gray-100 p-6 rounded-lg shadow-md">
        <h2 className="font-serif font-bold text-2xl text-[#BD1818] mb-3">
          Damages and Issues
        </h2>
        <p className="text-base text-gray-700 mb-4">
          Please inspect your order upon reception and contact us immediately if
          the item is defective, damaged, or if you receive the wrong item, so
          that we can evaluate the issue and make it right.
        </p>
      </section>

      {/* Exchanges Section */}
      <section className="bg-[#FFE5E5] p-6 rounded-lg shadow-md">
        <h2 className="font-serif font-bold text-2xl text-[#BD1818] mb-3">
          Exchanges
        </h2>
        <p className="text-base text-gray-700 mb-4">
          The fastest way to ensure you get what you want is to return the item
          you have, and once the return is accepted, make a separate purchase
          for the new item.
        </p>
      </section>

      {/* EU Cooling-Off Period Section */}
      <section className="bg-gray-100 p-6 rounded-lg shadow-md">
        <h2 className="font-serif font-bold text-2xl text-[#BD1818] mb-3">
          European Union 14-Day Cooling-Off Period
        </h2>
        <p className="text-base text-gray-700 mb-4">
          If your order is being shipped into the European Union, you have the
          right to cancel or return your order within 14 days, for any reason
          and without a justification. As above, your item must be in the same
          condition that you received it, unworn or unused, with tags, and in
          its original packaging. Proof of purchase is mandatory.
        </p>
      </section>

      {/* Refunds Section */}
      <section className="bg-[#FFE5E5] p-6 rounded-lg shadow-md">
        <h2 className="font-serif font-bold text-2xl text-[#BD1818] mb-3">
          Refunds
        </h2>
        <p className="text-base text-gray-700 mb-4">
          We will notify you once we’ve received and inspected your return, and
          let you know if the refund was approved. If approved, you’ll be
          refunded on your original payment method within 10 business days.
        </p>
        <p className="text-base text-gray-700">
          If more than 15 business days have passed since we’ve approved your
          return, please contact us at{" "}
          <a
            href="mailto:harshhasthkala@gmail.com"
            className="text-[#BD1818] underline"
          >
            harshhasthkala@gmail.com
          </a>
          .
        </p>
      </section>
    </div>
  );
};

export default Page;
