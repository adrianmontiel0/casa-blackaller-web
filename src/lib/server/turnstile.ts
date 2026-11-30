// Cloudflare Turnstile server-side check (RD-6: extends T/src/lib/server/turnstile.ts; the secret is
// TURNSTILE_SECRET, OQ-6). Fails closed (OQ-25): an empty token, a non-2xx answer, success:false or a
// network error all return false. The empty-token case never reaches the network.
export const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export async function verifyTurnstile(
  fetchFn: typeof fetch,
  secret: string,
  token: string,
  remoteip: string | null,
): Promise<boolean> {
  if (!token) return false;
  const body = new FormData();
  body.set("secret", secret);
  body.set("response", token);
  if (remoteip) body.set("remoteip", remoteip);
  try {
    const res = await fetchFn(SITEVERIFY_URL, { method: "POST", body });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: unknown };
    return data.success === true;
  } catch {
    return false;
  }
}
