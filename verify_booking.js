const http = require('http');

function request(path, method = 'GET', data = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 3000,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json',
            },
        };

        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', (chunk) => body += chunk);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, body: JSON.parse(body) });
                } catch (e) {
                    resolve({ status: res.statusCode, body: body });
                }
            });
        });

        req.on('error', (e) => reject(e));

        if (data) {
            req.write(JSON.stringify(data));
        }
        req.end();
    });
}

(async () => {
    try {
        console.log('--- Starting Verification (Debug Mode) ---');

        // 1. Get tomorrow's date
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const dateStr = tomorrow.toISOString().split('T')[0];
        console.log(`Checking slots for: ${dateStr}`);

        // 2. Fetch slots
        console.log(`Sending GET request to /api/slots?date=${dateStr}`);
        const slotsRes = await request(`/api/slots?date=${dateStr}`);

        console.log('Slots Response Status:', slotsRes.status);
        console.log('Slots Response Body:', JSON.stringify(slotsRes.body, null, 2));

        if (slotsRes.status !== 200) {
            console.error('❌ Failed to fetch slots.');
            // If we fail here, we can't really proceed with booking safely, but let's see.
            return;
        }

        // Check if body is an array
        if (!Array.isArray(slotsRes.body)) {
            console.error('❌ Slots response body is not an array.');
            return;
        }

        const availableSlots = slotsRes.body.filter(s => !s.is_booked);
        if (availableSlots.length === 0) {
            console.log('⚠️ No available slots to test booking.');
            return;
        }

        const slotToBook = availableSlots[0];
        console.log(`Attempting to book slot ID: ${slotToBook.id} at ${slotToBook.slot_time}`);

        // 3. Book the slot
        const bookRes = await request('/api/slots/book', 'POST', { slot_id: slotToBook.id });
        console.log('Booking Response Status:', bookRes.status);
        console.log('Booking Response Body:', JSON.stringify(bookRes.body, null, 2));

        if (bookRes.status === 200 && bookRes.body.success) {
            console.log('✅ Booking successful!');
        } else {
            console.error('❌ Booking failed.');
        }

        // 4. Verify double booking prevention
        console.log('Attempting double booking...');
        const doubleBookRes = await request('/api/slots/book', 'POST', { slot_id: slotToBook.id });
        console.log('Double Booking Response Status:', doubleBookRes.status);
        console.log('Double Booking Response Body:', JSON.stringify(doubleBookRes.body, null, 2));

        if (doubleBookRes.status === 409) {
            console.log('✅ Double booking correctly prevented!');
        } else {
            console.error('❌ Double booking check failed.');
        }

    } catch (err) {
        console.error('Verification Error:', err);
    }
})();
