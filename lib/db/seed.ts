/**
 * Seeds a single demo user via Better Auth, so credentials hash identically
 * to what the running app expects. Safe to run multiple times — duplicate
 * email errors are swallowed.
 */
import "dotenv/config";
import { webcrypto } from "node:crypto";

// Node 18 doesn't expose `crypto` as a global; Better Auth needs it.
// Must be set BEFORE `lib/auth/config` is imported — hence the dynamic import.
if (!globalThis.crypto) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).crypto = webcrypto;
}

const EMAIL = "demo@example.com";
const PASSWORD = "demo12345";
const NAME = "Demo User";

async function main() {
  const { auth } = await import("@/lib/auth/config");
  try {
    await auth.api.signUpEmail({
      body: { email: EMAIL, password: PASSWORD, name: NAME },
    });
    console.log(`✔ Seeded user: ${EMAIL} / ${PASSWORD}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.toLowerCase().includes("already")) {
      console.log(`• User ${EMAIL} already exists — skipping.`);
    } else {
      console.error("Seed failed:", message);
      process.exit(1);
    }
  }
}

main();
