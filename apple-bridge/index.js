#!/usr/bin/env node
/**
 * Apple Bridge - macOS Agent for Calendar, Reminders, and Contacts
 *
 * This agent runs locally on macOS and provides HTTP endpoints to access:
 * - Apple Calendar (via EventKit / AppleScript)
 * - Apple Reminders (via EventKit / AppleScript)
 * - Apple Contacts (optional, CardDAV recommended)
 *
 * Usage: node index.js [--port 3456]
 */

const http = require('http');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

const PORT = process.argv.includes('--port')
  ? parseInt(process.argv[process.argv.indexOf('--port') + 1]) || 3456
  : 3456;

const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3000',
];

// Logger
function log(level, message, data) {
  const timestamp = new Date().toISOString();
  const logEntry = { timestamp, level, message, data };
  console.log(JSON.stringify(logEntry));
}

// AppleScript executor
async function runAppleScript(script) {
  const fs = require('fs');
  const path = require('path');
  const os = require('os');

  // Create temporary file for the script
  const tmpFile = path.join(os.tmpdir(), `apple-bridge-${Date.now()}.scpt`);

  try {
    // Write script to file
    fs.writeFileSync(tmpFile, script, 'utf8');

    // Execute the script file
    const { stdout, stderr } = await execPromise(`osascript "${tmpFile}"`);
    if (stderr) {
      log('warn', 'AppleScript stderr', { stderr });
    }
    return { success: true, output: stdout.trim() };
  } catch (error) {
    log('error', 'AppleScript execution failed', { error: error.message, stderr: error.stderr });
    return { success: false, error: error.message, stderr: error.stderr };
  } finally {
    // Clean up temp file
    try {
      fs.unlinkSync(tmpFile);
    } catch (e) {
      // Ignore cleanup errors
    }
  }
}

// Get Calendar events using AppleScript
async function getCalendarEvents(since = new Date(), limit = 100) {
  // First, ensure Calendar is running - try multiple methods
  try {
    // Method 1: Use open command
    await execPromise('open -g -a Calendar');
    await new Promise(resolve => setTimeout(resolve, 3000));
  } catch (e) {
    // Method 2: Use AppleScript
    await runAppleScript(`tell application "Calendar" to launch`);
    await new Promise(resolve => setTimeout(resolve, 3000));
  }

  // AppleScript that returns TSV format - with better error handling
  const simpleScript = `try
	tell application "Calendar"
		if not running then
			return "ERROR:Calendar not running"
		end if
		set output to ""
		set startDate to (current date) - 14 * days
		set endDate to (current date) + 30 * days

		repeat with cal in calendars
			try
				set calEvents to (every event of cal whose start date >= startDate and start date <= endDate)
				repeat with evt in calEvents
					try
						set evtUid to uid of evt
						set evtSummary to summary of evt
						set evtStart to start date of evt
						set evtEnd to end date of evt
						set calTitle to title of cal
						set evtAllDay to allday event of evt
						set evtLocation to location of evt
						set output to output & evtUid & "\t" & evtSummary & "\t" & evtStart & "\t" & evtEnd & "\t" & calTitle & "\t" & evtAllDay & "\t" & evtLocation & return
					end try
				end repeat
			end try
		end repeat
		return output
	end tell
on error errMsg
	return "ERROR:" & errMsg
end try`;

  const result = await runAppleScript(simpleScript);

  if (!result.success) {
    // Check if Calendar app needs permissions
    if (result.error?.includes('not allowed')) {
      return {
        error: 'Calendar permissions not granted',
        instructions: 'Go to System Preferences > Security & Privacy > Privacy > Calendar and enable your terminal app'
      };
    }
    return { error: result.error };
  }

  // Parse TSV output
  const lines = result.output.split('\n').filter(line => line.trim());
  const events = lines.map(line => {
    const parts = line.split('\t');
    return {
      id: parts[0] || '',
      title: parts[1] || '',
      startDate: parts[2] || '',
      endDate: parts[3] || '',
      calendar: parts[4] || '',
      allDay: parts[5] === 'true',
      location: parts[6] || '',
    };
  });

  return { events: events.slice(0, limit), total: events.length };
}

