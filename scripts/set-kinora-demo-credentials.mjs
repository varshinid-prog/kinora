#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { StringDecoder } from "node:string_decoder";

const projectUrl = "https://jlvhwsnhyisbdengnlnj.supabase.co";
const accounts = [
  {
    id: "e31861d6-b46f-4e91-8d34-186a327c4fd0",
    email: "therapist@kinora.example",
    displayName: "Dr. Meera",
  },
  {
    id: "4a634bdc-c364-463d-bc7d-df26624fa13d",
    email: "patient@kinora.example",
    displayName: "Alex",
  },
];

function readLocalEnv(name) {
  const file = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
  const line = file.split(/\r?\n/).find((entry) => entry.startsWith(`${name}=`));
  if (!line) return undefined;
  const value = line.slice(name.length + 1).trim();
  return value.replace(/^(?:"([\s\S]*)"|'([\s\S]*)')$/, (_, doubleQuoted, singleQuoted) => doubleQuoted ?? singleQuoted);
}

function readAdminKey() {
  try {
    return execFileSync(
      "security",
      ["find-generic-password", "-s", "Kinora Milestone 3 Auth Admin", "-w"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    ).trim();
  } catch {
    throw new Error("The trusted Supabase admin key could not be read from its approved local Keychain item.");
  }
}

function readHidden(prompt) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== "function") {
    throw new Error("Run this command directly in macOS Terminal so password input stays hidden.");
  }

  process.stderr.write(prompt);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  const decoder = new StringDecoder("utf8");

  return new Promise((resolve, reject) => {
    let value = "";
    const finish = (error) => {
      process.stdin.off("data", onData);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stderr.write("\n");
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (chunk) => {
      for (const character of decoder.write(chunk)) {
        if (character === "\u0003") {
          value = "";
          finish(new Error("Credential setup cancelled."));
          return;
        }
        if (character === "\r" || character === "\n") {
          finish();
          return;
        }
        if (character === "\u007f" || character === "\b") {
          value = Array.from(value).slice(0, -1).join("");
        } else if (character >= " ") {
          value += character;
        }
      }
    };
    process.stdin.on("data", onData);
  });
}

async function requestJson(path, key, body) {
  const response = await fetch(`${projectUrl}${path}`, {
    method: "PUT",
    headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Supabase Auth rejected an account update (HTTP ${response.status}).`);
  return response.json();
}

async function verifyPasswordSignIn(account, publishableKey, password) {
  const response = await fetch(`${projectUrl}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: publishableKey, "content-type": "application/json" },
    body: JSON.stringify({ email: account.email, password }),
  });
  const result = response.ok ? await response.json() : null;
  if (result?.user?.id !== account.id || result?.user?.email !== account.email || !result?.access_token) {
    throw new Error(`Password sign-in verification failed for ${account.email}.`);
  }
}

async function main() {
  if (process.argv.includes("--help")) {
    process.stdout.write("Set the two fictional Kinora demo account emails and passwords using hidden local terminal input.\n");
    return;
  }

  const publishableKey = readLocalEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  if (!publishableKey) throw new Error("The local Supabase publishable key is missing from .env.local.");
  const adminKey = readAdminKey();
  const passwords = [];

  try {
    for (const account of accounts) {
      let password;
      while (true) {
        password = await readHidden(`Choose a password for ${account.email} (16+ characters; input hidden): `);
        if (Array.from(password).length < 16) {
          password = "";
          process.stderr.write("Use at least 16 characters.\n");
          continue;
        }
        const confirmation = await readHidden("Enter it again to confirm: ");
        if (password !== confirmation) {
          password = "";
          process.stderr.write("The entries did not match. Try again.\n");
          continue;
        }
        break;
      }
      passwords.push(password);
    }

    for (const [index, account] of accounts.entries()) {
      const password = passwords[index];
      const result = await requestJson(`/auth/v1/admin/users/${account.id}`, adminKey, {
        email: account.email,
        email_confirm: true,
        password,
        user_metadata: { name: account.displayName, display_name: account.displayName },
      });
      const user = result.user ?? result;
      if (user.id !== account.id || user.email !== account.email || !user.email_confirmed_at) {
        throw new Error(`Supabase did not confirm the expected account update for ${account.email}.`);
      }
      await verifyPasswordSignIn(account, publishableKey, password);
      passwords[index] = "";
    }
    process.stdout.write("Both fictional accounts were updated, email-confirmed, and verified through password sign-in.\n");
    process.stdout.write("No email was sent. Passwords were not saved or printed; save them in your browser password manager when you sign in.\n");
  } finally {
    for (let index = 0; index < passwords.length; index += 1) passwords[index] = "";
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : "Credential setup failed."}\n`);
  process.exitCode = 1;
});
