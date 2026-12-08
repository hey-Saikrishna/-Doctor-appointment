import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "./app";
import { appointmentTimeIsFuture } from "./routes";
import { resetStore } from "./store";

const app = createApp();
const password = "StrongPass123!";
let tokenOne = "";
let tokenTwo = "";

async function signup(name: string, email: string): Promise<string> {
  const response = await request(app).post("/api/auth/signup").send({ name, email, password });
  expect(response.status).toBe(201);
  return response.body.token as string;
}

beforeEach(async () => {
  resetStore();
  tokenOne = await signup("Alex Patient", "alex@example.com");
  tokenTwo = await signup("Sam Patient", "sam@example.com");
});

describe("health checks", () => {
  it("returns a healthy response at the API root", async () => {
    await request(app).get("/").expect(200, { status: "ok" });
  });
});

describe("authentication and authorization", () => {
  it("hashes passwords, signs in, and revokes a session on logout", async () => {
    const login = await request(app).post("/api/auth/login").send({ email: "alex@example.com", password });
    expect(login.status).toBe(200);
    expect(login.body.user.email).toBe("alex@example.com");

    const rawPassword = [...(await import("./store")).store.users.values()][0].passwordHash;
    expect(rawPassword).not.toBe(password);

    await request(app).post("/api/auth/logout").set("Authorization", `Bearer ${login.body.token}`).expect(204);
    await request(app).get("/api/auth/me").set("Authorization", `Bearer ${login.body.token}`).expect(401);
  });

  it("rejects invalid credentials and protects appointment routes", async () => {
    await request(app).post("/api/auth/login").send({ email: "alex@example.com", password: "wrongpass" }).expect(401);
    await request(app).get("/api/appointments").expect(401);
    await request(app).get("/api/auth/me").set("Authorization", "Bearer invalid").expect(401);
  });
});

describe("doctor directory", () => {
  it("lists doctors, filters by specialty, and returns a doctor profile", async () => {
    const allDoctors = await request(app).get("/api/doctors").expect(200);
    expect(allDoctors.body.doctors).toHaveLength(6);

    const cardiologists = await request(app).get("/api/doctors?specialty=Cardiology").expect(200);
    expect(cardiologists.body.doctors).toHaveLength(1);
    expect(cardiologists.body.doctors[0].id).toBe("dr-james-wilson");

    const profile = await request(app).get("/api/doctors/dr-james-wilson").expect(200);
    expect(profile.body.doctor.name).toBe("Dr. James Wilson");
  });
});

describe("appointment ownership, validation, and conflicts", () => {
  const futureDate = () => {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + 2);
    return date.toISOString().slice(0, 10);
  };

  it("allows only the owner to cancel an appointment", async () => {
    const created = await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${tokenOne}`)
      .send({ doctorId: "dr-maya-shah", date: futureDate(), time: "09:00" })
      .expect(201);

    await request(app)
      .delete(`/api/appointments/${created.body.appointment.id}`)
      .set("Authorization", `Bearer ${tokenTwo}`)
      .expect(404);
    await request(app)
      .delete(`/api/appointments/${created.body.appointment.id}`)
      .set("Authorization", `Bearer ${tokenOne}`)
      .expect(200);
  });

  it("validates booking date/time and rejects duplicate bookings", async () => {
    await request(app)
      .post("/api/appointments")
      .set("Authorization", `Bearer ${tokenOne}`)
      .send({ doctorId: "dr-maya-shah", date: "not-a-date", time: "25:90" })
      .expect(400);

    const booking = { doctorId: "dr-maya-shah", date: futureDate(), time: "09:30" };
    await request(app).post("/api/appointments").set("Authorization", `Bearer ${tokenOne}`).send(booking).expect(201);
    await request(app).post("/api/appointments").set("Authorization", `Bearer ${tokenTwo}`).send(booking).expect(409);

    const ownAppointments = await request(app).get("/api/appointments").set("Authorization", `Bearer ${tokenOne}`);
    const otherAppointments = await request(app).get("/api/appointments").set("Authorization", `Bearer ${tokenTwo}`);
    expect(ownAppointments.body.appointments).toHaveLength(1);
    expect(ownAppointments.body.appointments[0].date).toBe(booking.date);
    expect(otherAppointments.body.appointments).toHaveLength(0);
  });

  it("rejects appointment times that have already passed today", () => {
    const now = new Date("2030-04-12T12:00:00.000Z");
    expect(appointmentTimeIsFuture("2030-04-12", "09:00", now)).toBe(false);
    expect(appointmentTimeIsFuture("2030-04-12", "13:00", now)).toBe(true);
    expect(appointmentTimeIsFuture("2030-04-13", "09:00", now)).toBe(true);
  });
});
