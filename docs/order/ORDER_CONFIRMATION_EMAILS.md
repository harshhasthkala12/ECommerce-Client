# Order confirmation emails

The storefront sends order emails only after the existing NestJS `POST /orders`
request returns successfully. `CheckoutModal` starts one non-awaited request to
`POST /api/send-order-email`; it does not retry it and does not use its result to
decide checkout, cart, payment, token, or success-screen behavior.

The route uses the Node.js runtime and one cached Nodemailer transporter per warm
serverless instance. Customer and admin delivery run concurrently with
`Promise.allSettled`. A missing customer email skips only the customer message.
SMTP/configuration/delivery failures are logged on the server and the route still
returns `{ "success": true }` after the delivery attempts.

## Environment variables

Configure these in every deployed Next.js environment and restart/redeploy after
changing them:

```dotenv
NEXT_PUBLIC_SMTP_HOST=smtp.gmail.com
NEXT_PUBLIC_SMTP_PORT=465
NEXT_PUBLIC_SMTP_USER=orders@harshhasthkala.com
NEXT_PUBLIC_SMTP_PASS=<gmail-app-password>
NEXT_PUBLIC_ADMIN_ACCOUNT=<admin-notification-email>
NEXT_PUBLIC_SITE_URL=https://harshhasthkala.com
EMAIL_TRIGGER_SECRET=<long-random-value>
NEXT_PUBLIC_EMAIL_TRIGGER_SECRET=<same-long-random-value>
```

- `NEXT_PUBLIC_SMTP_PORT=465` uses implicit TLS. Port `587` is also supported with STARTTLS.
- For Gmail or Google Workspace, enable 2-Step Verification for the sending
  account and use an App Password for `NEXT_PUBLIC_SMTP_PASS`; do not use the account's
  normal password.
- `NEXT_PUBLIC_SMTP_USER`, `NEXT_PUBLIC_SMTP_PASS`, and `NEXT_PUBLIC_ADMIN_ACCOUNT` are read only by server code and
  must never use a `NEXT_PUBLIC_` prefix.
- `NEXT_PUBLIC_EMAIL_TRIGGER_SECRET` is the server-side comparison value.
  `NEXT_PUBLIC_EMAIL_TRIGGER_SECRET` is required because the request originates
  in the browser. Any `NEXT_PUBLIC_` value is present in the browser bundle, so
  this header prevents accidental/mismatched calls but is not strong caller
  authentication. Rate limiting or a server-to-server trigger would be required
  for a stronger abuse boundary.
- `NEXT_PUBLIC_SITE_URL` builds the Contact, Create Account, and Privacy links in
  the customer email. Production should use `https://harshhasthkala.com`.

## Endpoint contract

`POST /api/send-order-email` accepts:

```json
{
  "order": "the order object returned by POST /orders"
}
```

The request must include `x-email-secret`. Invalid secrets receive `401`, and
malformed or invalid order payloads receive `400`. The response contains no SMTP
configuration, credentials, or delivery-error details.
