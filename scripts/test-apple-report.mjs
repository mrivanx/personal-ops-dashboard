#!/usr/bin/env node
// Apple Suite Final Test Report

console.log("═══════════════════════════════════════════════");
console.log("       Apple Suite Connection Report");
console.log("═══════════════════════════════════════════════\n");

const user = process.env.APPLE_CONTACTS_CARDDAV_USER;
const password = process.env.APPLE_CONTACTS_CARDDAV_PASSWORD;
const calendarEndpoint = process.env.APPLE_CALENDAR_AGENT_ENDPOINT;
const remindersEndpoint = process.env.APPLE_REMINDERS_AGENT_ENDPOINT;

console.log("📋 Configuration:");
console.log("───────────────────────────────────────────────");
console.log(`CardDAV User: ${user || "NOT SET"}`);
console.log(`CardDAV Password: ${password ? "***" : "NOT SET"}`);
console.log(`Calendar Agent: ${calendarEndpoint || "NOT SET"}`);
console.log(`Reminders Agent: ${remindersEndpoint || "NOT SET"}`);
console.log();

// Test CardDAV
async function testCardDAV() {
  console.log("📇 Testing CardDAV (Apple Contacts)...");
  console.log("───────────────────────────────────────────────");

  if (!user || !password) {
    console.log("❌ SKIP: Missing credentials\n");
    return { status: "skip", message: "Missing credentials" };
  }

  const auth = Buffer.from(`${user}:${password}`).toString('base64');

  try {
    const response = await fetch('https://contacts.icloud.com/', {
      method: 'PROPFIND',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/xml; charset=utf-8',
        'Depth': '0',
      },
      body: `<?xml version="1.0" encoding="utf-8"?>
<propfind xmlns="DAV:">
  <prop><current-user-principal/></prop>
</propfind>`,
    });

    if (response.status === 207) {
      const text = await response.text();
      const principalMatch = text.match(/<href>([^]+?)<\/href>/);
      console.log("✅ CardDAV Connection: SUCCESS");
      console.log(`   HTTP Status: ${response.status} (Multi-Status)`);
      if (principalMatch) {
        console.log(`   Principal: ${principalMatch[1]}`);
      }
      console.log();
      return { status: "success", message: "Connected" };
    } else {
      console.log(`❌ CardDAV Connection: FAILED (HTTP ${response.status})\n`);
      return { status: "error", message: `HTTP ${response.status}` };
    }
  } catch (error) {
    console.log(`❌ CardDAV Connection: ERROR (${error.message})\n`);
    return { status: "error", message: error.message };
  }
}

// Test Local Agent
async function testAgent(endpoint, name) {
  console.log(`${name.includes('Calendar') ? '📅' : '✅'} Testing ${name}...`);
  console.log("───────────────────────────────────────────────");

  if (!endpoint) {
    console.log("❌ SKIP: Endpoint not configured\n");
    return { status: "skip", message: "Not configured" };
  }

  console.log(`   Endpoint: ${endpoint}`);

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    const response = await fetch(endpoint, {
      method: 'GET',
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    console.log(`✅ ${name}: RUNNING`);
    console.log(`   HTTP Status: ${response.status}`);
    console.log();
    return { status: "success", message: "Running" };
  } catch (error) {
    console.log(`❌ ${name}: NOT RUNNING`);
    console.log(`   Error: ${error.name === 'AbortError' ? 'Timeout' : error.message}`);
    console.log();
    return { status: "error", message: error.message };
  }
}

async function runTests() {
  const results = {
    carddav: await testCardDAV(),
    calendar: await testAgent(calendarEndpoint, "Apple Calendar Agent"),
    reminders: await testAgent(remindersEndpoint, "Apple Reminders Agent"),
  };

  // Print Summary
  console.log("═══════════════════════════════════════════════");
  console.log("              Test Summary");
  console.log("═══════════════════════════════════════════════\n");

  const carddavOK = results.carddav.status === "success";
  const calendarOK = results.calendar.status === "success";
  const remindersOK = results.reminders.status === "success";

  console.log("CardDAV (iCloud Contacts):");
  console.log(`   Status: ${carddavOK ? "✅ Connected" : results.carddav.status === "skip" ? "⏭️  Skipped" : "❌ Failed"}`);
  console.log(`   Details: ${results.carddav.message}`);

  console.log("\nCalendar Agent:");
  console.log(`   Status: ${calendarOK ? "✅ Running" : results.calendar.status === "skip" ? "⏭️  Skipped" : "❌ Not running"}`);
  console.log(`   Details: ${results.calendar.message}`);

  console.log("\nReminders Agent:");
  console.log(`   Status: ${remindersOK ? "✅ Running" : results.reminders.status === "skip" ? "⏭️  Skipped" : "❌ Not running"}`);
  console.log(`   Details: ${results.reminders.message}`);

  console.log("\n───────────────────────────────────────────────");

  if (carddavOK) {
    console.log("\n✅ CardDAV: Successfully connected to iCloud!");
    console.log("   Note: Full contact sync requires additional");
    console.log("   CardDAV addressbook discovery implementation");
  }

  if (!calendarOK || !remindersOK) {
    console.log("\n⚠️  Local Agents: Not running");
    console.log("   To enable Calendar and Reminders sync:");
    console.log("   1. Install the Apple Bridge agent");
    console.log("   2. Run: npx @personal-ops/apple-bridge --port 3456");
    console.log("   3. Grant macOS permissions when prompted");
  }

  if (calendarOK && remindersOK && carddavOK) {
    console.log("\n🎉 All Apple services are ready!");
  }

  console.log("\n═══════════════════════════════════════════════\n");
}

runTests();
