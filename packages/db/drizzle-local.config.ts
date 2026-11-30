import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

import { defineConfig } from "drizzle-kit";

const localD1Directory = path.resolve(
  import.meta.dirname,
  "../infra/.alchemy/local/d1/cloudflare-runtime-D1DatabaseObject"
);

function getLastActivity(databasePath: string): number {
  const walPath = `${databasePath}-wal`;
  const databaseActivity = statSync(databasePath).mtimeMs;

  if (!existsSync(walPath)) {
    return databaseActivity;
  }

  return Math.max(databaseActivity, statSync(walPath).mtimeMs);
}

function findLocalD1Database(): string {
  if (!existsSync(localD1Directory)) {
    throw new Error(
      "No se encontró la D1 local de Alchemy. Ejecuta `vp run dev` primero."
    );
  }

  let latestDatabase: { activity: number; path: string } | undefined;

  for (const fileName of readdirSync(localD1Directory)) {
    if (fileName === "metadata.sqlite" || !fileName.endsWith(".sqlite")) {
      continue;
    }

    const databasePath = path.resolve(localD1Directory, fileName);
    const activity = getLastActivity(databasePath);

    if (!latestDatabase || activity > latestDatabase.activity) {
      latestDatabase = { activity, path: databasePath };
    }
  }

  if (!latestDatabase) {
    throw new Error(
      "Alchemy todavía no ha creado una D1 local. Ejecuta `vp run dev` primero."
    );
  }

  return latestDatabase.path;
}

export default defineConfig({
  dbCredentials: {
    // A getter, so that importing this file without a local D1 does not throw. Knip imports every config it finds,
    // and CI has no local D1. Drizzle Kit reads the URL when it connects, and then the missing-D1 error surfaces.
    get url() {
      return findLocalD1Database();
    },
  },
  dialect: "sqlite",
  schema: "./src/schema/index.ts",
});
