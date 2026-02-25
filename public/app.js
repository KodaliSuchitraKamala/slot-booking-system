document.addEventListener('DOMContentLoaded', () => {
    // ─── DOM References ───────────────────────────────────────────────
    const dateInput = document.getElementById('booking-date');
    const dateDisplay = document.getElementById('date-display');
    const slotsContainer = document.getElementById('slots-container');
    const statsBar = document.getElementById('stats-bar');
    const statAvailable = document.getElementById('stat-available');
    const statBooked = document.getElementById('stat-booked');
    const statTotal = document.getElementById('stat-total');
    const modalOverlay = document.getElementById('modal-overlay');
    const modalDate = document.getElementById('modal-date');
    const modalTime = document.getElementById('modal-time');
    const modalCancel = document.getElementById('modal-cancel');
    const modalConfirm = document.getElementById('modal-confirm');
    const toast = document.getElementById('toast');
    const toastIcon = document.getElementById('toast-icon');
    const toastMsg = document.getElementById('toast-msg');

    let pendingSlot = null; // { id, slot_time }

    // ─── Init ─────────────────────────────────────────────────────────
    const today = getLocalDateStr(new Date());
    dateInput.min = today;
    dateInput.value = today;
    updateDateDisplay(today);
    fetchSlots(today);

    // ─── Date Change ──────────────────────────────────────────────────
    dateInput.addEventListener('change', (e) => {
        updateDateDisplay(e.target.value);
        fetchSlots(e.target.value);
    });

    // ─── Modal Actions ────────────────────────────────────────────────
    modalCancel.addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) closeModal();
    });
    modalConfirm.addEventListener('click', confirmBooking);

    // Keyboard: Escape closes modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
    });

    // ─── Fetch Slots ──────────────────────────────────────────────────
    async function fetchSlots(date) {
        slotsContainer.innerHTML = `
            <div class="loading-state">
                <div class="spinner"></div>
                <span>Finding available times…</span>
            </div>`;
        statsBar.style.display = 'none';

        try {
            const res = await fetch(`/api/slots?date=${date}`);
            if (!res.ok) throw new Error('Server error');
            const slots = await res.json();
            renderSlots(slots);
        } catch {
            slotsContainer.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">⚠️</div>
                    <p>Could not load slots. Is the server running?</p>
                </div>`;
        }
    }

    // ─── Render Slots ─────────────────────────────────────────────────
    function renderSlots(slots) {
        slotsContainer.innerHTML = '';

        if (!slots.length) {
            slotsContainer.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">🗓️</div>
                    <p>No slots available for this date.</p>
                </div>`;
            return;
        }

        const available = slots.filter(s => !s.is_booked).length;
        const booked = slots.filter(s => s.is_booked).length;

        // Update stats
        statAvailable.textContent = available;
        statBooked.textContent = booked;
        statTotal.textContent = slots.length;
        statsBar.style.display = 'flex';

        slots.forEach((slot, i) => {
            const card = document.createElement('div');
            card.className = `slot-card${slot.is_booked ? ' slot-booked' : ''}`;
            card.style.animationDelay = `${i * 0.04}s`;

            const timeStr = formatTime(slot.slot_time);

            card.innerHTML = `
                <span class="slot-time">${timeStr}</span>
                <span class="slot-status">${slot.is_booked ? 'Booked' : 'Open'}</span>
            `;

            if (!slot.is_booked) {
                card.addEventListener('click', () => openModal(slot));
            }

            slotsContainer.appendChild(card);
        });
    }

    // ─── Modal ────────────────────────────────────────────────────────
    function openModal(slot) {
        pendingSlot = slot;
        // Handle both "YYYY-MM-DD HH:MM:SS" and ISO strings "YYYY-MM-DDTHH:MM:SSZ"
        const dateStr = slot.slot_time.includes('T')
            ? slot.slot_time.split('T')[0]
            : slot.slot_time.split(' ')[0];

        modalDate.textContent = formatDate(dateStr);
        modalTime.textContent = formatTime(slot.slot_time);
        modalConfirm.disabled = false;
        modalConfirm.innerHTML = `<span>Confirm Booking</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="5" y1="12" x2="19" y2="12"></line>
                <polyline points="12 5 19 12 12 19"></polyline>
            </svg>`;
        modalOverlay.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function closeModal() {
        modalOverlay.classList.remove('active');
        document.body.style.overflow = '';
        pendingSlot = null;
    }

    async function confirmBooking() {
        if (!pendingSlot) return;

        modalConfirm.disabled = true;
        modalConfirm.innerHTML = `<div class="spinner" style="width:16px;height:16px;border-width:2px;"></div><span>Booking…</span>`;

        try {
            const res = await fetch('/api/slots/book', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ slot_id: pendingSlot.id })
            });
            const data = await res.json();

            closeModal();

            if (res.ok && data.success) {
                showToast('✅', 'Booking Confirmed!', 'success');
            } else {
                showToast('❌', data.error || 'Slot already taken', 'error');
            }

            // Refresh slots
            fetchSlots(dateInput.value);

        } catch {
            closeModal();
            showToast('❌', 'Network error. Please try again.', 'error');
        }
    }

    // ─── Toast ────────────────────────────────────────────────────────
    let toastTimer;
    function showToast(icon, message, type) {
        clearTimeout(toastTimer);
        toastIcon.textContent = icon;
        toastMsg.textContent = message;
        toast.className = `toast show ${type}`;
        toastTimer = setTimeout(() => toast.classList.remove('show'), 3500);
    }

    // ─── Helpers ──────────────────────────────────────────────────────
    function getLocalDateStr(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    function formatTime(slotTime) {
        // slotTime can be "2026-02-19 09:00:00" or ISO "2026-02-18T09:00:00.000Z"
        const date = new Date(slotTime);
        if (isNaN(date.getTime())) {
            // Fallback for custom formats if Date constructor fails
            const timePart = slotTime.includes(' ') ? slotTime.split(' ')[1] : slotTime.split('T')[1];
            if (!timePart) return slotTime;
            const [h, m] = timePart.split(':').map(Number);
            const ampm = h >= 12 ? 'PM' : 'AM';
            const hour = h % 12 || 12;
            return `${hour}:${String(m).padStart(2, '0')} ${ampm}`;
        }

        return date.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
        });
    }

    function formatDate(dateStr) {
        // dateStr: "2026-02-19"
        const date = new Date(dateStr + 'T12:00:00'); // Use noon to avoid timezone issues
        return date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    }

    function updateDateDisplay(dateStr) {
        const today = getLocalDateStr(new Date());
        const tomorrow = getLocalDateStr(new Date(Date.now() + 86400000));
        if (dateStr === today) {
            dateDisplay.textContent = 'Today';
        } else if (dateStr === tomorrow) {
            dateDisplay.textContent = 'Tomorrow';
        } else {
            const [y, mo, d] = dateStr.split('-').map(Number);
            const date = new Date(y, mo - 1, d);
            dateDisplay.textContent = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        }
    }
});
