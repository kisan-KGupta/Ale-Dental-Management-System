"use client";
import {BsDate} from "@/components/bs-date";


import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Icon } from "@/components/ui/icon";
import { publicBooking } from "@/data/adapters/mock/public-booking";
import { savedPublicBooking } from "@/data/adapters/http/public-booking";
import type {
  AppointmentInput,
  AppointmentReceipt,
  FieldErrors,
} from "@/data/contracts/public";
import { branches as demoBranches, services as demoServices, timePreferences } from "@/data/fixtures/public";
import { validateBooking } from "@/lib/booking-validation";
import { formatDate, nepalToday } from "@/lib/dates";

function Field({
  name,
  label,
  error,
  children,
}: {
  name: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className={`field ${error ? "field-invalid" : ""}`}>
      <label htmlFor={name}>{label}</label>
      {children}
      {error && (
        <p className="field-error" id={`${name}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

export function BookingForm({
  initialBranch = "",
  initialService = "",
  initialDoctor,
  unavailableDoctor,
  today,
  catalogue,
}: {
  initialBranch?: string;
  initialService?: string;
  initialDoctor?: string;
  unavailableDoctor?: boolean;
  today: string;
  catalogue?: { doctors?: { id: string; name: string; branchId: string }[]; branches: { id: string; name: string; district: string | null }[]; services: { id: string; name: string }[] };
}) {
  const live = Boolean(catalogue);
  const branches = catalogue?.branches ?? demoBranches;
  const services = catalogue?.services ?? demoServices;
  const [serviceFilter, setServiceFilter] = useState("");
  const [step, setStep] = useState(0);
  const [input, setInput] = useState<AppointmentInput>({
    branch: initialBranch,
    service: initialService,
    doctor: initialDoctor,
    date: "",
    time: "flexible",
    name: "",
    phone: "",
    age:"",address:"",note: "",
    acknowledged: false,
    ...(live ? { website: "" } : {}),
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<AppointmentReceipt | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const submitted = useRef(false);
  const requestKey = useRef("");
  const mounted = useRef(false);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    titleRef.current?.focus();
  }, [step, receipt]);
  useEffect(() => {
    if (Object.keys(errors).length || failure) errorRef.current?.focus();
  }, [errors, failure]);

  function update<K extends keyof AppointmentInput>(
    key: K,
    value: AppointmentInput[K],
  ) {
    setInput((previous) => ({ ...previous, ...(key === "branch" && value !== previous.branch ? { doctor: undefined } : {}), [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
    setFailure("");
    requestKey.current = "";
  }
  const fieldProps = (name: keyof AppointmentInput) => ({
    id: name,
    name,
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });
  const branch = branches.find((item) => item.id === input.branch);
  const doctor = catalogue?.doctors?.find(item => item.id === input.doctor);
  const filteredServices = services.filter(item => item.name.toLowerCase().includes(serviceFilter.trim().toLowerCase()));
  const service = services.find((item) => item.id === input.service);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitted.current) return;
    const allErrors = validateBooking(input, nepalToday(), { branches, services });
    if (live && allErrors.acknowledged) allErrors.acknowledged = "Please agree that staff may contact you about this request.";
    const relevant: (keyof AppointmentInput)[] =
      step === 0
        ? ["branch", "service", "date", "time"]
        : step === 1
          ? ["name", "phone","age","address", "note", "acknowledged"]
          : (Object.keys(input) as (keyof AppointmentInput)[]);
    const nextErrors: FieldErrors = {};
    relevant.forEach((key) => {
      if (allErrors[key]) nextErrors[key] = allErrors[key];
    });
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      if (step === 2)
        setStep(
          ["branch", "service", "date", "time"].some((key) => key in nextErrors)
            ? 0
            : 1,
        );
      return;
    }
    setErrors({});
    if (step < 2) {
      setStep(step + 1);
      return;
    }
    submitted.current = true;
    setBusy(true);
    setFailure("");
    requestKey.current ||= crypto.randomUUID();
    try {
      const result = await (live ? savedPublicBooking : publicBooking).requestAppointment(
        input,
        requestKey.current,
      );
      if (result.ok) setReceipt(result.receipt);
      else {
        setFailure(result.message);
        if (result.errors) {
          setErrors(result.errors);
          setStep(
            result.errors.date ||
              result.errors.branch ||
              result.errors.service ||
              result.errors.time
              ? 0
              : 1,
          );
        }
      }
    } catch {
      setFailure(
        live ? "We couldn’t send your request. Your details are still here. Please try again." : "We couldn’t create the demo receipt. Your details are still here. Please try again.",
      );
    } finally {
      setBusy(false);
      submitted.current = false;
    }
  }

  if (receipt)
    return (
      <div className="booking-layout">
        <section className="booking-card receipt">
          <span className="receipt-icon">
            <Icon name="check" size={30} />
          </span>
          <span className="eyebrow">{live ? "REQUEST RECEIVED" : "DEMO REQUEST COMPLETE"}</span>
          <h2 ref={titleRef} tabIndex={-1}>
            A first step toward
            <br />
            your next smile.
          </h2>
          <p className="receipt-lead">
            {live ? <>Your request has been saved for the branch team. <strong>Your appointment is not confirmed yet.</strong> Staff will contact you to agree a time.</> : <>You’ve reached the end of the preview. <strong>No appointment was sent or booked.</strong></>}
          </p>
          <div className="receipt-reference">
            <span>{live ? "Request reference" : "Preview reference"}</span>
            <strong>{receipt.reference}</strong>
          </div>
          <dl className="review-details">
            <div>
              <dt>Name</dt>
              <dd>{receipt.request.name}</dd>
            </div>
            <div>
              <dt>Branch</dt>
              <dd>{branch?.name}{!live && " · Demo location"}</dd>
            </div>
            <div>
              <dt>Visit</dt>
              <dd>{service?.name}{doctor && " · " + doctor.name}</dd>
            </div>
            <div>
              <dt>Preferred date</dt>
              <dd>{formatDate(receipt.request.date)}</dd>
            </div>
            <div>
              <dt>Preferred time</dt>
              <dd>
                {
                  timePreferences.find(
                    (item) => item.id === receipt.request.time,
                  )?.label
                }
              </dd>
            </div>
          </dl>
          <div className="info-note">
            <Icon name="clock" />
            <p>
              {live ? "The branch team must confirm availability and agree a time with you before your appointment is booked." : "In the live service, the clinic will confirm availability before your appointment is booked."}
            </p>
          </div>
          <div className="receipt-actions">
            <Link href="/" className="button">
              Back to home <Icon name="arrow" />
            </Link>
            <button
              className="button button-outline"
              onClick={() => window.print()}
            >
              {live ? "Print request summary" : "Print demo receipt"}
            </button>
          </div>
        </section>
        <BookingAside live={live} />
      </div>
    );

  return (
    <div className="booking-layout">
      <section className="booking-card">
        <ol className="booking-steps" aria-label="Request progress">
          {["Your visit", "Your details", "Review"].map((label, index) => (
            <li
              key={label}
              className={
                step === index ? "current" : step > index ? "complete" : ""
              }
              aria-current={step === index ? "step" : undefined}
            >
              <span>
                {step > index ? <Icon name="check" size={15} /> : index + 1}
              </span>
              {label}
            </li>
          ))}
        </ol>
        <form onSubmit={handleSubmit} noValidate aria-busy={busy}>
          {live && <label className="booking-honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" value={input.website ?? ""} onChange={(event) => update("website", event.target.value)} /></label>}
          <div className="form-heading">
            <span className="overline">STEP 0{step + 1} OF 03</span>
            <h2 ref={titleRef} tabIndex={-1}>
              {
                [
                  "Let’s plan your visit.",
                  "A little about you.",
                  "Everything look right?",
                ][step]
              }
            </h2>
            <p>
              {
                [
                  "Choose where and when you’d like to see us.",
                  live ? "Tell the branch team how to contact you." : "Use fictional details while exploring this preview.",
                  live ? "Check your preferences before sending your request." : "Check your preferences before creating a demo receipt.",
                ][step]
              }
            </p>
          </div>
          {(Object.values(errors).some(Boolean) || failure) && (
            <div
              ref={errorRef}
              tabIndex={-1}
              role="alert"
              className="error-summary"
            >
              {failure || (
                <>
                  <strong>Please check these fields before continuing:</strong>
                  <ul>
                    {Object.values(errors)
                      .filter((message): message is string => Boolean(message))
                      .map((message) => (
                        <li key={message}>{message}</li>
                      ))}
                  </ul>
                </>
              )}
            </div>
          )}
          {step === 0 && (
            <>
              <fieldset className="branch-choices">
                <legend>
                  Choose a branch{" "}
                  <span className="label-note">{live ? "Available branches" : "Illustrative locations"}</span>
                </legend>
                {branches.map((item) => (
                  <label
                    key={item.id}
                    className={`branch-choice ${input.branch === item.id ? "selected" : ""}`}
                  >
                    <input
                      type="radio"
                      name="branch"
                      value={item.id}
                      checked={input.branch === item.id}
                      onChange={() => update("branch", item.id)}
                      aria-describedby={
                        errors.branch ? "branch-error" : undefined
                      }
                    />
                    <Icon name="pin" />
                    <span>
                      <strong>{item.name}</strong>
                      <small>{item.district}</small>
                    </span>
                    <span className="radio-dot" />
                  </label>
                ))}
                {errors.branch && (
                  <p className="field-error" id="branch-error">
                    {errors.branch}
                  </p>
                )}
              </fieldset>
              {unavailableDoctor && <p role="alert">The requested dentist is unavailable. Choose a different dentist or leave the preference open.</p>}
              {live && input.branch && <Field name="doctor" label="Preferred dentist">
                <select {...fieldProps("doctor")} value={input.doctor ?? ""} onChange={event => update("doctor", event.target.value || undefined)}>
                  <option value="">Any available dentist</option>
                  {catalogue?.doctors?.filter(d => d.branchId === input.branch).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </Field>}
              <Field
                name="service"
                label="What brings you in?"
                error={errors.service}
              >
                <input type="search" placeholder="Type to filter services" aria-label="Filter services" value={serviceFilter}
                  onChange={event => { setServiceFilter(event.target.value); update("service", ""); }} />
                <select
                  {...fieldProps("service")}
                  value={input.service}
                  size={serviceFilter && filteredServices.length ? Math.min(6, filteredServices.length + 1) : undefined}
                  style={serviceFilter && filteredServices.length ? { height: "auto", paddingBlock: 8 } : undefined}
                  onChange={(event) => { update("service", event.target.value); setServiceFilter(""); }}
                >
                  <option value="">{filteredServices.length ? "Choose a service" : "No matching service"}</option>
                  {filteredServices.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="form-two">
                <Field name="date" label="Preferred date" error={errors.date}>
                  <BsDate
                    {...fieldProps("date")}
                    type="date"
                    min={today}
                    max={`${Number(today.slice(0, 4)) + 1}${today.slice(4)}`}
                    value={input.date}
                    onChange={(event) => update("date", event.target.value)}
                  />
                </Field>
                <Field name="time" label="Preferred time" error={errors.time}>
                  <select
                    {...fieldProps("time")}
                    value={input.time}
                    onChange={(event) => update("time", event.target.value)}
                  >
                    {timePreferences.map((item) => (
                      <option value={item.id} key={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="info-note">
                <Icon name="clock" />
                <p>
                  {live ? "This is a preferred time, not a reserved slot. The branch team must confirm availability." : "This is a preferred time, not a reserved slot. The clinic will confirm availability in the live service."}
                </p>
              </div>
            </>
          )}
          {step === 1 && (
            <>
              <Field name="name" label="Full name (पुरा नाम)" error={errors.name}>
                <input
                  {...fieldProps("name")}
                  value={input.name}
                  onChange={(event) => update("name", event.target.value)}
                  autoComplete="off"
                  maxLength={80}
                  placeholder="e.g. Ramu Ale Magar"
                />
              </Field>
              <Field
                name="phone"
                label="Nepal mobile number (मोबाइल नम्बर)"
                error={errors.phone}
              >
                <input
                  {...fieldProps("phone")}
                  type="tel"
                  inputMode="tel"
                  value={input.phone}
                  onChange={(event) => update("phone", event.target.value)}
                  autoComplete="off"
                  maxLength={24}
                  placeholder="e.g. 9851194858"
                />
                <span className="field-hint">
                  10 digits starting with 97 or 98. +977 is also accepted.
                </span>
              </Field>
              <Field name="age" label="Age (years) · उमेर" error={errors.age}><input {...fieldProps("age")} inputMode="numeric" maxLength={3} value={input.age??""} onChange={e=>update("age",e.target.value)} /></Field>
              <Field name="address" label="Address · ठेगाना" error={errors.address}><input {...fieldProps("address")} autoComplete="street-address" maxLength={200} value={input.address??""} onChange={e=>update("address",e.target.value)} /></Field>
              <Field name="note" label="Problem · समस्या" error={errors.note}><textarea {...fieldProps("note")} value={input.note} onChange={e=>update("note",e.target.value)} maxLength={300} rows={3} placeholder="Brief reason for your visit" /></Field>
              <label className="checkbox-label">
                <input
                  {...fieldProps("acknowledged")}
                  type="checkbox"
                  checked={input.acknowledged}
                  onChange={(event) =>
                    update("acknowledged", event.target.checked)
                  }
                />
                <span>
                  {live ? "I agree that the branch team may contact me about this request. I understand the appointment needs staff confirmation." : "I’m using sample details and understand that this preview does not send a request or book an appointment."}
                </span>
              </label>
              {errors.acknowledged && (
                <p className="field-error" id="acknowledged-error">
                  {errors.acknowledged}
                </p>
              )}
            </>
          )}
          {step === 2 && (
            <>
              <div className="review-section">
                <div className="review-heading">
                  <h3>Your visit</h3>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setStep(0)}
                  >
                    Edit visit
                  </button>
                </div>
                <dl className="review-details">
                  <div>
                    <dt>Branch</dt>
                    <dd>{branch?.name}{!live && " · Demo location"}</dd>
                  </div>
                  <div>
                    <dt>Service</dt>
                    <dd>{service?.name}{doctor && " · " + doctor.name}</dd>
                  </div>
                  <div>
                    <dt>Preferred date</dt>
                    <dd>{formatDate(input.date)}</dd>
                  </div>
                  <div>
                    <dt>Preferred time</dt>
                    <dd>
                      {
                        timePreferences.find((item) => item.id === input.time)
                          ?.label
                      }
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="review-section">
                <div className="review-heading">
                  <h3>Your details</h3>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => setStep(1)}
                  >
                    Edit details
                  </button>
                </div>
                <dl className="review-details">
                  <div>
                    <dt>Name</dt>
                    <dd>{input.name}</dd>
                  </div>
                  <div>
                    <dt>Phone</dt>
                    <dd>{input.phone}</dd>
                  </div>
                  <div><dt>Age</dt><dd>{input.age||'—'}</dd></div><div><dt>Address</dt><dd>{input.address||'—'}</dd></div>{input.note && (
                    <div>
                      <dt>Problem</dt>
                      <dd>{input.note}</dd>
                    </div>
                  )}
                </dl>
              </div>
              <div className="info-note">
                <Icon name="shield" />
                <p>
                  {live ? "Your contact details will be saved for authorized branch staff. Keep the problem brief and leave out sensitive history. Staff must confirm a slot before the appointment is booked." : "This creates a temporary demo receipt in this browser. Nothing is sent to the clinic."}
                </p>
              </div>
            </>
          )}
          <div className="form-actions">
            {step > 0 ? (
              <button
                type="button"
                className="button button-quiet"
                disabled={busy}
                onClick={() => {
                  setStep(step - 1);
                  setErrors({});
                  setFailure("");
                }}
              >
                <Icon name="back" size={17} /> Back
              </button>
            ) : (
              <span className="form-step-note">
                A little planning. A clearer next step.
              </span>
            )}
            <button type="submit" disabled={busy} className="button">
              {busy
                ? live ? "Sending request…" : "Creating demo receipt…"
                : step === 2
                  ? live ? "Send appointment request" : "Create demo request"
                  : "Continue"}
              {!busy && <Icon name="arrow" size={18} />}
            </button>
          </div>
        </form>
      </section>
      <BookingAside live={live} />
    </div>
  );
}

function BookingAside({ live = false }: { live?: boolean }) {
  return (
    <aside className="booking-aside">
      <div className="aside-illustration">
        <Icon name="tooth" size={84} strokeWidth={1} />
        <span>✦</span>
      </div>
      <span className="eyebrow">A LITTLE REASSURANCE</span>
      <h2>
        Your visit.
        <br />
        Your pace.
      </h2>
      <p>
        Not sure what to choose? A general consultation is a good place to start
        the conversation.
      </p>
      <div className="aside-points">
        <p>
          <Icon name="check" size={17} />
          Pick the branch that suits you
        </p>
        <p>
          <Icon name="check" size={17} />
          Tell us your preferred time
        </p>
        <p>
          <Icon name="check" size={17} />
          Review before taking the next step
        </p>
      </div>
      <div className="aside-preview">
        <strong>{live ? "Your request needs confirmation" : "You’re exploring a preview"}</strong>
        <p>{live ? "The branch team reviews requests and agrees an available time with you. This form does not take payment." : "Use fictional details. No booking, message, or payment is made."}</p>
        <Link href="/privacy">
          About your data <Icon name="outward" size={14} />
        </Link>
      </div>
    </aside>
  );
}
