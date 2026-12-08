import { Appointment, Doctor, User } from "./models";
import { doctors as doctorFixtures } from "./fixtures/doctors";
import { pool } from "./database/connection";

export const store = {
  doctors: doctorFixtures,
  users: new Map<string, User>(),
  appointments: new Map<string, Appointment>(),
  activeTokens: new Set<string>(),
};

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
}

interface DoctorRow {
  id: string;
  name: string;
  specialty: Doctor["specialty"];
  qualifications: string;
  experience: number;
  rating: number;
  reviews: number;
  location: string;
  fee: number;
  photo: string;
  bio: string;
  available_days: string;
}

interface AppointmentRow {
  id: string;
  user_id: string;
  doctor_id: string;
  appointment_date: string;
  appointment_time: string;
  status: Appointment["status"];
  created_at: Date | string;
}

function mapUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
  };
}

function mapDoctor(row: DoctorRow): Doctor {
  return {
    id: row.id,
    name: row.name,
    specialty: row.specialty,
    qualifications: row.qualifications,
    experience: row.experience,
    rating: row.rating,
    reviews: row.reviews,
    location: row.location,
    fee: row.fee,
    photo: row.photo,
    bio: row.bio,
    availableDays: row.available_days,
  };
}

function mapAppointment(row: AppointmentRow): Appointment {
  return {
    id: row.id,
    userId: row.user_id,
    doctorId: row.doctor_id,
    date: row.appointment_date,
    time: row.appointment_time.slice(0, 5),
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export function resetStore(): void {
  store.users.clear();
  store.appointments.clear();
  store.activeTokens.clear();
}

export async function findUser(id: string): Promise<User | undefined> {
  if (!pool) return store.users.get(id);
  const result = await pool.query<UserRow>("SELECT * FROM app_users WHERE id = $1", [id]);
  return result.rows[0] ? mapUser(result.rows[0]) : undefined;
}

export async function findUserByEmail(email: string): Promise<User | undefined> {
  if (!pool) return [...store.users.values()].find((user) => user.email === email);
  const result = await pool.query<UserRow>("SELECT * FROM app_users WHERE email = $1", [email]);
  return result.rows[0] ? mapUser(result.rows[0]) : undefined;
}

export async function createUser(user: User): Promise<void> {
  if (!pool) {
    store.users.set(user.id, user);
    return;
  }
  await pool.query(
    "INSERT INTO app_users (id, name, email, password_hash) VALUES ($1, $2, $3, $4)",
    [user.id, user.name, user.email, user.passwordHash],
  );
}

export async function listAppointments(): Promise<Appointment[]> {
  if (!pool) return [...store.appointments.values()];
  const result = await pool.query<AppointmentRow>(
    `SELECT id, user_id, doctor_id, appointment_date::text AS appointment_date,
      appointment_time::text AS appointment_time, status, created_at
     FROM app_appointments`,
  );
  return result.rows.map(mapAppointment);
}

export async function findAppointment(id: string): Promise<Appointment | undefined> {
  if (!pool) return store.appointments.get(id);
  const result = await pool.query<AppointmentRow>(
    `SELECT id, user_id, doctor_id, appointment_date::text AS appointment_date,
      appointment_time::text AS appointment_time, status, created_at
     FROM app_appointments WHERE id = $1`,
    [id],
  );
  return result.rows[0] ? mapAppointment(result.rows[0]) : undefined;
}

export async function createAppointment(appointment: Appointment): Promise<void> {
  if (!pool) {
    store.appointments.set(appointment.id, appointment);
    return;
  }
  await pool.query(
    `INSERT INTO app_appointments
      (id, user_id, doctor_id, appointment_date, appointment_time, status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      appointment.id,
      appointment.userId,
      appointment.doctorId,
      appointment.date,
      appointment.time,
      appointment.status,
      appointment.createdAt,
    ],
  );
}

export async function updateAppointment(appointment: Appointment): Promise<boolean> {
  if (!pool) {
    const existing = store.appointments.get(appointment.id);
    if (!existing || existing.status !== "confirmed") return false;
    store.appointments.set(appointment.id, appointment);
    return true;
  }
  const result = await pool.query(
    "UPDATE app_appointments SET status = $1 WHERE id = $2 AND user_id = $3 AND status = 'confirmed'",
    [appointment.status, appointment.id, appointment.userId],
  );
  return result.rowCount === 1;
}

export async function listDoctors(): Promise<Doctor[]> {
  if (!pool) return store.doctors;
  const result = await pool.query<DoctorRow>("SELECT * FROM doctor_profiles ORDER BY name");
  return result.rows.map(mapDoctor);
}

export async function findDoctor(id: string): Promise<Doctor | undefined> {
  if (!pool) return store.doctors.find((doctor) => doctor.id === id);
  const result = await pool.query<DoctorRow>("SELECT * FROM doctor_profiles WHERE id = $1", [id]);
  return result.rows[0] ? mapDoctor(result.rows[0]) : undefined;
}
