import type { NextConfig } from "next";

const enDesarrollo = process.env.NODE_ENV === "development";
const basePath = process.env.BASE_PATH || "";

const nextConfig: NextConfig = {
  trailingSlash: true,
  agentRules: false,
  basePath,
  env: { NEXT_PUBLIC_BASE: basePath, NEXT_PUBLIC_DEMO: process.env.DEMO || "" },
  // Publicada, la página es estática y la sirve la misma API. En desarrollo van en dos puertos.
  ...(enDesarrollo
    ? {
        skipTrailingSlashRedirect: true,
        rewrites: async () => [{ source: "/api/:ruta*", destination: "http://127.0.0.1:8015/api/:ruta*" }],
      }
    : { output: "export" }),
};

export default nextConfig;
