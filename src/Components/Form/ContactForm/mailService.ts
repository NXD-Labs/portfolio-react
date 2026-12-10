const contactEndpoint = "https://mail-api.nxdlabs.dev/api/v1/contact";

const errorByStatus = {
  400: "validation",
  401: "unauthorized",
  403: "unauthorized",
  409: "duplicate",
  413: "validation",
  422: "validation",
  429: "rateLimited",
} as const;

type ContactMessage = {
  name: string;
  email: string;
  subject: string;
  message: string;
  locale: "es" | "en";
  turnstileToken: string;
};

export type ContactResult =
  | { status: "success"; reference: string }
  | { status: (typeof errorByStatus)[keyof typeof errorByStatus] | "networkError" | "unavailable" | "failure" };

export async function sendContactMessage(
  { name, email, subject, message, locale, turnstileToken }: ContactMessage,
): Promise<ContactResult> {
  let response;
  try {
    response = await fetch(contactEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ application: "PORTFOLIO", name, email, subject, message, locale, turnstileToken }),
    });
  } catch {
    return { status: "networkError" };
  }

  if (response.status === 202) {
    const body: { status?: unknown; reference?: unknown } | null = await response.json().catch(() => null);
    if (body?.status === "ACCEPTED" && typeof body.reference === "string" && /^NXD-\S+$/.test(body.reference)) {
      return { status: "success", reference: body.reference };
    }
  }

  const error = errorByStatus[response.status as keyof typeof errorByStatus];
  return { status: error ?? (response.status >= 500 ? "unavailable" : "failure") };
}