// Get Reminders using AppleScript
async function getReminders(completed = false, limit = 100) {
  // First, ensure Reminders is running
  await runAppleScript(`tell application "Reminders" to activate`);
  await new Promise(resolve => setTimeout(resolve, 1000)); // Wait for app to launch

  // Build conditional based on completed parameter
  const conditional = completed ? '' : 'if not isCompleted then';
  const endIf = completed ? '' : 'end if';

  const script = `tell application "Reminders"
  set output to ""

  repeat with reminderList in lists
    set listName to name of reminderList

    repeat with aReminder in reminders of reminderList
      set isCompleted to completed of aReminder
      ${conditional}
        set reminderId to id of aReminder
        set reminderName to name of aReminder
        try
          set reminderNotes to notes of aReminder
        on error
          set reminderNotes to ""
        end try
        try
          set reminderDue to due date of aReminder
        on error
          set reminderDue to ""
        end try
        try
          set reminderPrio to priority of aReminder
        on error
          set reminderPrio to 0
        end try
        set output to output & reminderId & "\t" & reminderName & "\t" & reminderNotes & "\t" & reminderDue & "\t" & listName & "\t" & isCompleted & "\t" & reminderPrio & return
      ${endIf}
    end repeat
  end repeat

  return output
end tell`;

  const result = await runAppleScript(script);

  if (!result.success) {
    if (result.error?.includes('not allowed')) {
      return {
        error: 'Reminders permissions not granted',
        instructions: 'Go to System Preferences > Security & Privacy > Privacy > Reminders and enable your terminal app'
      };
    }
    return { error: result.error };
  }

  // Parse TSV output
  const lines = result.output.split('\n').filter(line => line.trim());
  const reminders = lines.map(line => {
    const parts = line.split('\t');
    return {
      id: parts[0] || '',
      title: parts[1] || '',
      notes: parts[2] || '',
      dueDate: parts[3] || null,
      list: parts[4] || '',
      completed: parts[5] === 'true',
      priority: parseInt(parts[6]) || 0,
    };
  });

  return { reminders: reminders.slice(0, limit), total: reminders.length };
}

// Health check
async function healthCheck() {
  const checks = {
    calendar: false,
    reminders: false,
    timestamp: new Date().toISOString(),
  };

  // Test Calendar access
  const calendarTest = await runAppleScript(`tell application "Calendar"
  if not running then launch
  return "OK"
end tell`);
  checks.calendar = calendarTest.success && calendarTest.output === 'OK';

  // Test Reminders access
  const remindersTest = await runAppleScript(`tell application "Reminders"
  if not running then launch
  return "OK"
end tell`);
  checks.reminders = remindersTest.success && remindersTest.output === 'OK';

  return checks;
}

// HTTP Server
const server = http.createServer(async (req, res) => {
  // CORS headers
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  log('info', 'Request received', { method: req.method, path: pathname });

  // Health check endpoint
  if (pathname === '/health' || pathname === '/') {
    const health = await healthCheck();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'ok',
      service: 'apple-bridge',
      version: '1.0.0',
      health,
    }, null, 2));
    return;
  }

  // Calendar events endpoint
  if (pathname === '/events') {
    const since = url.searchParams.get('since');
    const limit = parseInt(url.searchParams.get('limit')) || 100;

    const events = await getCalendarEvents(since ? new Date(since) : new Date(), limit);

    res.writeHead(events.error ? 500 : 200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(events, null, 2));
    return;
  }

  // Reminders endpoint
  if (pathname === '/reminders') {
    const completed = url.searchParams.get('completed') === 'true';
    const limit = parseInt(url.searchParams.get('limit')) || 100;

    const reminders = await getReminders(completed, limit);

    res.writeHead(reminders.error ? 500 : 200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(reminders, null, 2));
    return;
  }

  // 404
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found', available: ['/health', '/events', '/reminders'] }));
});

// Start server
server.listen(PORT, () => {
  log('info', `Apple Bridge started`, { port: PORT, pid: process.pid });
  console.log(`
╔════════════════════════════════════════════════╗
║                                                ║
║        🍎 Apple Bridge Agent v1.0.0            ║
║                                                ║
║   Local macOS proxy for Calendar & Reminders    ║
║                                                ║
╚════════════════════════════════════════════════╝

📡 Server running on http://localhost:${PORT}

Available endpoints:
  GET http://localhost:${PORT}/health    - Health check
  GET http://localhost:${PORT}/events    - Calendar events
  GET http://localhost:${PORT}/reminders - Reminders

🔒 Permissions required:
   System Preferences > Security & Privacy > Privacy
   - Calendar   (for /events)
   - Reminders  (for /reminders)

Press Ctrl+C to stop
  `);

  // Initial permission check
  setTimeout(async () => {
    const health = await healthCheck();
    if (!health.calendar || !health.reminders) {
      console.log('\n⚠️  Warning: Some permissions not granted');
      if (!health.calendar) console.log('   - Calendar access: DENIED');
      if (!health.reminders) console.log('   - Reminders access: DENIED');
      console.log('\n   Grant permissions in System Preferences > Security & Privacy > Privacy\n');
    } else {
      console.log('✅ All permissions granted!\n');
    }
  }, 2000);
});

// Graceful shutdown
process.on('SIGINT', () => {
  log('info', 'Shutting down...');
  server.close(() => {
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  log('info', 'Shutting down...');
  server.close(() => {
    process.exit(0);
  });
});
