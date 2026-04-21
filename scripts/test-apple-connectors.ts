#!/usr/bin/env ts-node
// Apple Suite Connection Test Script
// Tests CardDAV and Local Agent connectivity

import { configChecker } from "@/integrations/config-check";
import { appleCalendarConnector } from "@/integrations/apple-calendar";
import { appleRemindersConnector } from "@/integrations/apple-reminders";
import { appleContactsConnector } from "@/integrations/apple-contacts";

console.log("═══════════════════════════════════════════════");
console.log("       Apple Suite Connection Test");
console.log("═══════════════════════════════════════════════\n");

// Test Results
const results = {
  carddav: { status: "unknown", message: "" },
  calendarAgent: { status: "unknown", message: "" },
  remindersAgent: { status: "unknown", message: "" },
  contactsAgent: { status: "unknown", message: "" },
};

async function testCardDAV(): Promise<void> {
  console.log("📇 Testing Apple Contacts (CardDAV)...");
  console.log("───────────────────────────────────────────────");

  const server = process.env.APPLE_CONTACTS_CARDDAV_SERVER;
  const user = process.env.APPLE_CONTACTS_CARDDAV_USER;
  const password = process.env.APPLE_CONTACTS_CARDDAV_PASSWORD;

  if (!server || !user || !password) {
    results.carddav = { status: "error", message: "Missing CardDAV credentials" };
    console.log("❌ Missing environment variables:");
    if (!server) console.log("   - APPLE_CONTACTS_CARDDAV_SERVER");
    if (!user) console.log("   - APPLE_CONTACTS_CARDDAV_USER");
    if (!password) console.log("   - APPLE_CONTACTS_CARDDAV_PASSWORD");
    return;
  }

  console.log(`   Server: ${server}`);
  console.log(`   User: ${user.split('@')[0]}***@${user.split('@')[1]}`);
  console.log(`   Password: ${'*'.repeat(password.length)}`);

  try {
    // Test CardDAV connection with PROPFIND
    const principalUrl = `${server}/${user.replace('@', '%40')}`;
    console.log(`\n   Testing PROPFIND to: ${principalUrl}`);

    const response = await fetch(principalUrl, {
      method: 'PROPFIND',
      headers: {
        'Authorization': `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`,
        'Content-Type': 'application/xml; charset=utf-8',
        'Depth': '0',
      },
      body: `<?xml version="1.0" encoding="utf-8"?>
<propfind xmlns="DAV:">
  <prop>
    <displayname/>
    <current-user-principal/>
  </prop>
</propfind>`,
    });

    if (response.ok) {
      results.carddav = { status: "success", message: `Connected (HTTP ${response.status})` };
      console.log(`✅ CardDAV connection successful (HTTP ${response.status})`);
      const text = await response.text();
      console.log(`   Response length: ${text.length} bytes`);
    } else {
      results.carddav = { status: "error", message: `HTTP ${response.status}` };
      console.log(`❌ CardDAV connection failed: HTTP ${response.status}`);
    }
  } catch (error) {
    results.carddav = { status: "error", message: error instanceof Error ? error.message : "Unknown error" };
    console.log(`❌ CardDAV connection error: ${error instanceof Error ? error.message : "Unknown error"}`);
  }
}

async function testLocalAgent(endpoint: string, name: string): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    const response = await fetch(endpoint, {
      method: 'GET',
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (response.ok || response.status === 404) {
      // 404 means agent is running but endpoint might be different
      return true;
    }
    return false;
  } catch (error) {
    return false;
  }
}

async function testCalendarAgent(): Promise<void> {
  console.log("\n📅 Testing Apple Calendar Agent...");
  console.log("───────────────────────────────────────────────");

  const endpoint = process.env.APPLE_CALENDAR_AGENT_ENDPOINT;

  if (!endpoint) {
    results.calendarAgent = { status: "error", message: "APPLE_CALENDAR_AGENT_ENDPOINT not set" };
    console.log("❌ Missing environment variable: APPLE_CALENDAR_AGENT_ENDPOINT");
    return;
  }

  console.log(`   Endpoint: ${endpoint}`);

  const isRunning = await testLocalAgent(endpoint, "Calendar");

  if (isRunning) {
    results.calendarAgent = { status: "success", message: "Agent is running" };
    console.log("✅ Calendar agent is running");
  } else {
    results.calendarAgent = { status: "error", message: "Agent not responding" };
    console.log("❌ Calendar agent not running");
    console.log("   To start: npx @personal-ops/apple-bridge --port 3456");
  }
}

