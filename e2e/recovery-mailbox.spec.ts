import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

const { AUTOCHECK_RECOVERY_APP, AUTOCHECK_RECOVERY_EMAIL, AUTOCHECK_RECOVERY_LINK_FILE } = process.env;
test.skip(!AUTOCHECK_RECOVERY_APP || !AUTOCHECK_RECOVERY_EMAIL || !AUTOCHECK_RECOVERY_LINK_FILE,
  "Requiere una cuenta desechable y acceso a un buzón de pruebas.");
test.use({ trace: "off", screenshot: "off", video: "off", ignoreHTTPSErrors: false });

test("recupera la contraseña a través de un enlace recibido en el buzón de pruebas", async ({ page }) => {
  test.setTimeout(250_000);
  if (!AUTOCHECK_RECOVERY_APP || !AUTOCHECK_RECOVERY_EMAIL || !AUTOCHECK_RECOVERY_LINK_FILE) {
    throw new Error("Falta la configuración de recuperación en buzón.");
  }
  const app = new URL(AUTOCHECK_RECOVERY_APP);
  if (app.protocol !== "https:") throw new Error("Configura la URL HTTPS del entorno de pruebas.");
  const file = AUTOCHECK_RECOVERY_LINK_FILE;
  async function readLink() {
    try { return (await readFile(file, "utf8")).trim(); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return "";
      throw error;
    }
  }
  if (await readLink()) throw new Error("Usa un archivo nuevo o vacío para el enlace de este envío.");

  await page.goto(new URL("/recuperacion", app).href);
  await page.getByLabel("Correo electrónico").fill(AUTOCHECK_RECOVERY_EMAIL);
  await page.getByRole("button", { name: "Solicitar recuperación" }).click();
  await expect(page.getByText(/Si la cuenta existe/).filter({ visible: true })).toBeVisible();
  await expect.poll(async () => Boolean(await readLink()), {
    message: "Esperar el enlace recibido y copiado al archivo", timeout: 210_000, intervals: [1_000],
  }).toBe(true);

  let link: URL;
  try { link = new URL(await readLink()); }
  catch { throw new Error("El archivo debe contener el enlace completo del correo."); }
  const callback = link.pathname === "/auth/callback"
    && link.searchParams.get("type") === "recovery" && link.searchParams.has("token_hash");
  const legacy = link.pathname === "/restablecimiento"
    && (link.searchParams.has("TokenHash") || link.searchParams.has("token"));
  if (link.origin !== app.origin || !(callback || legacy)) {
    throw new Error("El correo debe enlazar al callback de recuperación del mismo entorno con un TokenHash.");
  }
  const password = "Nueva1-" + randomUUID();
  await page.goto(link.href).catch(() => { throw new Error("El enlace recibido no abrió la pantalla de recuperación."); });
  await page.getByLabel("Nueva contraseña").filter({ visible: true }).fill(password);
  await page.getByRole("button", { name: "Restablecer contraseña" }).click();
  await expect(page.getByText("Contraseña restablecida. Inicia sesión de nuevo.").filter({ visible: true })).toBeVisible();
  await page.goto(new URL("/login", app).href);
  await page.getByLabel("Correo electrónico").fill(AUTOCHECK_RECOVERY_EMAIL);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page.getByRole("heading", { name: "Área ciudadana" })).toBeVisible();
});
