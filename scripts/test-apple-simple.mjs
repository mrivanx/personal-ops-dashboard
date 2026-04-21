#!/usr/bin/env node
// Apple Suite Connection Test - Simple Version

console.log("═══════════════════════════════════════════════");
console.log("       Apple Suite Connection Test");
console.log("═══════════════════════════════════════════════\n");

const results = {
  carddav: { status: "unknown", message: "" },
  calendarAgent: { status: "unknown", message: "" },
  remindersAgent: { status: "unknown", message: "" },
};

async function testCardDAV() {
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

    const auth = Buffer.from(`${user}:${password}`).toString('base64');

    const response = await fetch(principalUrl, {
      method: 'PROPFIND',
      headers: {
        'Authorization': `Basic ${auth}`,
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

    if (response.status === 207) {
      results.carddav = { status: "success", message: `Multi-Status (HTTP ${response.status})` };
      console.log(`✅ CardDAV connection successful!`);
      console.log(`   HTTP Status: ${response.status} (Multi-Status)`);
      const text = await response.text();
      console.log(`   Response length: ${text.length} bytes`);
    } else if (response.ok) {
      results.carddav = { status: "success", message: `Connected (HTTP ${response.status})` };
      console.log(`✅ CardDAV response received (HTTP ${response.status})`);
    } else {
      results.carddav = { status: "error", message: `HTTP ${response.status}` };
      console.log(`❌ CardDAV connection failed: HTTP ${response.status}`);
      const text = await response.text();
      if (text) console.log(`   Response: ${text.substring(0, 200)}`);
    }
  } catch (error) {
    results.carddav = { status: "error", message: error.message };
    console.log(`❌ CardDAV connection error: ${error.message}`);
  }
}

async function testLocalAgent(endpoint, name) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    const response = await fetch(endpoint, {
      method: 'GET',
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    // 404 means agent is running but endpoint might be different
    return { running: response.ok || response.status === 404, status: response.status };
  } catch (error) {
    return { running: false, status: error.name === 'AbortError' ? 'TIMEOUT' : 'ERROR' };
  }
}

async function testCalendarAgent() {
  console.log("\n📅 Testing Apple Calendar Agent...");
  console.log("───────────────────────────────────────────────");

  const endpoint = process.env.APPLE_CALENDAR_AGENT_ENDPOINT;

  if (!endpoint) {
    results.calendarAgent = { status: "error", message: "APPLE_CALENDAR_AGENT_ENDPOINT not set" };
    console.log("❌ Missing environment variable: APPLE_CALENDAR_AGENT_ENDPOINT");
    return;
  }

  console.log(`   Endpoint: ${endpoint}`);

  const result = await testLocalAgent(endpoint, "Calendar");

  if (result.running) {
    results.calendarAgent = { status: "success", message: `Agent is running (HTTP ${result.status})` };
    console.log(`✅ Calendar agent is responding (HTTP ${result.status})`);
  } else {
    results.calendarAgent = { status: "error", message: `Not responding (${result.status})` };
    console.log(`❌ Calendar agent not running (${result.status})`);
    console.log("   To start:");
    console.log("   npx @personal-ops/apple-bridge --port 3456");
  }
}

async function testRemindersAgent() {
  console.log("\n✅ Testing Apple Reminders Agent...");
  console.log("───────────────────────────────────────────────");

  const endpoint = process.env.APPLE_REMINDERS_AGENT_ENDPOINT;

  if (!endpoint) {
    results.remindersAgent = { status: "error", message: "APPLE_REMINDERS_AGENT_ENDPOINT not set" };
    console.log("❌ Missing environment variable: APPLE_REMINDERS_AGENT_ENDPOINT");
    return;
  }

  console.log(`   Endpoint: ${endpoint}`);

  const result = await testLocalAgent(endpoint, "Reminders");

  if (result.running) {
    results.remindersAgent = { status: "success", message: `Agent is running (HTTP ${result.status})` };
    console.log(`✅ Reminders agent is responding (HTTP ${result.status})`);
  } else {
    results.remindersAgent = { status: "error", message: `Not responding (${result.status})` };
    console.log(`❌ Reminders agent not running (${result.status})`);
    console.log("   Note: Usually shares Calendar agent");
  }
}

async function printSummary() {
  console.log("\n═══════════════════════════════════════════════");
  console.log("              Test Summary");
  console.log("═══════════════════════════════════════════════\n");

  console.log("CardDAV (iCloud Contacts):");
  console.log(`   Status: ${results.carddav.status === "success" ? "✅ Connected" : results.carddav.status === "error" ? "❌ Failed" : "⚠️  Unknown"}`);
  console.log(`   Details: ${results.carddav.message}`);

  console.log("\nLocal Agent (Calendar):");
  console.log(`   Status: ${results.calendarAgent.status === "success" ? "✅ Running" : results.calendarAgent.status === "error" ? "❌ Not running" : "⚠️  Unknown"}`);
  console.log(`   Details: ${results.calendarAgent.message}`);

  console.log("\nLocal Agent (Reminders):");
  console.log(`   Status: ${results.remindersAgent.status === "success" ? "✅ Running" : results.remindersAgent.status === "error" ? "❌ Not running" : "⚠️  Unknown"}`);
  console.log(`   Details: ${results.remindersAgent.message}`);

  // Overall status
  const carddavOK = results.carddav.status === "success";
  const agentsRunning = results.calendarAgent.status === "success" && results.remindersAgent.status === "success";

  console.log("\n───────────────────────────────────────────────");
  if (carddavOK) {
    console.log("✅ CardDAV: Connected to iCloud");
  } else {
    console.log("❌ CardDAV: Connection failed");
  }

  if (agentsRunning) {
    console.log("✅ Local Agents: Running");
  } else {
    console.log("⚠️  Local Agents: Not running");
  }

  console.log("\n💡 Next Steps:");
  if (!carddavOK) {
    console.log("   • Verify Apple ID credentials");
    console.log("   • Check if app-specific password is correct");
    console.log("   • Ensure iCloud account has Contacts enabled");
  }
  if (!agentsRunning) {
    console.log("   • To enable Calendar/Reminders:");
    console.log("     npx @personal-ops/apple-bridge --port 3456");
  }
  console.log("═══════════════════════════════════════════════\n");
}

async function main() {
  await testCardDAV();
  await testCalendarAgent();
  await testRemindersAgent();
  await printSummary();
}

main().catch(console.error);
