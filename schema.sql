-- Appointment Slot Booking System Schema (Supabase/PostgreSQL)
-- Table to store time slots and their booking status
CREATE TABLE IF NOT EXISTS slots (
    id int8 PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    slot_time timestamptz UNIQUE NOT NULL,
    is_booked boolean DEFAULT false
);
-- Index for faster lookup by date/time
CREATE INDEX IF NOT EXISTS idx_slot_time ON slots(slot_time);