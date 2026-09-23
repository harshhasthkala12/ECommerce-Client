import "server-only";

import type { HistoricalPaymentMethod, OrderResponse } from "@/types";

export const CUSTOMER_EMAIL_SUBJECT =
  "Thank you for shopping with Harsh Hasthkala!";

export interface NormalizedCustomer {
  name: string;
  email: string | null;
  phone: string;
}

const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[character]!,
  );
}

function paymentMethodLabel(method: HistoricalPaymentMethod): string {
  switch (method) {
    case "cod":
      return "Cash on Delivery";
    case "partial_cod":
      return "Partial COD";
    case "upi":
      return "UPI";
    case "phonepe":
      return "UPI Payment";
  }
}

function lineItems(order: OrderResponse): string {
  return order.items
    .map((item) => {
      const name = escapeHtml(item.variantSnapshot.name);
      const sku = escapeHtml(item.variantSnapshot.sku);

      return `
        <tr>
          <td style="padding:16px 0;border-bottom:1px solid #eadede;vertical-align:top;">
            <div style="font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:22px;color:#271a1a;font-weight:bold;">${name}</div>
            <div style="font-family:Arial,sans-serif;font-size:12px;line-height:18px;color:#786868;margin-top:3px;">SKU: ${sku}</div>
            <div style="font-family:Arial,sans-serif;font-size:13px;line-height:20px;color:#514444;margin-top:7px;">Quantity: ${item.quantity} &nbsp;&middot;&nbsp; Unit price: ${money.format(item.variantSnapshot.price)}</div>
          </td>
          <td style="padding:16px 0 16px 12px;border-bottom:1px solid #eadede;vertical-align:top;text-align:right;white-space:nowrap;font-family:Arial,sans-serif;font-size:15px;line-height:22px;color:#271a1a;font-weight:bold;">${money.format(item.subtotal)}</td>
        </tr>`;
    })
    .join("");
}

function pricingRow(label: string, value: string, emphasis = false): string {
  const border = emphasis ? "border-top:2px solid #bd1818;" : "";
  const size = emphasis ? "18px" : "14px";
  const weight = emphasis ? "bold" : "normal";

  return `
    <tr>
      <td style="${border}padding:${emphasis ? "16px" : "7px"} 0;font-family:Arial,sans-serif;font-size:${size};line-height:22px;color:#514444;font-weight:${weight};">${label}</td>
      <td style="${border}padding:${emphasis ? "16px" : "7px"} 0;font-family:Arial,sans-serif;font-size:${size};line-height:22px;color:${emphasis ? "#bd1818" : "#271a1a"};font-weight:${weight};text-align:right;white-space:nowrap;">${value}</td>
    </tr>`;
}

