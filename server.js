require('dotenv').config();
const express = require('express');
const path = require('path');
const supabase = require('./supabase');

const app = express();
const PORT = process.env.PORT || 3005;
const PUBLIC_DIR = path.join(__dirname, 'public');

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logger Middleware
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

// ─── API Routes ───────────────────────────────────────────────────────────────

// GET /api/slots?date=YYYY-MM-DD
app.get('/api/slots', async (req, res) => {
    const { date } = req.query;
    if (!date) return res.status(400).json({ error: 'Date required' });

    // Filter by date (YYYY-MM-DD)
    // We expect slot_time to be timestamptz
    const { data, error } = await supabase
        .from('slots')
        .select('*')
        .gte('slot_time', `${date}T00:00:00Z`)
        .lte('slot_time', `${date}T23:59:59Z`)
        .order('slot_time', { ascending: true });

    if (error) {
        console.error('Supabase error:', error);
        return res.status(500).json({ error: error.message });
    }
    res.json(data);
});

// POST /api/slots/book
app.post('/api/slots/book', async (req, res) => {
    const { slot_id } = req.body;
    if (!slot_id) return res.status(400).json({ error: 'Slot ID required' });

    // In Supabase/Postgres, we can use an 'Update with condition'
    // but the JS client update doesn't natively return an error if 0 rows were updated based on condition
    // We can use RPC or a simple select-then-update (not atomic but better for basic demo)
    // For Atomicity, we'd use a postgres function. Let's try to do it in one shot:

    const { data, error } = await supabase
        .from('slots')
        .update({ is_booked: true })
        .eq('id', slot_id)
        .eq('is_booked', false)
        .select();

    if (error) {
        console.error('Supabase error:', error);
        return res.status(500).json({ error: error.message });
    }

    if (!data || data.length === 0) {
        return res.status(409).json({ error: 'Slot already booked or invalid' });
    }

    res.json({ success: true, message: 'Booking confirmed', slot: data[0] });
});

// ─── Frontend Routes ──────────────────────────────────────────────────────────

app.get('/', (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.get('/style.css', (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'style.css'));
});

app.get('/app.js', (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'app.js'));
});

// ─── Slot Seeding ─────────────────────────────────────────────────────────────

async function seedSlots() {
    const today = new Date();
    const slots = [];

    // Create slots for the next 7 days
    for (let i = 0; i < 7; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() + i);
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        const dateStr = `${y}-${m}-${d}`;

        for (let hour = 9; hour < 17; hour++) {
            slots.push({
                slot_time: `${dateStr}T${String(hour).padStart(2, '0')}:00:00Z`,
                is_booked: false
            });
        }
    }

    // Upsert slots (won't duplicate if slot_time is unique)
    const { error } = await supabase
        .from('slots')
        .upsert(slots, { onConflict: 'slot_time' });

    if (error) {
        console.error('Seeding error:', error.message);
    } else {
        console.log(`✅ Slots seeded/synced: ${slots.length} slots.`);
    }
}

// ─── Start Server ─────────────────────────────────────────────────────────────

app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
    console.log(`📁 Public Dir: ${PUBLIC_DIR}`);
    // Only seed once on start
    seedSlots();
});
