import { drizzle } from "drizzle-orm/node-postgres";
import { Pool, type PoolClient } from "pg";
import * as schema from "./schema";

/* Network errors worth a second try: a DNS hiccup, or Neon waking its compute after a pause.
   Query errors (bad SQL, constraint) are never retried. */
const TRANSIENT = new Set(["ENOTFOUND", "EAI_AGAIN", "ECONNRESET", "ECONNREFUSED", "ETIMEDOUT", "57P01"]);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

class RetryPool extends Pool {
  connect(): Promise<PoolClient>;
  connect(cb: (err: Error | undefined, client: PoolClient | undefined, done: (release?: unknown) => void) => void): void;
  connect(cb?: (err: Error | undefined, client: PoolClient | undefined, done: (release?: unknown) => void) => void) {
    const run = async (): Promise<PoolClient> => {
      for (let i = 0; ; i++) {
        try {
          return await super.connect();
        } catch (e) {
          const code = (e as { code?: string }).code ?? "";
          if (i >= 3 || !TRANSIENT.has(code)) throw e;
          await wait(250 * 2 ** i);
        }
      }
    };
    if (!cb) return run();
    run().then(
      (c) => cb(undefined, c, (r) => c.release(r as Error | boolean | undefined)),
      (e) => cb(e as Error, undefined, () => {}),
    );
  }
}

// One pool per server process (and one across dev hot reloads).
const g = globalThis as unknown as { pgPool?: Pool };

function makePool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL manque : copiez .env.example vers .env.local.");
  return new RetryPool({ connectionString: url, max: 5, connectionTimeoutMillis: 10_000, idleTimeoutMillis: 30_000 });
}

export const pool = g.pgPool ?? makePool();
if (process.env.NODE_ENV !== "production") g.pgPool = pool;

export const db = drizzle(pool, { schema });
export { schema };
