import { Pool } from "pg";
import { doctors } from "../fixtures/doctors";

const connectionString = process.env.DATABASE_URL;

export const pool = connectionString
  ? new Pool({ connectionString, enableChannelBinding: true })
  : undefined;

export async function initializeDatabase(): Promise<void> {
  if (!pool) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS doctor_profiles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      specialty TEXT NOT NULL,
      qualifications TEXT NOT NULL,
      experience INTEGER NOT NULL,
      rating DOUBLE PRECISION NOT NULL,
      reviews INTEGER NOT NULL,
      location TEXT NOT NULL,
      fee INTEGER NOT NULL,
      photo TEXT NOT NULL,
      bio TEXT NOT NULL,
      available_days TEXT NOT NULL
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_users (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_appointments (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES app_users(id),
      doctor_id TEXT NOT NULL,
      appointment_date DATE NOT NULL,
      appointment_time TIME NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('confirmed', 'cancelled')),
      created_at TIMESTAMPTZ NOT NULL
    )
  `);
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS app_appointments_active_slot_unique
      ON app_appointments (doctor_id, appointment_date, appointment_time)
      WHERE status = 'confirmed'
  `);

  for (const doctor of doctors) {
    await pool.query(
      `INSERT INTO doctor_profiles
        (id, name, specialty, qualifications, experience, rating, reviews, location, fee, photo, bio, available_days)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         specialty = EXCLUDED.specialty,
         qualifications = EXCLUDED.qualifications,
         experience = EXCLUDED.experience,
         rating = EXCLUDED.rating,
         reviews = EXCLUDED.reviews,
         location = EXCLUDED.location,
         fee = EXCLUDED.fee,
         photo = EXCLUDED.photo,
         bio = EXCLUDED.bio,
         available_days = EXCLUDED.available_days`,
      [
        doctor.id,
        doctor.name,
        doctor.specialty,
        doctor.qualifications,
        doctor.experience,
        doctor.rating,
        doctor.reviews,
        doctor.location,
        doctor.fee,
        doctor.photo,
        doctor.bio,
        doctor.availableDays,
      ],
    );
  }
}
