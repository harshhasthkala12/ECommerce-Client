function getPositiveNumber(value: string | undefined, fallback: number) {
  const parsedValue = Number(value);

  return Number.isFinite(parsedValue) && parsedValue > 0
    ? parsedValue
    : fallback;
}

function getRequiredPublicUrl(name: "NEXT_PUBLIC_API_URL"): string {
  const value = process.env.NEXT_PUBLIC_API_URL?.trim();

  if (!value) {
    throw new Error(`${name} must be configured with the NestJS backend URL.`);
  }

  return value.replace(/\/$/, "");
}

export const env = {
  apiUrl: getRequiredPublicUrl("NEXT_PUBLIC_API_URL"),
  apiTimeoutMs: getPositiveNumber(
    process.env.NEXT_PUBLIC_API_TIMEOUT_MS,
    15_000,
  ),
};
