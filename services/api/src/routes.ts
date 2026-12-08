import { randomUUID } from "node:crypto";
import { NextFunction, Request, RequestHandler, Response, Router } from "express";
import { z } from "zod";
import { createToken, hashPassword, requireAuth, verifyPassword } from "./auth";
import {
  createAppointment,
  createUser,
  findAppointment,
  findDoctor,
  findUserByEmail,
  listAppointments,
  listDoctors,
  store,
  updateAppointment,
} from "./store";
import { specialties } from "./models";

export const router = Router();

function asyncRoute(
  handler: (req: Request, res: Response) => Promise<unknown>,
): RequestHandler {
  return (req, res, next: NextFunction) => {
    void handler(req, res).catch(next);
  };
}

const signupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(72),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(72),
});

const bookingSchema = z.object({
  doctorId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
});

function validationMessage(error: z.ZodError): string {
  return error.issues[0]?.message || "Please check the information and try again.";
}

router.get("/health", (_req, res) => res.json({ status: "ok" }));

router.post("/auth/signup", asyncRoute(async (req, res) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: validationMessage(parsed.error) });
  if (await findUserByEmail(parsed.data.email)) {
    return res.status(409).json({ error: "An account with this email already exists." });
  }
  const user = {
    id: randomUUID(),
    name: parsed.data.name,
    email: parsed.data.email,
    passwordHash: await hashPassword(parsed.data.password),
  };
  try {
    await createUser(user);
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      return res.status(409).json({ error: "An account with this email already exists." });
    }
    throw error;
  }
  const token = createToken(user);
  return res.status(201).json({
    token,
    user: { id: user.id, name: user.name, email: user.email },
  });
}));

router.post("/auth/login", asyncRoute(async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: validationMessage(parsed.error) });
  const user = await findUserByEmail(parsed.data.email);
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return res.status(401).json({ error: "Email or password is incorrect." });
  }
  const token = createToken(user);
  return res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
}));

router.post("/auth/logout", requireAuth, (req, res) => {
  if (req.authToken) store.activeTokens.delete(req.authToken);
  return res.status(204).end();
});

router.get("/auth/me", requireAuth, (req, res) => res.json({ user: req.user }));

router.get("/doctors", asyncRoute(async (req, res) => {
  const specialty = typeof req.query.specialty === "string" ? req.query.specialty : "";
  const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";
  if (specialty && !specialties.includes(specialty as (typeof specialties)[number])) {
    return res.status(400).json({ error: "Choose a listed specialty." });
  }
  const results = (await listDoctors()).filter((doctor) => {
    const matchesSpecialty = !specialty || doctor.specialty === specialty;
    const matchesSearch =
      !search ||
      `${doctor.name} ${doctor.specialty} ${doctor.qualifications}`.toLowerCase().includes(search);
    return matchesSpecialty && matchesSearch;
  });
  return res.json({ doctors: results });
}));

router.get("/doctors/:id", asyncRoute(async (req, res) => {
  const doctor = await findDoctor(req.params.id);
  return doctor ? res.json({ doctor }) : res.status(404).json({ error: "Doctor not found." });
}));

const availableTimes = ["09:00", "09:30", "10:00", "10:30", "11:00", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30"];

function validFutureDate(date: string): boolean {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return false;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  return parsed >= today && parsed <= new Date(today.getTime() + 60 * 86400000);
}

export function appointmentTimeIsFuture(date: string, time: string, now = new Date()): boolean {
  const appointmentTime = new Date(`${date}T${time}:00.000Z`);
  return !Number.isNaN(appointmentTime.getTime()) && appointmentTime.getTime() > now.getTime();
}

router.get("/doctors/:id/slots", asyncRoute(async (req, res) => {
  if (!(await findDoctor(req.params.id))) return res.status(404).json({ error: "Doctor not found." });
  const date = typeof req.query.date === "string" ? req.query.date : "";
  if (!validFutureDate(date)) {
    return res.status(400).json({ error: "Choose a valid date from today through the next 60 days." });
  }
  const booked = new Set(
    (await listAppointments())
      .filter((appointment) => appointment.doctorId === req.params.id && appointment.date === date && appointment.status === "confirmed")
      .map((appointment) => appointment.time),
  );
  return res.json({
    date,
    slots: availableTimes.filter((time) => !booked.has(time) && appointmentTimeIsFuture(date, time)),
  });
}));

router.get("/appointments", requireAuth, asyncRoute(async (req, res) => {
  const doctors = new Map((await listDoctors()).map((doctor) => [doctor.id, doctor]));
  const appointments = (await listAppointments())
    .filter((appointment) => appointment.userId === req.user?.id)
    .map((appointment) => ({ ...appointment, doctor: doctors.get(appointment.doctorId) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  return res.json({ appointments });
}));

router.post("/appointments", requireAuth, asyncRoute(async (req, res) => {
  const parsed = bookingSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: validationMessage(parsed.error) });
  const { doctorId, date, time } = parsed.data;
  const doctor = await findDoctor(doctorId);
  if (!doctor) return res.status(404).json({ error: "Doctor not found." });
  if (!validFutureDate(date)) return res.status(400).json({ error: "Choose a valid date from today through the next 60 days." });
  if (!availableTimes.includes(time)) return res.status(400).json({ error: "Choose one of the available appointment times." });
  if (!appointmentTimeIsFuture(date, time)) return res.status(400).json({ error: "Choose an appointment time that has not passed." });

  const collision = (await listAppointments()).some(
    (appointment) =>
      appointment.doctorId === doctorId &&
      appointment.date === date &&
      appointment.time === time &&
      appointment.status === "confirmed",
  );
  if (collision) return res.status(409).json({ error: "That time was just booked. Please choose another slot." });

  const appointment = {
    id: randomUUID(),
    userId: req.user!.id,
    doctorId,
    date,
    time,
    status: "confirmed" as const,
    createdAt: new Date().toISOString(),
  };
  try {
    await createAppointment(appointment);
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      return res.status(409).json({ error: "That time was just booked. Please choose another slot." });
    }
    throw error;
  }
  return res.status(201).json({ appointment: { ...appointment, doctor } });
}));

router.delete("/appointments/:id", requireAuth, asyncRoute(async (req, res) => {
  const appointment = await findAppointment(String(req.params.id));
  if (!appointment || appointment.userId !== req.user?.id) {
    return res.status(404).json({ error: "Appointment not found." });
  }
  if (appointment.status === "cancelled") return res.status(409).json({ error: "This appointment is already cancelled." });
  const cancelled = { ...appointment, status: "cancelled" as const };
  if (!(await updateAppointment(cancelled))) {
    return res.status(409).json({ error: "This appointment is already cancelled." });
  }
  return res.json({ appointment: cancelled });
}));
