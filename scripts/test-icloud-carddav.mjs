#!/usr/bin/env node
// iCloud CardDAV Test

console.log("═══════════════════════════════════════════════");
console.log("       iCloud CardDAV Connection Test");
console.log("═══════════════════════════════════════════════\n");

const server = process.env.APPLE_CONTACTS_CARDDAV_SERVER || "https://contacts.icloud.com";
const user = process.env.APPLE_CONTACTS_CARDDAV_USER;
const password = process.env.APPLE_CONTACTS_CARDDAV_PASSWORD;

if (!user || !password) {
  console.log("❌ Missing CardDAV credentials");
  process.exit(1);
}

console.log(`Server: ${server}`);
console.log(`User: ${user}`);
console.log(`Password: ${password.substring(0, 4)}***\n`);

const auth = Buffer.from(`${user}:${password}`).toString('base64');

// Try different iCloud CardDAV endpoints
const endpoints = [
  `${server}/`,
  `${server}/carddav/v1/principal/`,
  `${server}/carddav/v1/addressbooks/`,
  `https://carddav.icloud.com/`,
  `https://carddav.icloud.com/${user.split('@')[0]}/`,
];

async function testEndpoint(url, name) {
  console.log(`\n📍 Testing ${name}:`);
  console.log(`   URL: ${url}`);

  try {
    const response = await fetch(url, {
      method: 'PROPFIND',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/xml; charset=utf-8',
        'Depth': '0',
        'User-Agent': 'iOS/17.0 (18A373) dataaccessd/1.0',
      },
      body: `<?xml version="1.0" encoding="utf-8"?>
<propfind xmlns="DAV:">
  <prop>
    <current-user-principal/>
    <principal-collection-set/>
  </prop>
</propfind>`,
    });

    const text = await response.text();
    console.log(`   Status: ${response.status}`);

    if (response.status === 207) {
      console.log(`   ✅ SUCCESS!`);
      console.log(`   Response: ${text.substring(0, 300)}...`);
      return true;
    } else if (response.status === 401) {
      console.log(`   ❌ Unauthorized (check credentials)`);
    } else if (response.status === 404) {
      console.log(`   ❌ Not found`);
    } else {
      console.log(`   Response: ${text.substring(0, 200)}`);
    }
    return false;
  } catch (error) {
    console.log(`   ❌ Error: ${error.message}`);
    return false;
  }
}

async function main() {
  console.log("Testing multiple CardDAV endpoints...\n");

  let success = false;
  for (const endpoint of endpoints) {
    const result = await testEndpoint(endpoint, endpoint.replace(server, 'SERVER'));
    if (result) {
      success = true;
      break;
    }
  }

  console.log("\n═══════════════════════════════════════════════");
  console.log("              Test Summary");
  console.log("═══════════════════════════════════════════════");

  if (success) {
    console.log("\n✅ Found working CardDAV endpoint!");
  } else {
    console.log("\n❌ No working CardDAV endpoint found");
    console.log("\n💡 Possible issues:");
    console.log("   • App-specific password may be incorrect");
    console.log("   • iCloud account may not have Contacts enabled");
    console.log("   • Two-factor authentication may require app-specific password");
    console.log("   • iCloud may require specific client headers");
    console.log("\n💡 To generate app-specific password:");
    console.log("   1. Go to https://appleid.apple.com");
    console.log("   2. Sign in with your Apple ID");
    console.log("   3. Security → App-Specific Passwords");
    console.log("   4. Generate new password");
  }

  console.log("═══════════════════════════════════════════════\n");
}

main();
