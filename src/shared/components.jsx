import { useState, useEffect, useRef, useCallback } from 'react';
import { api, useApi, C, COLORS, cc, PTB, PTC, PTI, fmtDate, fmtDT, ago } from './api';
export function Avatar({ name = "?", size = 32, url }) {
  if (url)
    return (
      <img
        src={url}
        alt={name}
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          objectFit: "cover",
          flexShrink: 0,
        }}
      />
    );
  const i =
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "?";
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: cc(name),
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#fff",
        fontSize: size * 0.36,
        fontWeight: 700,
        flexShrink: 0,
      }}
    >
      {i}
    </div>
  );
}
export function Badge({ label, color = "#e5e7eb", textColor = "#374151" }) {
  return (
    <span
      style={{
        display: "inline-block",
        padding: "1px 8px",
        borderRadius: 4,
        fontSize: 11,
        fontWeight: 600,
        background: color,
        color: textColor,
      }}
    >
      {label}
    </span>
  );
}
export function TypeBadge({ type }) {
  const m = {
    LAB: { c: "#dbeafe", t: "#1d4ed8", l: "Lab" },
    LECTURE: { c: "#ede9fe", t: "#6d28d9", l: "Lecture" },
    PRACTICAL: { c: "#d1fae5", t: "#065f46", l: "Practical" },
  };
  const s = m[type?.toUpperCase()] || {
    c: "#f3f4f6",
    t: "#374151",
    l: type || "",
  };
  return <Badge label={s.l} color={s.c} textColor={s.t} />;
}
export function Spin() {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        padding: 40,
        color: C.sub,
      }}
    >
      Loading…
    </div>
  );
}
export function ErrMsg({ msg }) {
  return msg ? (
    <div
      style={{
        background: "#fef2f2",
        color: C.red,
        borderRadius: 7,
        padding: "8px 12px",
        marginBottom: 14,
        fontSize: 13,
      }}
    >
      {msg}
    </div>
  ) : null;
}
export function Empty({ icon = "📭", msg }) {
  return (
    <div style={{ textAlign: "center", padding: "60px 0", color: C.sub }}>
      <div style={{ fontSize: 40, marginBottom: 10 }}>{icon}</div>
      <div>{msg}</div>
    </div>
  );
}
export function ErrView({ msg, onRetry }) {
  return (
    <div style={{ padding: 24, textAlign: "center", color: C.red }}>
      {msg}
      {onRetry && (
        <>
          <br />
          <button
            onClick={onRetry}
            style={{
              marginTop: 8,
              padding: "6px 14px",
              border: `1px solid ${C.border}`,
              borderRadius: 6,
              cursor: "pointer",
              background: "#fff",
            }}
          >
            Retry
          </button>
        </>
      )}
    </div>
  );
}

export function Modal({ title, onClose, children, width = 520 }) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        padding: 16,
        overflowY: "auto",
      }}
    >
      <div
        style={{
          background: "#fff",
          borderRadius: 12,
          width,
          maxWidth: "95vw",
          maxHeight: "90vh",
          overflow: "auto",
          boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
        }}
      >
        <div
          style={{
            background: C.navy,
            color: "#fff",
            padding: "14px 20px",
            borderRadius: "12px 12px 0 0",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            position: "sticky",
            top: 0,
            zIndex: 1,
          }}
        >
          <span style={{ fontWeight: 600, fontSize: 15 }}>{title}</span>
          <button
            onClick={onClose}
            style={{
              background: "rgba(255,255,255,0.15)",
              border: "none",
              color: "#fff",
              borderRadius: 6,
              width: 28,
              height: 28,
              cursor: "pointer",
              fontSize: 16,
            }}
          >
            ×
          </button>
        </div>
        <div style={{ padding: 24 }}>{children}</div>
      </div>
    </div>
  );
}
export function Inp({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  disabled,
  required,
  rows,
}) {
  const s = {
    width: "100%",
    border: `1px solid ${C.border}`,
    borderRadius: 6,
    padding: "8px 12px",
    fontSize: 14,
    outline: "none",
    background: disabled ? "#f9fafb" : "#fff",
    color: disabled ? C.sub : C.text,
    boxSizing: "border-box",
  };
  return (
    <div style={{ marginBottom: 13 }}>
      {label && (
        <div
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: C.sub,
            marginBottom: 4,
            textTransform: "uppercase",
            letterSpacing: 0.4,
          }}
        >
          {label}
          {required ? " *" : ""}
        </div>
      )}
      {rows ? (
        <textarea
          value={value || ""}
          onChange={(e) => onChange && onChange(e.target.value)}
          placeholder={placeholder}
          rows={rows}
          style={{ ...s, resize: "vertical" }}
        />
      ) : (
        <input
          type={type}
          value={value || ""}
          onChange={(e) => onChange && onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          style={s}
        />
      )}
    </div>
  );
}
export function Sel({ label, value, onChange, children, required }) {
  return (
    <div style={{ marginBottom: 13 }}>
      {label && (
        <div
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: C.sub,
            marginBottom: 4,
            textTransform: "uppercase",
            letterSpacing: 0.4,
          }}
        >
          {label}
          {required ? " *" : ""}
        </div>
      )}
      <select
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        style={{
          width: "100%",
          border: `1px solid ${C.border}`,
          borderRadius: 6,
          padding: "8px 12px",
          fontSize: 14,
          outline: "none",
        }}
      >
        {children}
      </select>
    </div>
  );
}
export function Btn({
  children,
  onClick,
  variant = "primary",
  style = {},
  disabled,
  loading,
}) {
  const S = {
    primary: { background: C.navy, color: "#fff", border: "none" },
    secondary: {
      background: "#fff",
      color: C.text,
      border: `1px solid ${C.border}`,
    },
    green: { background: C.green, color: "#fff", border: "none" },
    blue: { background: C.blue, color: "#fff", border: "none" },
    danger: {
      background: "#fef2f2",
      color: C.red,
      border: "1px solid #fecaca",
    },
    orange: { background: C.orange, color: "#fff", border: "none" },
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled || loading}
      style={{
        padding: "8px 18px",
        borderRadius: 7,
        fontSize: 14,
        fontWeight: 600,
        cursor: disabled || loading ? "not-allowed" : "pointer",
        ...(S[variant] || S.primary),
        opacity: disabled || loading ? 0.6 : 1,
        ...style,
      }}
    >
      {loading ? "…" : children}
    </button>
  );
}

