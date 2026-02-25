// Verification for Supabase implementation
require('dotenv').config();
const http = require('http');
const supabase = require('./supabase');

const TEST_PORT = 3006; // Use a different port for verification server

// We'll require the app logic from server.js if it was exported,
// but for now, we'll just test the already running server on port 3005
// or recreate a minimal test server if we want it self-contained.

async function runTests() {
    console.log('Testing Supabase Integration...');

    // Check if table exists
    const { data: tableCheck, error: tableError } = await supabase
        .from('slots')
        .select('*')
        .limit(1);

    if (tableError && tableError.message.includes('not find the table')) {
        console.error('❌ ERROR: Table "slots" does not exist in Supabase!');
        console.error('Please run the SQL schema in your Supabase SQL Editor.');
        process.exit(1);
    }

    console.log('✅ Table "slots" exists.');

    // Test GET /api/slots
    // Note: This requires the server.js to be running on port 3005
    const dateStr = new Date().toISOString().split('T')[0];

    const req = (path) => new Promise((resolve) => {
        http.get(`http://localhost:3005${path}`, res => {
            let body = '';
            res.on('data', c => body += c);
            res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(body) }));
        }).on('error', e => resolve({ error: e }));
    });

    console.log(`Testing GET /api/slots for date ${dateStr}...`);
    const res = await req(`/api/slots?date=${dateStr}`);

    if (res.error) {
        console.error('❌ Could not connect to server. Is it running on port 3005?');
        process.exit(1);
    }

    if (res.status === 200 && Array.isArray(res.body)) {
        console.log(`✅ GET /api/slots passed. Found ${res.body.length} slots.`);
    } else {
        console.error('❌ GET /api/slots failed.', res.status, res.body);
    }

    // Test Booking
    const available = res.body.filter(s => !s.is_booked);
    if (available.length > 0) {
        const slot = available[0];
        console.log(`Testing booking for slot ID: ${slot.id}...`);

        const postData = JSON.stringify({ slot_id: slot.id });
        const postReq = new Promise((resolve) => {
            const r = http.request({
                hostname: 'localhost',
                port: 3005,
                path: '/api/slots/book',
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            }, res => {
                let body = '';
                res.on('data', c => body += c);
                res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(body) }));
            });
            r.on('error', e => resolve({ error: e }));
            r.write(postData);
            r.end();
        });

        const bRes = await postReq;
        if (bRes.status === 200 && bRes.body.success) {
            console.log('✅ Booking passed.');
        } else {
            console.error('❌ Booking failed.', bRes.status, bRes.body);
        }
    } else {
        console.log('⚠️ No available slots to test booking.');
    }
}

runTests().catch(console.error);