export function createCustomerEmailHtml(
  order: OrderResponse,
  customer: NormalizedCustomer,
  siteUrl: string,
): string {
  const customerName = escapeHtml(customer.name);
  const phone = escapeHtml(customer.phone);
  const orderNumber = escapeHtml(order.orderNumber);
  const payment = escapeHtml(paymentMethodLabel(order.payment.method));
  const contactUrl = `${siteUrl}/contact`;
  const accountUrl = `${siteUrl}/auth`;
  const privacyUrl = `${siteUrl}/policies/privacy`;

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="x-apple-disable-message-reformatting">
    <title>${CUSTOMER_EMAIL_SUBJECT}</title>
    <style>
      @media only screen and (max-width:620px) {
        .email-shell { width:100% !important; }
        .email-pad { padding-left:20px !important; padding-right:20px !important; }
        .hero-title { font-size:30px !important; line-height:36px !important; }
        .detail-cell { display:block !important; width:100% !important; padding:0 0 12px !important; }
        .link-cell { display:block !important; width:100% !important; padding:5px 0 !important; text-align:left !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background:#f5efeb;color:#271a1a;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">Your Harsh Hasthkala order is confirmed.</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;background:#f5efeb;">
      <tr>
        <td align="center" style="padding:24px 12px;">
          <table role="presentation" class="email-shell" width="600" cellspacing="0" cellpadding="0" border="0" style="width:600px;max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden;box-shadow:0 8px 30px rgba(75,29,29,.08);">
            <tr>
              <td align="center" style="background:#bd1818;padding:24px 20px;font-family:Georgia,'Times New Roman',serif;font-size:25px;line-height:31px;color:#ffffff;font-weight:bold;letter-spacing:.3px;">Harsh Hasthkala</td>
            </tr>
            <tr>
              <td class="email-pad" align="center" style="padding:46px 42px 40px;background:#fff8f4;">
                <div style="font-family:Arial,sans-serif;font-size:12px;line-height:18px;color:#bd1818;font-weight:bold;letter-spacing:1.8px;text-transform:uppercase;">Order confirmed</div>
                <h1 class="hero-title" style="margin:12px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:38px;line-height:45px;color:#271a1a;font-weight:normal;">Thank You for Your Order ❤️</h1>
                <p style="margin:16px auto 0;max-width:440px;font-family:Arial,sans-serif;font-size:15px;line-height:24px;color:#675757;">We are delighted to create something special for you. Here are the details confirmed with your order.</p>
              </td>
            </tr>
            <tr>
              <td class="email-pad" style="padding:36px 42px 10px;">
                <h2 style="margin:0 0 20px;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:30px;color:#271a1a;">Order Summary</h2>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;">
                  <tr>
                    <td class="detail-cell" width="50%" style="width:50%;padding:0 12px 18px 0;vertical-align:top;">
                      <div style="font-family:Arial,sans-serif;font-size:11px;line-height:16px;color:#8b7777;text-transform:uppercase;letter-spacing:1px;">Order Number</div>
                      <div style="margin-top:4px;font-family:Arial,sans-serif;font-size:15px;line-height:22px;color:#271a1a;font-weight:bold;">${orderNumber}</div>
                    </td>
                    <td class="detail-cell" width="50%" style="width:50%;padding:0 0 18px 12px;vertical-align:top;">
                      <div style="font-family:Arial,sans-serif;font-size:11px;line-height:16px;color:#8b7777;text-transform:uppercase;letter-spacing:1px;">Customer Name</div>
                      <div style="margin-top:4px;font-family:Arial,sans-serif;font-size:15px;line-height:22px;color:#271a1a;font-weight:bold;">${customerName}</div>
                    </td>
                  </tr>
                  <tr>
                    <td class="detail-cell" width="50%" style="width:50%;padding:0 12px 18px 0;vertical-align:top;">
                      <div style="font-family:Arial,sans-serif;font-size:11px;line-height:16px;color:#8b7777;text-transform:uppercase;letter-spacing:1px;">Phone</div>
                      <div style="margin-top:4px;font-family:Arial,sans-serif;font-size:15px;line-height:22px;color:#271a1a;font-weight:bold;">${phone}</div>
                    </td>
                    <td class="detail-cell" width="50%" style="width:50%;padding:0 0 18px 12px;vertical-align:top;">
                      <div style="font-family:Arial,sans-serif;font-size:11px;line-height:16px;color:#8b7777;text-transform:uppercase;letter-spacing:1px;">Payment Method</div>
                      <div style="margin-top:4px;font-family:Arial,sans-serif;font-size:15px;line-height:22px;color:#271a1a;font-weight:bold;">${payment}</div>
                    </td>
                  </tr>
                </table>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-top:1px solid #eadede;">
                  ${lineItems(order)}
                </table>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;margin-top:18px;">
                  ${pricingRow("Subtotal", money.format(order.pricing.subtotal))}
                  ${pricingRow("Shipping", order.pricing.shippingFee === 0 ? "FREE" : money.format(order.pricing.shippingFee))}
                  ${pricingRow("Discount", order.pricing.discount === 0 ? money.format(0) : `−${money.format(order.pricing.discount)}`)}
                  ${pricingRow("Grand Total", money.format(order.pricing.grandTotal), true)}
                </table>
              </td>
            </tr>
            <tr>
              <td class="email-pad" style="padding:28px 42px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;background:#bd1818;border-radius:14px;">
                  <tr>
                    <td align="center" style="padding:28px 18px;color:#ffffff;">
                      <div style="font-family:Arial,sans-serif;font-size:11px;line-height:16px;text-transform:uppercase;letter-spacing:1.8px;font-weight:bold;">Trusted Customer Coupon</div>
                      <div style="margin-top:10px;font-family:Georgia,'Times New Roman',serif;font-size:31px;line-height:38px;font-weight:bold;letter-spacing:2px;">TRUSTUS991</div>
                      <p style="margin:10px auto 0;max-width:430px;font-family:Arial,sans-serif;font-size:14px;line-height:22px;color:#fff3f3;">Get up to 20% OFF on your next order exclusively for our trusted customers.</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td class="email-pad" style="padding:10px 42px 34px;">
                <h2 style="margin:0 0 15px;font-family:Georgia,'Times New Roman',serif;font-size:21px;line-height:28px;color:#271a1a;">Helpful Links</h2>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;">
                  <tr>
                    <td class="link-cell" width="33.33%" style="width:33.33%;font-family:Arial,sans-serif;font-size:14px;line-height:21px;"><a href="${contactUrl}" style="color:#bd1818;text-decoration:underline;font-weight:bold;">Contact</a></td>
                    <td class="link-cell" width="33.33%" align="center" style="width:33.33%;font-family:Arial,sans-serif;font-size:14px;line-height:21px;"><a href="${accountUrl}" style="color:#bd1818;text-decoration:underline;font-weight:bold;">Create Account</a></td>
                    <td class="link-cell" width="33.33%" align="right" style="width:33.33%;font-family:Arial,sans-serif;font-size:14px;line-height:21px;"><a href="${privacyUrl}" style="color:#bd1818;text-decoration:underline;font-weight:bold;">Privacy</a></td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:26px 24px;background:#2d2020;font-family:Arial,sans-serif;font-size:13px;line-height:21px;color:#f5eaea;">Every Harsh Hasthkala product is crafted with love.</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
