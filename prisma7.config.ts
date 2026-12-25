import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    // Migrations need Neon's direct connection, not the pooled DATABASE_URL.
    // Not env(), which throws when unset: `prisma generate` runs without a database.
    url: process.env.DATABASE_URL_UNPOOLED,
  },
});
