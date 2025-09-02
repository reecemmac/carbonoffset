import { Pool as NeonPool, neonConfig } from '@neondatabase/serverless';
import { drizzle as drizzleNeon } from 'drizzle-orm/neon-serverless';
import pg from 'pg';
import { drizzle as drizzleNode } from 'drizzle-orm/node-postgres';
import ws from "ws";
import * as schema from "@shared/schema";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

const dbUrl = process.env.DATABASE_URL;
const host = (() => {
  try {
    return new URL(dbUrl!).hostname;
  } catch {
    return '';
  }
})();

let pool: any;
let db: any;

if (host === 'localhost' || host === '127.0.0.1') {
  // Local development: use node-postgres TCP driver
  const { Pool } = pg as any;
  pool = new Pool({ connectionString: dbUrl });
  db = drizzleNode(pool, { schema });
} else {
  // Remote (e.g., Neon): use serverless WebSocket driver
  neonConfig.webSocketConstructor = ws;
  pool = new NeonPool({ connectionString: dbUrl });
  db = drizzleNeon({ client: pool, schema });
}

export { pool, db };