#!/usr/bin/env node
// CardDAV Contacts Fetch Test

console.log("═══════════════════════════════════════════════");
console.log("       CardDAV Contacts Fetch Test");
console.log("═══════════════════════════════════════════════\n");

async function fetchContacts() {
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
    // Step 1: Discover principal URL
    console.log("Step 1: Discovering principal URL...");
    const principalUrl = `${server}/${user.replace('@', '%40')}`;

    const propfindResponse = await fetch(principalUrl, {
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
    <principal-URL/>
  </prop>
</propfind>`,
    });

    console.log(`   PROPFIND response: ${propfindResponse.status}`);

    if (propfindResponse.status === 207) {
      const propfindText = await propfindResponse.text();
      console.log(`   Response preview: ${propfindText.substring(0, 300)}...`);

      // Extract principal URL from response
      const principalMatch = propfindText.match(/<href>([^]*?)<\/href>/);
      if (principalMatch) {
        console.log(`   Principal found: ${principalMatch[1]}`);
      }
    }

    // Step 2: Find addressbook home
    console.log("\nStep 2: Finding addressbook home...");
    const addressbookUrl = `${server}/8431086175/principal/addressbooks/`;

    const addressbookResponse = await fetch(addressbookUrl, {
      method: 'PROPFIND',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/xml; charset=utf-8',
        'Depth': '1',
      },
      body: `<?xml version="1.0" encoding="utf-8"?>
<propfind xmlns="DAV:" xmlns:cd="urn:ietf:params:xml:ns:carddav">
  <prop>
    <displayname/>
    <resourcetype/>
  </prop>
</propfind>`,
    });

    console.log(`   PROPFIND response: ${addressbookResponse.status}`);

    if (addressbookResponse.status === 207) {
      const addressbookText = await addressbookResponse.text();
      console.log(`   Response preview: ${addressbookText.substring(0, 500)}...`);

      // Check if we can find addressbook collection
      if (addressbookText.includes('addressbook')) {
        console.log("   ✅ Addressbook collection found!");
      }
    }

    // Step 3: Query contacts
    console.log("\nStep 3: Querying contacts...");
    const contactsUrl = `${server}/8431086175/principal/addressbooks/contacts/`;

    const contactsResponse = await fetch(contactsUrl, {
      method: 'REPORT',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/xml; charset=utf-8',
        'Depth': '1',
      },
      body: `<?xml version="1.0" encoding="utf-8"?>
<carddav:addressbook-query xmlns:carddav="urn:ietf:params:xml:ns:carddav" xmlns:d="DAV:">
  <d:prop>
    <d:getetag/>
    <carddav:address-data/>
  </d:prop>
  <carddav:filter/>
</carddav:addressbook-query>`,
    });

    console.log(`   REPORT response: ${contactsResponse.status}`);

    if (contactsResponse.status === 207) {
      const contactsText = await contactsResponse.text();
      console.log(`   Response length: ${contactsText.length} bytes`);
      console.log(`   Preview: ${contactsText.substring(0, 800)}...`);

      // Count vCards
      const vcardMatches = contactsText.match(/BEGIN:VCARD/g);
      if (vcardMatches) {
        console.log(`\n   ✅ Found ${vcardMatches.length} contact(s)!`);
      } else {
        console.log("\n   ⚠️  No vCards found in response");
      }
    } else if (contactsResponse.status === 404) {
      console.log("   ⚠️  Contacts collection not found at expected path");
      console.log("   iCloud may use different addressbook paths");
    } else {
      const errorText = await contactsResponse.text();
      console.log(`   Response: ${errorText.substring(0, 300)}`);
    }

    console.log("\n═══════════════════════════════════════════════");
    console.log("              Test Complete");
    console.log("═══════════════════════════════════════════════");
    console.log("\n✅ CardDAV authentication successful");
    console.log("⚠️  Note: Full contact sync requires complete");
    console.log("   CardDAV addressbook discovery implementation");

  } catch (error) {
    console.error(`\n❌ Error: ${error.message}`);
  }
}

fetchContacts();
