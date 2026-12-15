import type { NextConfig } from "next";

const config: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  // The e2e run uses its own build folder so it does not clash with a dev server already running here.
  distDir: process.env.JOBPILOT_DIST_DIR || ".next",
  // The portal is local-only; keep the dev indicator out of the minimal UI.
  devIndicators: false,
};

export default config;
