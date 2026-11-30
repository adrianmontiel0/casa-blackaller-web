import { defineConfig } from "drizzle-kit";

// drizzle-kit only generates SQL here (`npm run db:generate`); wrangler applies it to D1
// (`npm run db:migrate:local`, or `wrangler d1 migrations apply DB --remote` per environment).
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schema.ts",
  out: "./migrations",
});
