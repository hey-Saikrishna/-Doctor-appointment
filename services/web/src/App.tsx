import {
  ArrowDown, ArrowRight, ArrowUpRight, CalendarDays, Check, Clock3,
  HeartPulse, MapPin, Menu, Search, ShieldCheck, Star, X,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { api, session } from "./api";
import { Appointment, Doctor, Specialty, User } from "./types";

const specialties: Specialty[] = [
  "General Medicine",
  "Cardiology",
  "Dermatology",
  "Pediatrics",
  "Orthopedics",
];
const specialtyIcons: Record<Specialty, string> = {
  "General Medicine": "✳",
  Cardiology: "♡",
  Dermatology: "◉",
  Pediatrics: "⌂",
  Orthopedics: "⌁",
};

function futureDate(offset = 1): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function formattedDate(value: string): string {
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "short", month: "short", day: "numeric",
  });
}

function App() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [activeSpecialty, setActiveSpecialty] = useState("");
  const [search, setSearch] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [bookingDoctor, setBookingDoctor] = useState<Doctor | null>(null);
  const [confirmedAppointment, setConfirmedAppointment] = useState<Appointment | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [loadingDoctors, setLoadingDoctors] = useState(true);

  async function loadDoctors() {
    setLoadingDoctors(true);
    try {
      const result = await api.doctors(activeSpecialty, search);
      setDoctors(result.doctors);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load doctors.");
    } finally {
      setLoadingDoctors(false);
    }
  }

  async function loadAppointments() {
    if (!session.getToken()) {
      setAppointments([]);
      return;
    }
    try {
      const result = await api.appointments();
      setAppointments(result.appointments);
    } catch (reason) {
      setAppointments([]);
      if (!session.getToken()) setUser(null);
      setError(reason instanceof Error ? reason.message : "Unable to load appointments.");
    }
  }

  useEffect(() => { void loadDoctors(); }, [activeSpecialty, search]);
  useEffect(() => {
    const token = session.getToken();
    if (!token) return;
    void api.me().then((result) => setUser(result.user)).catch((reason) => {
      if (!session.getToken()) return;
      setError(reason instanceof Error ? reason.message : "Unable to restore your session.");
    });
  }, []);
  useEffect(() => { if (user) void loadAppointments(); }, [user]);

  const upcomingAppointments = useMemo(
    () => appointments.filter((appointment) => appointment.status === "confirmed"),
    [appointments],
  );

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError("");
    try {
      const result = authMode === "signup"
        ? await api.signup(String(data.get("name")), String(data.get("email")), String(data.get("password")))
        : await api.login(String(data.get("email")), String(data.get("password")));
      session.setToken(result.token);
      setUser(result.user);
      setAuthOpen(false);
      setNotice(`Welcome${authMode === "signup" ? " to Carely" : " back"}, ${result.user.name.split(" ")[0]}.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign in.");
    }
  }

  async function logout() {
    try { await api.logout(); } catch { /* Local sign-out still clears this browser session. */ }
    session.clear();
    setUser(null);
    setAppointments([]);
    setNotice("You have been signed out.");
  }

  async function cancelAppointment(id: string) {
    try {
      await api.cancel(id);
      await loadAppointments();
      setNotice("Your appointment has been cancelled.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not cancel appointment.");
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Carely home">
          <span className="brand-mark"><HeartPulse size={21} strokeWidth={2.5} /></span>
          <span>carely<span className="brand-dot">.</span></span>
        </a>
        <button className="mobile-menu" aria-label="Toggle navigation" onClick={() => setMobileMenu(!mobileMenu)}>
          {mobileMenu ? <X size={21} /> : <Menu size={21} />}
        </button>
        <nav className={mobileMenu ? "nav-links nav-open" : "nav-links"} aria-label="Main navigation">
          <a href="#doctors" onClick={() => setMobileMenu(false)}>Find a doctor</a>
          <a href="#how-it-works" onClick={() => setMobileMenu(false)}>How it works</a>
          {user && <a href="#appointments" onClick={() => setMobileMenu(false)}>My appointments</a>}
        </nav>
        <div className="header-actions">
          {user ? (
            <>
              <span className="welcome-name">Hi, {user.name.split(" ")[0]}</span>
              <button className="button button-outline button-small" onClick={() => void logout()}>Sign out</button>
            </>
          ) : (
            <>
              <button className="button button-quiet button-small" onClick={() => { setAuthMode("login"); setAuthOpen(true); }}>Log in</button>
              <button className="button button-primary button-small" onClick={() => { setAuthMode("signup"); setAuthOpen(true); }}>Create account <ArrowUpRight size={15} /></button>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> YOUR HEALTH, YOUR WAY</div>
            <h1>Good care<br />starts <span>right here.</span></h1>
            <p className="hero-description">Thoughtful healthcare, made a little easier. Find a doctor you trust and book a time that works for you.</p>
            <div className="hero-buttons">
              <a className="button button-primary button-large" href="#doctors">Book an Appointment <ArrowRight size={17} /></a>
              <a className="text-link" href="#how-it-works">How it works <ArrowDown size={15} /></a>
            </div>
            <div className="social-proof">
              <div className="proof-avatars" aria-hidden="true">
                <span>JM</span><span>SK</span><span>AL</span><span>+</span>
              </div>
              <div><strong>Care that feels personal</strong><small>Trusted by your neighbors</small></div>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-photo-wrap">
              <img src="https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=1000&q=90" alt="A friendly doctor ready to help" />
              <div className="photo-caption"><span className="caption-icon"><HeartPulse size={17} /></span><span><strong>Care you can count on</strong><small>Expertise meets empathy</small></span><span className="caption-check"><Check size={15} /></span></div>
            </div>
            <div className="floating-note"><span className="note-icon"><CalendarDays size={18} /></span><span><strong>Appointments, simplified</strong><small>Book in just a few clicks</small></span></div>
            <div className="decorative-star star-one">✳</div>
            <div className="decorative-star star-two">✦</div>
          </div>
          <div className="hero-bottom-note"><span>01</span> A calmer way to care <span className="note-line" /></div>
        </section>

        <section className="trust-strip" aria-label="Carely benefits">
          <div><span className="trust-icon"><ShieldCheck size={20} /></span><span><strong>Care you can trust</strong><small>Qualified, reviewed professionals</small></span></div>
          <div><span className="trust-icon"><Clock3 size={20} /></span><span><strong>On your schedule</strong><small>Find a time that works for you</small></span></div>
          <div><span className="trust-icon"><HeartPulse size={20} /></span><span><strong>Here for your health</strong><small>Care that puts you first</small></span></div>
        </section>

        <section className="directory section-wrap" id="doctors">
          <div className="section-heading">
            <div><div className="eyebrow"><span className="eyebrow-dot" /> FIND YOUR PERSON</div><h2>Meet your care team<span>.</span></h2></div>
            <p>Good health is a team effort. Meet caring professionals who are here to listen, support, and help you feel your best.</p>
          </div>
          <div className="directory-controls">
            <div className="specialty-scroll" aria-label="Filter doctors by specialty">
              <button className={!activeSpecialty ? "specialty-chip selected" : "specialty-chip"} onClick={() => setActiveSpecialty("")}>All doctors</button>
              {specialties.map((specialty) => (
                <button key={specialty} className={activeSpecialty === specialty ? "specialty-chip selected" : "specialty-chip"} onClick={() => setActiveSpecialty(activeSpecialty === specialty ? "" : specialty)}>
                  <span>{specialtyIcons[specialty]}</span>{specialty}
                </button>
              ))}
            </div>
            <label className="search-field">
              <Search size={17} />
              <input aria-label="Search doctors" placeholder="Search by name or specialty" value={search} onChange={(event) => setSearch(event.target.value)} />
              <kbd>/</kbd>
            </label>
          </div>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          {loadingDoctors ? <div className="empty-state">Finding your care team…</div> : doctors.length ? (
            <div className="doctor-grid">
              {doctors.map((doctor) => (
                <DoctorCard key={doctor.id} doctor={doctor} onBook={() => {
                  if (!user) { setAuthMode("login"); setAuthOpen(true); return; }
                  setBookingDoctor(doctor);
                }} />
              ))}
            </div>
          ) : <div className="empty-state">No doctors match that search. Try another name or specialty.</div>}
        </section>

        <section className="how-section" id="how-it-works">
          <div className="how-inner">
            <div className="how-intro">
              <div className="eyebrow eyebrow-light"><span className="eyebrow-dot" /> SIMPLE BY DESIGN</div>
              <h2>Healthcare that<br />fits <em>real life.</em></h2>
              <p>Less time figuring it out, more time feeling good. Your next step is closer than you think.</p>
              <a href="#doctors" className="button button-white">Let's get started <ArrowRight size={16} /></a>
            </div>
            <div className="steps-list">
              <div className="step-item"><span className="step-number">01</span><span className="step-symbol"><Search size={20} /></span><span><strong>Find your fit</strong><small>Browse caring professionals by specialty and see who feels right.</small></span></div>
              <div className="step-item"><span className="step-number">02</span><span className="step-symbol"><CalendarDays size={20} /></span><span><strong>Choose your time</strong><small>Pick an open appointment that works around your day.</small></span></div>
              <div className="step-item"><span className="step-number">03</span><span className="step-symbol"><HeartPulse size={20} /></span><span><strong>Feel taken care of</strong><small>Show up knowing you're in good, thoughtful hands.</small></span></div>
            </div>
            <div className="how-decoration">care<span>.</span></div>
          </div>
        </section>

        {user && (
          <section className="appointments-section section-wrap" id="appointments">
            <div className="section-heading appointment-heading">
              <div><div className="eyebrow"><span className="eyebrow-dot" /> YOUR CARE, ALL IN ONE PLACE</div><h2>Upcoming visits<span>.</span></h2></div>
              <span className="appointment-count">{upcomingAppointments.length} {upcomingAppointments.length === 1 ? "appointment" : "appointments"}</span>
            </div>
            {upcomingAppointments.length ? <div className="appointment-list">
              {upcomingAppointments.map((appointment) => (
                <article className="appointment-card" key={appointment.id}>
                  <img src={appointment.doctor.photo} alt="" />
                  <div className="appointment-doctor"><span className="appointment-specialty">{appointment.doctor.specialty}</span><strong>{appointment.doctor.name}</strong><small><MapPin size={13} />{appointment.doctor.location}</small></div>
                  <div className="appointment-date"><CalendarDays size={16} /><span><strong>{formattedDate(appointment.date)}</strong><small>{appointment.time}</small></span></div>
                  <button className="cancel-button" onClick={() => void cancelAppointment(appointment.id)}>Cancel</button>
                </article>
              ))}
            </div> : <div className="empty-state appointment-empty">No upcoming visits yet. When you're ready, find a doctor above.</div>}
          </section>
        )}

        <section className="bottom-cta">
          <div className="cta-flower">✳</div>
          <div><span className="eyebrow"><span className="eyebrow-dot" /> A LITTLE CARE GOES A LONG WAY</span><h2>Ready to feel more like you?</h2><p>Your next chapter in feeling good can start today.</p></div>
          <a href="#doctors" className="button button-primary button-large">Book an Appointment <ArrowRight size={17} /></a>
        </section>
      </main>

      <footer className="footer"><a className="brand" href="#"><span className="brand-mark"><HeartPulse size={19} /></span><span>carely<span className="brand-dot">.</span></span></a><span>Care that feels like care. <span>© {new Date().getFullYear()} Carely</span></span><a href="#doctors">Find your care team <ArrowUpRight size={14} /></a></footer>

      {notice && <div className="toast" role="status"><Check size={17} />{notice}<button aria-label="Dismiss message" onClick={() => setNotice("")}><X size={15} /></button></div>}
      {authOpen && <AuthDialog mode={authMode} setMode={setAuthMode} onClose={() => { setAuthOpen(false); setError(""); }} onSubmit={handleAuth} error={error} />}
      {bookingDoctor && user && <BookingDialog doctor={bookingDoctor} onClose={() => setBookingDoctor(null)} onBooked={async (appointment) => {
        setBookingDoctor(null);
        await loadAppointments();
        setConfirmedAppointment(appointment);
      }} />}
      {confirmedAppointment && <ConfirmationDialog
        appointment={confirmedAppointment}
        onClose={() => setConfirmedAppointment(null)}
        onViewAppointments={() => {
          setConfirmedAppointment(null);
          document.getElementById("appointments")?.scrollIntoView({ behavior: "smooth" });
        }}
      />}
    </div>
  );
}

function DoctorCard({ doctor, onBook }: { doctor: Doctor; onBook: () => void }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  return (
    <article className="doctor-card">
      <div className="doctor-image">
        <img src={doctor.photo} alt={`Portrait of ${doctor.name}`} loading="lazy" />
        <span className="doctor-available"><span /> Taking new patients</span>
        <button className="doctor-detail-toggle" aria-label={`View ${doctor.name} details`} onClick={() => setDetailsOpen(!detailsOpen)}>
          {detailsOpen ? <X size={16} /> : <ArrowUpRight size={17} />}
        </button>
      </div>
      <div className="doctor-card-content">
        <div className="doctor-specialty">{doctor.specialty}</div>
        <div className="doctor-name-row"><h3>{doctor.name}</h3><span className="rating"><Star size={13} fill="currentColor" /> {doctor.rating.toFixed(1)}</span></div>
        <p className="doctor-qualifications">{doctor.qualifications}</p>
        <div className="doctor-meta"><span><Clock3 size={14} /> {doctor.experience} years</span><span><MapPin size={14} /> {doctor.location}</span></div>
        {detailsOpen && <div className="doctor-bio"><p>{doctor.bio}</p><span>Available {doctor.availableDays} · {doctor.reviews} patient reviews</span></div>}
        <div className="doctor-card-footer"><span className="doctor-fee"><strong>${doctor.fee}</strong> / visit</span><button className="book-button" onClick={onBook}>Book visit <ArrowRight size={15} /></button></div>
      </div>
    </article>
  );
}

function AuthDialog({ mode, setMode, onClose, onSubmit, error }: {
  mode: "login" | "signup";
  setMode: (mode: "login" | "signup") => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  error: string;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="modal-close" aria-label="Close dialog" onClick={onClose}><X size={19} /></button>
        <span className="modal-icon"><HeartPulse size={21} /></span>
        <div className="eyebrow"><span className="eyebrow-dot" /> YOUR CARE STARTS HERE</div>
        <h2 id="auth-title">{mode === "signup" ? "A little more care." : "Welcome back."}</h2>
        <p className="modal-lead">{mode === "signup" ? "Create an account to find your doctor and book a visit." : "Sign in to pick up right where you left off."}</p>
        <form className="form-stack" onSubmit={onSubmit}>
          {mode === "signup" && <label>Your name<input name="name" autoComplete="name" placeholder="Alex Morgan" minLength={2} maxLength={80} required /></label>}
          <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label>
          <label>Password<input name="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} placeholder={mode === "signup" ? "At least 8 characters" : "Your password"} minLength={mode === "signup" ? 8 : 1} maxLength={72} required /></label>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          <button className="button button-primary button-full" type="submit">{mode === "signup" ? "Create your account" : "Sign in"} <ArrowRight size={16} /></button>
        </form>
        <p className="auth-switch">{mode === "signup" ? "Already have an account?" : "New to Carely?"} <button onClick={() => setMode(mode === "signup" ? "login" : "signup")}>{mode === "signup" ? "Sign in" : "Create an account"}</button></p>
      </section>
    </div>
  );
}

function BookingDialog({ doctor, onClose, onBooked }: { doctor: Doctor; onClose: () => void; onBooked: (appointment: Appointment) => Promise<void> }) {
  const [date, setDate] = useState(futureDate());
  const [slots, setSlots] = useState<string[]>([]);
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setTime("");
    void api.slots(doctor.id, date).then((result) => setSlots(result.slots)).catch((reason: unknown) => {
      setSlots([]);
      setError(reason instanceof Error ? reason.message : "Could not load appointment times.");
    });
  }, [doctor.id, date]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!time) return;
    setBusy(true);
    setError("");
    try {
      const result = await api.book(doctor.id, date, time);
      await onBooked(result.appointment);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not book this appointment.");
      const refreshed = await api.slots(doctor.id, date).catch(() => ({ slots: [] }));
      setSlots(refreshed.slots);
    } finally { setBusy(false); }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal booking-modal" role="dialog" aria-modal="true" aria-labelledby="booking-title">
        <button className="modal-close" aria-label="Close dialog" onClick={onClose}><X size={19} /></button>
        <div className="booking-doctor"><img src={doctor.photo} alt="" /><span><span className="doctor-specialty">{doctor.specialty}</span><strong>{doctor.name}</strong><small>{doctor.qualifications}</small></span></div>
        <div className="eyebrow"><span className="eyebrow-dot" /> MAKE IT YOURS</div>
        <h2 id="booking-title">Choose your visit.</h2>
        <p className="modal-lead">Pick a day and time that works for you.</p>
        <form onSubmit={submit}>
          <label className="date-label">Appointment date<input type="date" min={futureDate(0)} max={futureDate(60)} value={date} onChange={(event) => setDate(event.target.value)} required /></label>
          <div className="slot-label">Available times <span>{slots.length ? `${slots.length} open` : ""}</span></div>
          {slots.length ? <div className="slot-grid">{slots.map((slot) => <button key={slot} type="button" className={time === slot ? "slot-button chosen" : "slot-button"} onClick={() => setTime(slot)}>{slot}</button>)}</div> : <div className="no-slots">No times available for this day. Please choose another.</div>}
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          <div className="booking-summary"><span><CalendarDays size={16} />{formattedDate(date)}{time ? ` · ${time}` : ""}</span><strong>${doctor.fee} <small>/ visit</small></strong></div>
          <button className="button button-primary button-full" disabled={!time || busy} type="submit">{busy ? "Confirming…" : "Confirm appointment"} <ArrowRight size={16} /></button>
        </form>
        <p className="secure-note"><ShieldCheck size={14} /> Your appointment is reserved securely.</p>
      </section>
    </div>
  );
}

function ConfirmationDialog({ appointment, onClose, onViewAppointments }: {
  appointment: Appointment;
  onClose: () => void;
  onViewAppointments: () => void;
}) {
  return (
    <div className="modal-backdrop">
      <section className="modal confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="confirmation-title">
        <span className="confirmation-icon" aria-hidden="true"><Check size={26} /></span>
        <div className="eyebrow"><span className="eyebrow-dot" /> BOOKING CONFIRMED</div>
        <h2 id="confirmation-title">Your visit is booked.</h2>
        <p className="modal-lead">We look forward to seeing you. Here are your appointment details.</p>
        <div className="confirmation-details">
          <img src={appointment.doctor.photo} alt="" />
          <div>
            <strong>{appointment.doctor.name}</strong>
            <span>{appointment.doctor.specialty}</span>
            <span>{formattedDate(appointment.date)} at {appointment.time}</span>
          </div>
        </div>
        <button className="button button-primary button-full" onClick={onViewAppointments}>View my appointments <ArrowRight size={16} /></button>
        <button className="confirmation-close" onClick={onClose}>Close</button>
      </section>
    </div>
  );
}

export default App;
