/**
 * Crée (ou remplace) le compte administrateur unique, avec sa double authentification.
 * Usage : npm run admin:create -- ton@email.com
 * Le mot de passe est demandé sans être affiché. Le QR code A2F s'affiche dans le terminal.
 */
import { loadEnvConfig } from "@next/env";
// Mode développement explicite : sans ce « true », Next lit .env.production.local et viserait la base en ligne.
// Pour Neon, définir DATABASE_URL dans la fenêtre PowerShell avant la commande.
loadEnvConfig(process.cwd(), true);

import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { hash } from "@node-rs/argon2";
import * as OTPAuth from "otpauth";
import QRCode from "qrcode";
import { createDb } from "../src/db/client";
import * as schema from "../src/db/schema";

function askHidden(question: string): Promise<string> {
  if (process.env.ADMIN_PASSWORD) return Promise.resolve(process.env.ADMIN_PASSWORD);
  let muted = false;
  const output = new Writable({
    write(chunk, enc, cb) {
      if (!muted) process.stdout.write(chunk, enc);
      cb();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
    muted = true;
  });
}

async function main() {
  const email = (process.argv[2] ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    console.error("Usage : npm run admin:create -- ton@email.com");
    process.exit(1);
  }
  const password = await askHidden("Mot de passe (12 caractères minimum) : ");
  if (password.length < 12) {
    console.error("Mot de passe trop court : 12 caractères minimum.");
    process.exit(1);
  }
  const confirm = process.env.ADMIN_PASSWORD ? password : await askHidden("Confirme le mot de passe : ");
  if (confirm !== password) {
    console.error("Les deux mots de passe sont différents.");
    process.exit(1);
  }

  const secret = new OTPAuth.Secret({ size: 20 });
  const totp = new OTPAuth.TOTP({ issuer: "Wishlist", label: email, secret, digits: 6, period: 30 });
  const db = await createDb();
  await db.delete(schema.admins);
  await db.insert(schema.admins).values({ email, passwordHash: await hash(password), totpSecret: secret.base32 });

  const uri = totp.toString();
  if (process.env.ADMIN_TOTP_OUT) {
    // Utilisé seulement pour les essais automatisés en local.
    const { writeFileSync } = await import("node:fs");
    writeFileSync(process.env.ADMIN_TOTP_OUT, secret.base32);
  } else {
    console.log("\nScanne ce QR code avec ton application d'authentification (Google Authenticator, Aegis, 2FAS…) :\n");
    console.log(await QRCode.toString(uri, { type: "terminal", small: true }));
    console.log(`Ou saisis cette clé à la main : ${secret.base32}\n`);
  }
  console.log(`Compte administrateur créé pour ${email}. Toute ancienne session est fermée.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
