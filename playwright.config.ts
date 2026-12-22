import { defineConfig, devices } from "@playwright/test";

const fullStack = process.env.AUTOCHECK_E2E_FULLSTACK === "1";
const visual = process.env.AUTOCHECK_E2E_VISUAL === "1";
const prebuilt = process.env.AUTOCHECK_E2E_PREBUILT === "1";
const frontendPort = process.env.AUTOCHECK_E2E_FRONTEND_PORT ?? "3400";
const backendPort = process.env.AUTOCHECK_E2E_BACKEND_PORT ?? "3401";
const baseURL = (fullStack ? "https" : "http") + "://127.0.0.1:" + frontendPort;
const backendURL = "http://127.0.0.1:" + backendPort;

const config = defineConfig({
  testDir: "./e2e",
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL, ignoreHTTPSErrors: fullStack, trace: "on-first-retry" },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"] },
      ...(fullStack ? { testIgnore: ["**/autocheck.spec.ts", "**/section-c.spec.ts"] }
        : { testMatch: ["**/autocheck.spec.ts", "**/section-c.spec.ts", "**/citizen.spec.ts"] }) },
    ...(fullStack ? [
      { name: "mobile-webkit", testMatch: ["**/auth-rbac.spec.ts", "**/portal-navigation.spec.ts"], use: { ...devices["iPhone 13"] } },
      { name: "inspector-tablet-touch", testMatch: ["**/auth-rbac.spec.ts", "**/inspection-certificate.spec.ts"],
        use: { ...devices["Desktop Chrome"], viewport: { width: 1024, height: 768 }, hasTouch: true } },
    ] : visual ? [
      { name: "tablet-touch-section-c", testMatch: "**/section-c.spec.ts", grep: /IH-01/,
        use: { ...devices["Desktop Chrome"], viewport: { width: 1024, height: 768 }, hasTouch: true } },
    ] : []),
  ],
  webServer: fullStack ? undefined : [
    { command: "node e2e/fixtures/backend.mjs", url: backendURL + "/health", env: { AUTOCHECK_E2E_BACKEND_PORT: backendPort } },
    {
      command: (prebuilt ? "" : "npm run build && ") + "npm run start -- --hostname 127.0.0.1 --port " + frontendPort,
      url: baseURL,
      env: {
        AUTOCHECK_API_URL: backendURL, AUTOCHECK_APP_ORIGIN: baseURL,
        AUTOCHECK_AUTH_DIRECT_PASSWORD_CHANGE: "1", AUTOCHECK_SUPABASE_AUTH_URL: backendURL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture-publishable",
      },
      timeout: 120_000,
    },
  ],
});

export default config;