async function testRemindersAgent(): Promise<void> {
  console.log("\n✅ Testing Apple Reminders Agent...");
  console.log("───────────────────────────────────────────────");

  const endpoint = process.env.APPLE_REMINDERS_AGENT_ENDPOINT;

  if (!endpoint) {
    results.remindersAgent = { status: "error", message: "APPLE_REMINDERS_AGENT_ENDPOINT not set" };
    console.log("❌ Missing environment variable: APPLE_REMINDERS_AGENT_ENDPOINT");
    return;
  }

  console.log(`   Endpoint: ${endpoint}`);

  const isRunning = await testLocalAgent(endpoint, "Reminders");

  if (isRunning) {
    results.remindersAgent = { status: "success", message: "Agent is running" };
    console.log("✅ Reminders agent is running");
  } else {
    results.remindersAgent = { status: "error", message: "Agent not responding" };
    console.log("❌ Reminders agent not running");
    console.log("   Note: Usually shares Calendar agent");
  }
}

async function testContactsAgent(): Promise<void> {
  console.log("\n📇 Testing Apple Contacts (Local Agent)...");
  console.log("───────────────────────────────────────────────");

  const endpoint = process.env.APPLE_CONTACTS_AGENT_ENDPOINT;

  if (!endpoint) {
    results.contactsAgent = { status: "error", message: "APPLE_CONTACTS_AGENT_ENDPOINT not set" };
    console.log("❌ Missing environment variable: APPLE_CONTACTS_AGENT_ENDPOINT");
    return;
  }

  console.log(`   Endpoint: ${endpoint}`);

  const isRunning = await testLocalAgent(endpoint, "Contacts");

  if (isRunning) {
    results.contactsAgent = { status: "success", message: "Agent is running" };
    console.log("✅ Contacts agent is running");
  } else {
    results.contactsAgent = { status: "warning", message: "Agent not responding (CardDAV configured as fallback)" };
    console.log("⚠️  Contacts agent not running (CardDAV is configured as fallback)");
  }
}

function testConfigValidation(): void {
  console.log("\n🔧 Testing Config Checker...");
  console.log("───────────────────────────────────────────────");

  const appleContactsValidation = configChecker.validate("apple-contacts");
  console.log("Apple Contacts:");
  console.log(`   Mode: ${appleContactsValidation.mode}`);
  console.log(`   Valid: ${appleContactsValidation.valid}`);
  console.log(`   Can Connect: ${appleContactsValidation.canConnect}`);
  if (appleContactsValidation.presentVars.length > 0) {
    console.log(`   Present vars: ${appleContactsValidation.presentVars.join(", ")}`);
  }

  const appleCalendarValidation = configChecker.validate("apple-calendar");
  console.log("\nApple Calendar:");
  console.log(`   Mode: ${appleCalendarValidation.mode}`);
  console.log(`   Valid: ${appleCalendarValidation.valid}`);

  const appleRemindersValidation = configChecker.validate("apple-reminders");
  console.log("\nApple Reminders:");
  console.log(`   Mode: ${appleRemindersValidation.mode}`);
  console.log(`   Valid: ${appleRemindersValidation.valid}`);
}

async function printSummary(): Promise<void> {
  console.log("\n═══════════════════════════════════════════════");
  console.log("              Test Summary");
  console.log("═══════════════════════════════════════════════\n");

  console.log("CardDAV (iCloud Contacts):");
  console.log(`   Status: ${results.carddav.status === "success" ? "✅ Connected" : results.carddav.status === "error" ? "❌ Failed" : "⚠️  Unknown"}`);
  console.log(`   Message: ${results.carddav.message}`);

  console.log("\nLocal Agent (Calendar):");
  console.log(`   Status: ${results.calendarAgent.status === "success" ? "✅ Running" : results.calendarAgent.status === "error" ? "❌ Not running" : "⚠️  Unknown"}`);
  console.log(`   Message: ${results.calendarAgent.message}`);

  console.log("\nLocal Agent (Reminders):");
  console.log(`   Status: ${results.remindersAgent.status === "success" ? "✅ Running" : results.remindersAgent.status === "error" ? "❌ Not running" : "⚠️  Unknown"}`);
  console.log(`   Message: ${results.remindersAgent.message}`);

  console.log("\nLocal Agent (Contacts fallback):");
  console.log(`   Status: ${results.contactsAgent.status === "success" ? "✅ Running" : results.contactsAgent.status === "error" ? "❌ Not running" : "⚠️  Unknown"}`);
  console.log(`   Message: ${results.contactsAgent.message}`);

  // Overall status
  const allPassed = results.carddav.status === "success";
  const agentsRunning = results.calendarAgent.status === "success" && results.remindersAgent.status === "success";

  console.log("\n───────────────────────────────────────────────");
  if (allPassed) {
    console.log("✅ CardDAV connection successful!");
  } else {
    console.log("❌ Some connections failed");
  }

  if (!agentsRunning) {
    console.log("\n💡 To enable Calendar and Reminders:");
    console.log("   Start the local agent:");
    console.log("   npx @personal-ops/apple-bridge --port 3456");
  }
  console.log("═══════════════════════════════════════════════\n");
}

async function main(): Promise<void> {
  await testCardDAV();
  await testCalendarAgent();
  await testRemindersAgent();
  await testContactsAgent();
  testConfigValidation();
  await printSummary();
}

main().catch(console.error);
