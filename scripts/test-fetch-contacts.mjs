#!/usr/bin/env node
// Fetch actual contacts from iCloud CardDAV

console.log("═══════════════════════════════════════════════");
console.log("       Fetch iCloud Contacts Test");
console.log("═══════════════════════════════════════════════\n");

const server = "https://contacts.icloud.com";
const user = process.env.APPLE_CONTACTS_CARDDAV_USER;
const password = process.env.APPLE_CONTACTS_CARDDAV_PASSWORD;

if (!user || !password) {
  console.log("❌ Missing credentials");
  process.exit(1);
}

const auth = Buffer.from(`${user}:${password}`).toString('base64');

async function fetchContacts() {
  try {
    // Step 1: Get principal
    console.log("Step 1: Getting principal...");
    const rootResponse = await fetch(server, {
      method: 'PROPFIND',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/xml; charset=utf-8',
        'Depth': '0',
      },
      body: `<?xml version="1.0" encoding="utf-8"?>
<propfind xmlns="DAV:">
  <prop>
    <current-user-principal/>
  </prop>
</propfind>`,
    });

    const rootText = await rootResponse.text();
    const principalMatch = rootText.match(/<href>([^<]+)<\/href>/);
    if (!principalMatch) {
      console.log("❌ Could not find principal");
      return;
    }

    const principal = principalMatch[1];
    console.log(`   Principal: ${principal}`);

    // Step 2: Get addressbook home
    console.log("\nStep 2: Getting addressbook home...");
    const principalUrl = `${server}${principal}`;

    const homeResponse = await fetch(principalUrl, {
      method: 'PROPFIND',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/xml; charset=utf-8',
        'Depth': '0',
      },
      body: `<?xml version="1.0" encoding="utf-8"?>
<propfind xmlns="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav">
  <prop>
    <card:addressbook-home-set/>
  </prop>
</propfind>`,
    });

    const homeText = await homeResponse.text();
    console.log(`   Status: ${homeResponse.status}`);
    console.log(`   Response preview: ${homeText.substring(0, 400)}...`);

    // Step 3: Try to find contacts directly
    console.log("\nStep 3: Trying common addressbook paths...");

    const possiblePaths = [
      `${server}${principal}addressbooks/`,
      `${server}${principal}carddav/`,
      `${server}/carddav/v1/addressbooks/`,
    ];

    for (const path of possiblePaths) {
      console.log(`\n   Trying: ${path}`);
      try {
        const response = await fetch(path, {
          method: 'PROPFIND',
          headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/xml; charset=utf-8',
            'Depth': '1',
          },
          body: `<?xml version="1.0" encoding="utf-8"?>
<propfind xmlns="DAV:">
  <prop>
    <displayname/>
    <resourcetype/>
  </prop>
</propfind>`,
        });

        const text = await response.text();
        console.log(`   Status: ${response.status}`);

        if (response.status === 207) {
          console.log(`   ✅ Found addressbook!`);
          console.log(`   Response: ${text.substring(0, 600)}...`);

          // Try to query contacts
          await tryQueryContacts(path);
          break;
        }
      } catch (e) {
        console.log(`   Error: ${e.message}`);
      }
    }

  } catch (error) {
    console.error(`❌ Error: ${error.message}`);
  }
}

async function tryQueryContacts(addressbookUrl) {
  console.log("\nStep 4: Querying contacts...");

  try {
    const response = await fetch(addressbookUrl, {
      method: 'REPORT',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/xml; charset=utf-8',
        'Depth': '1',
      },
      body: `<?xml version="1.0" encoding="utf-8"?>
<card:addressbook-query xmlns:card="urn:ietf:params:xml:ns:carddav" xmlns:d="DAV:">
  <d:prop>
    <d:getetag/>
    <card:address-data/>
  </d:prop>
  <card:filter/>
</card:addressbook-query>`,
    });

    console.log(`   REPORT Status: ${response.status}`);

    if (response.status === 207) {
      const text = await response.text();
      const vcardCount = (text.match(/BEGIN:VCARD/g) || []).length;
      console.log(`   ✅ Found ${vcardCount} contact(s)!`);

      if (vcardCount > 0) {
        // Extract first vCard
        const vcardMatch = text.match(/BEGIN:VCARD([\s\S]*?)END:VCARD/);
        if (vcardMatch) {
          console.log(`\n   First contact:`);
          vcardMatch[1].split('\n').slice(0, 15).forEach(line => {
            if (line.trim()) console.log(`     ${line.trim()}`);
          });
        }
      }
    } else {
      const text = await response.text();
      console.log(`   Response: ${text.substring(0, 300)}`);
    }
  } catch (error) {
    console.log(`   Error: ${error.message}`);
  }
}

fetchContacts();

console.log("\n═══════════════════════════════════════════════");
console.log("              Test Complete");
console.log("═══════════════════════════════════════════════");
