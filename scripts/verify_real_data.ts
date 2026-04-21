import { registry } from "../integrations/registry";
import { configChecker } from "../integrations/config-check";

console.log("=".repeat(80));
console.log("PERSONAL OPS DASHBOARD - LOCAL REAL DATA VERIFICATION");
console.log("=".repeat(80));
console.log();

// Step 1: Environment Variable Check
console.log("STEP 1: ENVIRONMENT VARIABLE STATUS");
console.log("-".repeat(80));

const envVars = {
  OBSIDIAN_VAULT_PATH: process.env.OBSIDIAN_VAULT_PATH,
  OBSIDIAN_VAULT_NAME: process.env.OBSIDIAN_VAULT_NAME,
  CUBOX_SAVE_URL: process.env.CUBOX_SAVE_URL || process.env.NEXT_PUBLIC_CUBOX_SAVE_URL,
  GOOGLE_CALENDAR_ACCESS_TOKEN: process.env.GOOGLE_CALENDAR_ACCESS_TOKEN,
  GOOGLE_CALENDAR_REFRESH_TOKEN: process.env.GOOGLE_CALENDAR_REFRESH_TOKEN,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  GOOGLE_TASKS_ACCESS_TOKEN: process.env.GOOGLE_TASKS_ACCESS_TOKEN,
  GOOGLE_GMAIL_ACCESS_TOKEN: process.env.GOOGLE_GMAIL_ACCESS_TOKEN,
  GOOGLE_DRIVE_ACCESS_TOKEN: process.env.GOOGLE_DRIVE_ACCESS_TOKEN,
  GOOGLE_PEOPLE_ACCESS_TOKEN: process.env.GOOGLE_PEOPLE_ACCESS_TOKEN,
  APPLE_CALENDAR_AGENT_ENDPOINT: process.env.APPLE_CALENDAR_AGENT_ENDPOINT,
  APPLE_REMINDERS_AGENT_ENDPOINT: process.env.APPLE_REMINDERS_AGENT_ENDPOINT,
  APPLE_CONTACTS_AGENT_ENDPOINT: process.env.APPLE_CONTACTS_AGENT_ENDPOINT,
};

let configuredCount = 0;
let missingCount = 0;

for (const [key, value] of Object.entries(envVars)) {
  const isSet = value && value.trim() !== "" && !value.includes("your_");
  if (isSet) {
    console.log(`✅ ${key}: SET (value: ${value.substring(0, 20)}...)`);
    configuredCount++;
  } else {
    console.log(`❌ ${key}: NOT SET`);
    missingCount++;
  }
}

console.log();
console.log(`SUMMARY: ${configuredCount} configured, ${missingCount} missing`);
console.log();

// Step 2: Connector Registry Status
console.log("STEP 2: CONNECTOR REGISTRY STATUS");
console.log("-".repeat(80));

const allConnectors = [
  "ticktick",
  "google-calendar",
  "google-tasks",
  "gmail",
  "google-drive",
  "google-people",
  "cubox",
  "obsidian",
  "apple-calendar",
  "apple-reminders",
  "apple-contacts",
];

for (const id of allConnectors) {
  const state = registry.getState(id as any);
  const config = registry.getConfig(id as any);
  
  const icon = state.status === "real-configured" || state.status === "real-connected" ? "✅" :
               state.status === "skeleton" ? "🔴" :
               state.status === "mock" ? "🟡" : "⚪";
  
  console.log(`${icon} ${id.padEnd(20)} | Status: ${state.status.padEnd(15)} | Mode: ${state.mode.padEnd(15)} | Auth: ${config.authMode}`);
}

console.log();
console.log("=".repeat(80));
