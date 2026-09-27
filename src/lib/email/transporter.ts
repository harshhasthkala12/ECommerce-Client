import "server-only";

import nodemailer, { type Transporter } from "nodemailer";

export class EmailConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EmailConfigurationError";
  }
}

let transporter: Transporter | undefined;
let transporterKey = "";

function readEnvironment(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value || undefined;
}

function requireEnvironment(name: string): string {
  const value = readEnvironment(name);
  if (!value) {
    throw new EmailConfigurationError(`${name} is not configured.`);
  }
  return value;
}

export function getEmailTriggerSecret(): string | undefined {
  return readEnvironment("NEXT_PUBLIC_EMAIL_TRIGGER_SECRET");
}

export function getAdminAccount(): string {
  return requireEnvironment("NEXT_PUBLIC_ADMIN_ACCOUNT");
}

export function getEmailSiteUrl(): string {
  const configuredUrl = requireEnvironment("NEXT_PUBLIC_SITE_URL");

  try {
    const url = new URL(configuredUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error("Unsupported protocol");
    }
    return url.origin;
  } catch {
    throw new EmailConfigurationError(
      "NEXT_PUBLIC_SITE_URL must be a valid HTTP(S) URL.",
    );
  }
}

export function getEmailSender(): { name: string; address: string } {
  return {
    name: "Harsh Hasthkala",
    address: requireEnvironment("NEXT_PUBLIC_SMTP_USER"),
  };
}

/** Reused by both messages for the lifetime of a warm serverless instance. */
export function getEmailTransporter(): Transporter {
  const host = requireEnvironment("NEXT_PUBLIC_SMTP_HOST");
  const portValue = requireEnvironment("NEXT_PUBLIC_SMTP_PORT");
  const user = requireEnvironment("NEXT_PUBLIC_SMTP_USER");
  const pass = requireEnvironment("NEXT_PUBLIC_SMTP_PASS");
  const port = Number(portValue);

  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new EmailConfigurationError(
      "SMTP_PORT must be an integer between 1 and 65535.",
    );
  }

  const key = `${host}\u0000${port}\u0000${user}\u0000${pass}`;
  if (!transporter || transporterKey !== key) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
    transporterKey = key;
  }

  return transporter;
}
