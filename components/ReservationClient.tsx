"use client";
// components/ReservationClient.tsx

import { useState, useEffect, useCallback } from "react";
import type { ReservationDto } from "@/types";

interface Props {
  reservation: ReservationDto;
  initiallyExpired: boolean;
}

type UIStatus = "PENDING" | "CONFIRMED" | "RELEASED" | "EXPIRED";

export default function ReservationClient({ reservation, initiallyExpired }: Props) {
  const [status, setStatus] = useState<UIStatus>(
    initiallyExpired ? "EXPIRED" : (reservation.status as UIStatus)
  );
  const [secondsLeft, setSecondsLeft] = useState(() => {
    const diff = Math.floor((new Date(reservation.expiresAt).getTime() - Date.now()) / 1000);
    return Math.max(0, diff);
  });
  const [loading, setLoading] = useState<"confirm" | "release" | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Countdown timer
  useEffect(() => {
    if (status !== "PENDING") return;

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setStatus("EXPIRED");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [status]);

  const confirm = useCallback(async () => {
    setLoading("confirm");
    setError(null);

    try {
      const res = await fetch(`/api/reservations/${reservation.id}/confirm`, {
        method: "POST",
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 410) {
          setStatus("EXPIRED");
          setError("Your reservation expired before we could confirm it.");
        } else {
          setError(data.error ?? "Failed to confirm. Please try again.");
        }
        return;
      }

      setStatus("CONFIRMED");
    } catch {
      setError("Network error — please try again.");
    } finally {
      setLoading(null);
    }
  }, [reservation.id]);

  const release = useCallback(async () => {
    setLoading("release");
    setError(null);

    try {
      const res = await fetch(`/api/reservations/${reservation.id}/release`, {
        method: "POST",
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Failed to cancel. Please try again.");
        return;
      }

      setStatus("RELEASED");
    } catch {
      setError("Network error — please try again.");
    } finally {
      setLoading(null);
    }
  }, [reservation.id]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");
  const urgency = secondsLeft < 60;

  return (
    <div>
      {/* Status banner */}
      <StatusBanner status={status} />

      {/* Reservation card */}
      <div style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius)",
        overflow: "hidden",
        marginTop: 20,
      }}>
        {/* Timer (only when pending) */}
        {status === "PENDING" && (
          <div style={{
            padding: "20px 24px",
            borderBottom: "1px solid var(--border)",
            background: urgency ? "var(--red-bg)" : "var(--bg)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 500, color: urgency ? "var(--red)" : "var(--text-3)", letterSpacing: "0.04em", textTransform: "uppercase", marginBottom: 4 }}>
                Reservation expires in
              </div>
              <div style={{
                fontFamily: "var(--font-mono)",
                fontSize: 32,
                fontWeight: 500,
                letterSpacing: "0.02em",
                color: urgency ? "var(--red)" : "var(--text-1)",
                lineHeight: 1,
              }}>
                {mins}:{secs}
              </div>
            </div>
            <TimerRing secondsLeft={secondsLeft} totalSeconds={600} urgent={urgency} />
          </div>
        )}

        {/* Reservation details */}
        <div style={{ padding: "24px" }}>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 11, fontWeight: 500, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>
              Reservation ID
            </div>
            <code style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--text-2)" }}>
              {reservation.id}
            </code>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px 24px" }}>
            <Field label="Product" value={reservation.productName} />
            <Field label="SKU" value={reservation.productSku} mono />
            <Field label="Warehouse" value={reservation.warehouseName} />
            <Field label="Quantity" value={String(reservation.quantity)} />
            <Field
              label="Expires"
              value={new Date(reservation.expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            />
            <Field
              label="Reserved at"
              value={new Date(reservation.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            />
          </div>
        </div>

        {/* Error */}
        {error && (
          <div style={{
            margin: "0 24px 16px",
            padding: "10px 14px",
            background: "var(--red-bg)",
            border: "1px solid #f5c0bb",
            borderRadius: "var(--radius-sm)",
            fontSize: 13,
            color: "var(--red)",
          }}>
            {error}
          </div>
        )}

        {/* Actions */}
        {status === "PENDING" && (
          <div style={{
            padding: "16px 24px",
            borderTop: "1px solid var(--border)",
            display: "flex",
            gap: 10,
          }}>
            <button
              onClick={confirm}
              disabled={loading !== null}
              style={{
                flex: 1,
                padding: "10px 20px",
                borderRadius: "var(--radius-sm)",
                border: "none",
                fontFamily: "var(--font-sans)",
                fontSize: 14,
                fontWeight: 500,
                background: "var(--accent)",
                color: "var(--accent-fg)",
                opacity: loading === "confirm" ? 0.7 : 1,
                cursor: loading !== null ? "wait" : "pointer",
                transition: "opacity 0.15s",
              }}
            >
              {loading === "confirm" ? "Confirming…" : "Confirm purchase"}
            </button>
            <button
              onClick={release}
              disabled={loading !== null}
              style={{
                padding: "10px 20px",
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--border-2)",
                fontFamily: "var(--font-sans)",
                fontSize: 14,
                fontWeight: 500,
                background: "transparent",
                color: "var(--text-2)",
                opacity: loading === "release" ? 0.7 : 1,
                cursor: loading !== null ? "wait" : "pointer",
                transition: "opacity 0.15s",
              }}
            >
              {loading === "release" ? "Cancelling…" : "Cancel"}
            </button>
          </div>
        )}

        {(status === "CONFIRMED" || status === "RELEASED" || status === "EXPIRED") && (
          <div style={{
            padding: "16px 24px",
            borderTop: "1px solid var(--border)",
          }}>
            <a
              href="/"
              style={{
                display: "inline-block",
                fontSize: 13,
                color: "var(--text-2)",
              }}
            >
              ← Back to products
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────

function StatusBanner({ status }: { status: UIStatus }) {
  const configs: Record<UIStatus, { bg: string; border: string; color: string; label: string; sub: string }> = {
    PENDING: {
      bg: "var(--amber-bg)", border: "#f5d9a0", color: "var(--amber)",
      label: "Reservation pending",
      sub: "Complete payment before the timer runs out.",
    },
    CONFIRMED: {
      bg: "var(--green-bg)", border: "#b8e0c8", color: "var(--green)",
      label: "Purchase confirmed",
      sub: "Your order is placed. Check your email for details.",
    },
    RELEASED: {
      bg: "var(--bg)", border: "var(--border)", color: "var(--text-2)",
      label: "Reservation cancelled",
      sub: "Stock has been returned. Feel free to browse again.",
    },
    EXPIRED: {
      bg: "var(--red-bg)", border: "#f5c0bb", color: "var(--red)",
      label: "Reservation expired",
      sub: "Your hold ran out. The stock is now available to others.",
    },
  };

  const c = configs[status];
  return (
    <div style={{
      padding: "14px 18px",
      background: c.bg,
      border: `1px solid ${c.border}`,
      borderRadius: "var(--radius)",
    }}>
      <div style={{ fontSize: 15, fontWeight: 600, color: c.color, marginBottom: 2 }}>
        {c.label}
      </div>
      <div style={{ fontSize: 13, color: c.color, opacity: 0.8 }}>
        {c.sub}
      </div>
    </div>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div style={{ fontSize: 11, fontWeight: 500, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>
        {label}
      </div>
      <div style={{
        fontSize: 14,
        fontFamily: mono ? "var(--font-mono)" : "var(--font-sans)",
        color: "var(--text-1)",
      }}>
        {value}
      </div>
    </div>
  );
}

function TimerRing({ secondsLeft, totalSeconds, urgent }: { secondsLeft: number; totalSeconds: number; urgent: boolean }) {
  const r = 22;
  const circ = 2 * Math.PI * r;
  const progress = Math.max(0, secondsLeft / totalSeconds);
  const dash = circ * progress;

  return (
    <svg width="60" height="60" viewBox="0 0 60 60" style={{ flexShrink: 0 }}>
      <circle cx="30" cy="30" r={r} fill="none" stroke="var(--border)" strokeWidth="3"/>
      <circle
        cx="30" cy="30" r={r}
        fill="none"
        stroke={urgent ? "var(--red)" : "var(--text-1)"}
        strokeWidth="3"
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        transform="rotate(-90 30 30)"
        style={{ transition: "stroke-dasharray 1s linear, stroke 0.5s" }}
      />
    </svg>
  );
}
