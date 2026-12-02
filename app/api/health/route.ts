/**
 * Liveness check for the deployment platform: a static answer that says the
 * app is serving. It reads nothing, stores nothing and exposes no
 * configuration, so it is safe to leave unauthenticated.
 */
export const dynamic = "force-static";

export function GET() {
  return Response.json({ ok: true, service: "arena-clone" });
}