// ─── LAYOUT ───────────────────────────────────────────────────────────────────
export function TopNav({
  me,
  navItems,
  activePage,
  onNav,
  onProfile,
  onLogout,
  notifCount,
}) {
  return (
    <div
      style={{
        background: C.navy,
        display: "flex",
        alignItems: "center",
        padding: "0 20px",
        height: 48,
        gap: 20,
        flexShrink: 0,
      }}
    >
      <span style={{ fontSize: 18, flexShrink: 0 }}>🎓</span>
      {navItems.map((n) => (
        <button
          key={n.key}
          onClick={() => onNav(n.key)}
          style={{
            background: "none",
            border: "none",
            color: activePage === n.key ? "#fff" : "rgba(255,255,255,0.6)",
            cursor: "pointer",
            fontSize: 13,
            fontWeight: activePage === n.key ? 600 : 400,
            borderBottom:
              activePage === n.key ? "2px solid #fff" : "2px solid transparent",
            padding: "14px 0",
            whiteSpace: "nowrap",
          }}
        >
          {n.label}
        </button>
      ))}
      <div
        style={{
          marginLeft: "auto",
          display: "flex",
          alignItems: "center",
          gap: 14,
        }}
      >
        <div
          style={{ position: "relative", cursor: "pointer" }}
          onClick={() => onNav("notifications")}
        >
          <span style={{ fontSize: 18, color: "rgba(255,255,255,0.7)" }}>
            🔔
          </span>
          {notifCount > 0 && (
            <span
              style={{
                position: "absolute",
                top: -4,
                right: -6,
                background: C.red,
                color: "#fff",
                borderRadius: 10,
                fontSize: 10,
                fontWeight: 700,
                padding: "0 4px",
                minWidth: 16,
                textAlign: "center",
              }}
            >
              {notifCount}
            </span>
          )}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            cursor: "pointer",
          }}
          onClick={onProfile}
        >
          <Avatar
            name={`${me?.firstName || ""} ${me?.lastName || ""}`}
            size={28}
            url={me?.profilePictureUrl}
          />
          <span style={{ color: "#fff", fontSize: 13 }}>
            {me?.firstName} {me?.lastName}
          </span>
        </div>
        <button
          onClick={onLogout}
          style={{
            background: "rgba(255,255,255,0.12)",
            border: "none",
            color: "rgba(255,255,255,0.85)",
            borderRadius: 6,
            padding: "5px 12px",
            cursor: "pointer",
            fontSize: 13,
            fontWeight: 500,
          }}
        >
          Logout
        </button>
      </div>
    </div>
  );
}

export function Sidebar({
  items,
  activePage,
  onNav,
  inCourse,
  onBack,
  courseTab,
  setCourseTab,
}) {
  return (
    <div
      style={{
        width: 158,
        background: C.navy,
        color: "#fff",
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
      }}
    >
      {inCourse ? (
        <>
          <div
            style={{
              padding: "14px 14px 8px",
              borderBottom: "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <button
              onClick={onBack}
              style={{
                background: "none",
                border: "none",
                color: "rgba(255,255,255,0.7)",
                cursor: "pointer",
                fontSize: 13,
                padding: 0,
              }}
            >
              ← My Courses
            </button>
          </div>
          {["Stream", "Classwork", "Students"].map((t) => (
            <button
              key={t}
              onClick={() => setCourseTab(t)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 14px",
                width: "100%",
                background: courseTab === t ? "rgba(255,255,255,0.15)" : "none",
                border: "none",
                color: "#fff",
                cursor: "pointer",
                fontSize: 13,
                textAlign: "left",
              }}
            >
              <span>
                {t === "Stream" ? "💬" : t === "Classwork" ? "📋" : "👥"}
              </span>
              {t}
            </button>
          ))}
        </>
      ) : (
        <div style={{ padding: "16px 0 8px" }}>
          {items.map((n) => (
            <button
              key={n.key}
              onClick={() => onNav(n.key)}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 14px",
                width: "100%",
                background:
                  activePage === n.key ? "rgba(255,255,255,0.15)" : "none",
                border: "none",
                color: "#fff",
                cursor: "pointer",
                fontSize: 13,
                textAlign: "left",
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span>{n.icon}</span>
                {n.label}
              </span>
              {n.badge > 0 && (
                <span
                  style={{
                    background: C.blue,
                    borderRadius: 10,
                    padding: "1px 7px",
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  {n.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
      <div
        style={{
          marginTop: "auto",
          padding: "12px 14px",
          borderTop: "1px solid rgba(255,255,255,0.08)",
          fontSize: 20,
          color: "rgba(255,255,255,0.2)",
        }}
      >
        ‹
      </div>
    </div>
  );
}

// ─── AUTH ─────────────────────────────────────────────────────────────────────
