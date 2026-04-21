#!/usr/bin/env node
// CardDAV Full Discovery Test

console.log("═══════════════════════════════════════════════");
console.log("       CardDAV Full Discovery Test");
console.log("═══════════════════════════════════════════════\n");

async function discoverAddressbooks() {
  const server = process.env.APPLE_CONTACTS_CARDDAV_SERVER;
  const user = process.env.APPLE_CONTACTS_CARDDAV_USER;
  const password = process.env.APPLE_CONTACTS_CARDDAV_PASSWORD;

  if (!server || !user || !password) {
    console.log("❌ Missing CardDAV credentials");
    process.exit(1);
  }

  console.log(`Server: ${server}`);
  console.log(`User: ${user}\n`);

  const auth = Buffer.from(`${user}:${password}`).toString('base64');

  try {
    // Step 1: Get current-user-principal
    console.log("Step 1: Getting current-user-principal...");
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
    console.log(`   Response: ${rootResponse.status}`);

    // Extract principal href
    const principalMatch = rootText.match(/<href>([^<]+)<\/href>/);
    if (!principalMatch) {
      console.log("   ❌ Could not find principal");
      return;
    }

    const principalHref = principalMatch[1];
    console.log(`   Principal: ${principalHref}`);

    // Step 2: Get addressbook-home-set
    console.log("\nStep 2: Getting addressbook-home-set...");
    const principalUrl = new URL(principalHref, server).toString();

    const principalResponse = await fetch(principalUrl, {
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

    const principalText = await principalResponse.text();
    console.log(`   Response: ${principalResponse.status}`);

    // Extract addressbook-home-set
    const homeSetMatch = principalText.match(/<href>([^<]+)<\/href>/);
    if (!homeSetMatch) {
      console.log("   ❌ Could not find addressbook-home-set");
      console.log(`   Response preview: ${principalText.substring(0, 500)}`);
      return;
    }

    const homeSetHref = homeSetMatch[1];
    console.log(`   Addressbook home: ${homeSetHref}`);

    // Step 3: List addressbooks
    console.log("\nStep 3: Listing addressbooks...");
    const homeSetUrl = new URL(homeSetHref, server).toString();

    const homeResponse = await fetch(homeSetUrl, {
      method: 'PROPFIND',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/xml; charset=utf-8',
        'Depth': '1',
      },
      body: `<?xml version="1.0" encoding="utf-8"?>
<propfind xmlns="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav">
  <prop>
    <displayname/>
    <resourcetype/>
  </prop>
</propfind>`,
    });

    const homeText = await homeResponse.text();
    console.log(`   Response: ${homeResponse.status}`);

    // Parse addressbook collections
    const responseMatches = homeText.match(/<response>[^]*?<\/response>/g);
    if (responseMatches) {
      console.log(`   Found ${responseMatches.length} collection(s)`);

      for (const response of responseMatches) {
        const hrefMatch = response.match(/<href>([^<]+)<\/href>/);
        const displayMatch = response.match(/<displayname>([^<]*)<\/displayname>/);
        const isAddressbook = response.includes('addressbook');

        if (hrefMatch) {
          console.log(`\n   Collection:`);
          console.log(`     Href: ${hrefMatch[1]}`);
          if (displayMatch) console.log(`     Name: ${displayMatch[1]}`);
          console.log(`     Type: ${isAddressbook ? 'Addressbook' : 'Other'}`);

          // If this is an addressbook, try to query contacts
          if (isAddressbook) {
            await queryContacts(server, auth, hrefMatch[1]);
          }
        }
      }
    }

    console.log("\n═══════════════════════════════════════════════");
    console.log("              Discovery Complete");
    console.log("═══════════════════════════════════════════════");
    console.log("\n✅ CardDAV discovery successful!");

  } catch (error) {
    console.error(`\n❌ Error: ${error.message}`);
    console.error(error.stack);
  }
}

async function queryContacts(server, auth, addressbookHref) {
  console.log("\n   Step 4: Querying contacts...");

  const addressbookUrl = new URL(addressbookHref, server).toString();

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

    console.log(`      REPORT response: ${response.status}`);

    if (response.status === 207) {
      const text = await response.text();
      const vcardMatches = text.match(/BEGIN:VCARD/g);
      if (vcardMatches) {
        console.log(`      ✅ Found ${vcardMatches.length} contact(s)!`);

        // Extract and display first contact
        const firstVcard = text.match(/BEGIN:VCARD[^]*?END:VCARD/);
        if (firstVcard) {
          console.log(`\n      First contact preview:`);
          const lines = firstVcard[0].split('\n').slice(0, 10);
          lines.forEach(line => console.log(`        ${line}`));
        }
      } else {
        console.log(`      ⚠️  No contacts found`);
      }
    } else {
      const errorText = await response.text();
      console.log(`      ❌ Error: ${errorText.substring(0, 200)}`);
    }
  } catch (error) {
    console.log(`      ❌ Request failed: ${error.message}`);
  }
}

discoverAddressbooks();
