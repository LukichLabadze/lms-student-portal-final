import { useState, useEffect, useRef, useCallback } from "react";

const BASE = "api--lms-backend--m6nqpp7lsjh4.code.run/api/v1";
let _token = null,
  _refreshToken = null;
const setTokens = (t, r) => {
  _token = t;
  _refreshToken = r;
};
const clearTokens = () => {
  _token = null;
  _refreshToken = null;
};

async function apiFetch(path, opts = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(opts.headers || {}),
  };
  if (_token) headers["Authorization"] = `Bearer ${_token}`;
  let res = await fetch(`${BASE}${path}`, { ...opts, headers });
  if (res.status === 401 && _refreshToken) {
    const ref = await fetch(`${BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: _refreshToken }),
    });
    if (ref.ok) {
      const d = await ref.json();
      setTokens(d.token, d.refreshToken);
      headers["Authorization"] = `Bearer ${_token}`;
      res = await fetch(`${BASE}${path}`, { ...opts, headers });
    } else {
      clearTokens();
      window.location.reload();
      return;
    }
  }
  if (res.status === 204) return null;
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || `Error ${res.status}`);
  return json;
}
async function apiUpload(path, file) {
  const fd = new FormData();
  fd.append("file", file);
  const h = {};
  if (_token) h["Authorization"] = `Bearer ${_token}`;
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: h,
    body: fd,
  });
  if (res.status === 204) return null;
  const json = await res.json();
  if (!res.ok) throw new Error(json.message || `Error ${res.status}`);
  return json;
}

const api = {
  // Auth
  login: (e, p) =>
    apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: e, password: p }),
    }),
  register: (b) =>
    apiFetch("/auth/register", { method: "POST", body: JSON.stringify(b) }),
  logout: () =>
    apiFetch("/auth/logout", {
      method: "POST",
      body: JSON.stringify({ refreshToken: _refreshToken }),
    }),
  // Me
  me: () => apiFetch("/users/me"),
  updateMe: (b) =>
    apiFetch("/users/me", { method: "PUT", body: JSON.stringify(b) }),
  uploadPfp: (f) => apiUpload("/users/me/profile-picture", f),
  myCourses: () => apiFetch("/users/me/courses"),
  myEnrollments: () => apiFetch("/users/me/enrollments"),
  myGrades: () => apiFetch("/users/me/grades"),
  mySchedule: () => apiFetch("/users/me/schedule"),
  myPendingTasks: () => apiFetch("/users/me/tasks/pending"),
  mySubmissions: () => apiFetch("/users/me/submissions?page=0&size=50"),
  mySessions: () => apiFetch("/users/me/sessions"),
  myNotifications: (u) =>
    apiFetch(`/users/me/notifications?unreadOnly=${!!u}&page=0&size=30`),
  markNotifRead: (id) =>
    apiFetch(`/users/me/notifications/${id}/read`, { method: "PATCH" }),
  markAllNotifsRead: () =>
    apiFetch("/users/me/notifications/read-all", { method: "PUT" }),
  // Users (admin)
  getUsers: (role, search, page) =>
    apiFetch(
      `/users?${role ? `role=${role}&` : ""}${search ? `search=${encodeURIComponent(search)}&` : ""}page=${page || 0}&size=20`,
    ),
  getUserById: (id) => apiFetch(`/users/${id}`),
  createUserByAdmin: (b) =>
    apiFetch("/users", { method: "POST", body: JSON.stringify(b) }),
  updateUserByAdmin: (id, b) =>
    apiFetch(`/users/${id}`, { method: "PUT", body: JSON.stringify(b) }),
  updateUserStatus: (id, deactivated) =>
    apiFetch(`/users/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ deactivated }),
    }),
  // Semesters
  getSemesters: () => apiFetch("/semesters?page=0&size=50"),
  getSemesterById: (id) => apiFetch(`/semesters/${id}`),
  getSemesterCourses: (sid) =>
    apiFetch(`/semesters/${sid}/courses?page=0&size=50`),
  getActiveSemesters: () => apiFetch("/semesters/active"),
  createSemester: (b) =>
    apiFetch("/semesters", { method: "POST", body: JSON.stringify(b) }),
  updateSemester: (id, b) =>
    apiFetch(`/semesters/${id}`, { method: "PUT", body: JSON.stringify(b) }),
  // Courses (ADMIN only for create/update/delete)
  getCourseDetails: (id) => apiFetch(`/courses/${id}/details`),
  createCourse: (b) =>
    apiFetch("/courses", { method: "POST", body: JSON.stringify(b) }),
  updateCourse: (id, b) =>
    apiFetch(`/courses/${id}`, { method: "PUT", body: JSON.stringify(b) }),
  deactivateCourse: (id) => apiFetch(`/courses/${id}`, { method: "DELETE" }),
  browseCourses: (s, semId) =>
    apiFetch(
      `/directory/courses?${s ? `search=${encodeURIComponent(s)}&` : ""}${semId ? `semesterId=${semId}&` : ""}page=0&size=50`,
    ),
  // Directory
  searchProfessors: (s) =>
    apiFetch(
      `/directory/professors?${s ? `search=${encodeURIComponent(s)}&` : ""}page=0&size=50`,
    ),
  getProfessorById: (id) => apiFetch(`/directory/professors/${id}`),
  getProfessorCourses: (profId, semId) =>
    apiFetch(`/professors/${profId}/semesters/${semId}/courses?page=0&size=50`),
  // Sections (ADMIN)
  addSection: (cid, b) =>
    apiFetch(`/courses/${cid}/sections`, {
      method: "POST",
      body: JSON.stringify(b),
    }),
  updateSection: (sid, b) =>
    apiFetch(`/sections/${sid}`, { method: "PUT", body: JSON.stringify(b) }),
  deleteSection: (sid) => apiFetch(`/sections/${sid}`, { method: "DELETE" }),
  // Sessions (ADMIN)
  addSession: (sid, b) =>
    apiFetch(`/sections/${sid}/sessions`, {
      method: "POST",
      body: JSON.stringify(b),
    }),
  updateSession: (sid, b) =>
    apiFetch(`/sessions/${sid}`, { method: "PUT", body: JSON.stringify(b) }),
  deleteSession: (sid) => apiFetch(`/sessions/${sid}`, { method: "DELETE" }),
  // Enrollments
  enroll: (cid, b) =>
    apiFetch(`/courses/${cid}/enroll`, {
      method: "POST",
      body: JSON.stringify(b),
    }),
  updateEnrollment: (cid, b) =>
    apiFetch(`/courses/${cid}/enroll`, {
      method: "PUT",
      body: JSON.stringify(b),
    }),
  dropCourse: (cid) => apiFetch(`/courses/${cid}/enroll`, { method: "DELETE" }),
  getCourseRoster: (cid) =>
    apiFetch(`/courses/${cid}/enrollments?page=0&size=100`),
  assignFinalGrade: (cid, eid, b) =>
    apiFetch(`/courses/${cid}/enrollments/${eid}/grade`, {
      method: "PUT",
      body: JSON.stringify(b),
    }),
  // Posts
  getPosts: (cid, type) =>
    apiFetch(
      `/courses/${cid}/posts${type ? "/" + (type === "QUIZ" ? "quizzes" : type.toLowerCase() + "s") : ""}?page=0&size=50`,
    ),
  createAnnouncement: (cid, b) =>
    apiFetch(`/courses/${cid}/posts/announcements`, {
      method: "POST",
      body: JSON.stringify(b),
    }),
  updateAnnouncement: (cid, pid, b) =>
    apiFetch(`/courses/${cid}/posts/${pid}/announcements`, {
      method: "PUT",
      body: JSON.stringify(b),
    }),
  createAssignment: (cid, b) =>
    apiFetch(`/courses/${cid}/posts/assignments`, {
      method: "POST",
      body: JSON.stringify(b),
    }),
  updateAssignment: (cid, pid, b) =>
    apiFetch(`/courses/${cid}/posts/${pid}/assignments`, {
      method: "PUT",
      body: JSON.stringify(b),
    }),
  createMaterial: (cid, b) =>
    apiFetch(`/courses/${cid}/posts/materials`, {
      method: "POST",
      body: JSON.stringify(b),
    }),
  updateMaterial: (cid, pid, b) =>
    apiFetch(`/courses/${cid}/posts/${pid}/materials`, {
      method: "PUT",
      body: JSON.stringify(b),
    }),
  createQuiz: (cid, b) =>
    apiFetch(`/courses/${cid}/posts/quizzes`, {
      method: "POST",
      body: JSON.stringify(b),
    }),
  updateQuiz: (cid, pid, b) =>
    apiFetch(`/courses/${cid}/posts/${pid}/quizzes`, {
      method: "PUT",
      body: JSON.stringify(b),
    }),
  deletePost: (cid, pid) =>
    apiFetch(`/courses/${cid}/posts/${pid}`, { method: "DELETE" }),
  addPostAttachment: (cid, pid, f) =>
    apiUpload(`/courses/${cid}/posts/${pid}/attachments`, f),
  removePostAttachment: (cid, pid, aid) =>
    apiFetch(`/courses/${cid}/posts/${pid}/attachments/${aid}`, {
      method: "DELETE",
    }),
  // Comments
  getComments: (cid, pid) =>
    apiFetch(`/courses/${cid}/posts/${pid}/comments?page=0&size=50`),
  addComment: (cid, pid, body) =>
    apiFetch(`/courses/${cid}/posts/${pid}/comments`, {
      method: "POST",
      body: JSON.stringify({ body }),
    }),
  updateComment: (cid, pid, cmid, body) =>
    apiFetch(`/courses/${cid}/posts/${pid}/comments/${cmid}`, {
      method: "PUT",
      body: JSON.stringify({ body }),
    }),
  deleteComment: (cid, pid, cmid) =>
    apiFetch(`/courses/${cid}/posts/${pid}/comments/${cmid}`, {
      method: "DELETE",
    }),
  // Submissions
  getMySubmission: (cid, pid) =>
    apiFetch(`/courses/${cid}/posts/${pid}/submissions/me`),
  submitQuiz: (cid, pid, b) =>
    apiFetch(`/courses/${cid}/posts/${pid}/submissions/quiz`, {
      method: "POST",
      body: JSON.stringify(b),
    }),
  submitAssignment: (cid, pid, b) =>
    apiFetch(`/courses/${cid}/posts/${pid}/submissions/assignment`, {
      method: "POST",
      body: JSON.stringify(b),
    }),
  addSubmissionAttachment: (cid, pid, sid, f) =>
    apiUpload(`/courses/${cid}/posts/${pid}/submissions/${sid}/attachments`, f),
  removeSubmissionAttachment: (cid, pid, sid, aid) =>
    apiFetch(
      `/courses/${cid}/posts/${pid}/submissions/${sid}/attachments/${aid}`,
      { method: "DELETE" },
    ),
  getSubmissions: (cid, pid) =>
    apiFetch(`/courses/${cid}/posts/${pid}/submissions?page=0&size=100`),
  gradeSubmission: (cid, pid, sid, b) =>
    apiFetch(`/courses/${cid}/posts/${pid}/submissions/${sid}/grade`, {
      method: "PUT",
      body: JSON.stringify(b),
    }),
  // Password management
  changePassword: (currentPassword, newPassword) =>
    apiFetch("/users/me/password", {
      method: "PUT",
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  resetUserPassword: (id, newPassword) =>
    apiFetch(`/users/${id}/password`, {
      method: "PUT",
      body: JSON.stringify({ newPassword }),
    }),
  // Admin
  getStats: () => apiFetch("/admin/dashboard/stats"),
  getDomains: () => apiFetch("/admin/dashboard/config/domains"),
  updateDomains: (b) =>
    apiFetch("/admin/dashboard/config/domains", {
      method: "PUT",
      body: JSON.stringify(b),
    }),
};

// ─── HELPERS ──────────────────────────────────────────────────────────────────
const C = {
  navy: "#2d3e50",
  blue: "#3b6fd4",
  bg: "#f3f4f6",
  border: "#e5e7eb",
  text: "#111827",
  sub: "#6b7280",
  red: "#ef4444",
  green: "#22c55e",
  orange: "#f59e0b",
};
const COLORS = [
  "#3b6fd4",
  "#7c3aed",
  "#0d9488",
  "#dc2626",
  "#b45309",
  "#6d28d9",
  "#166534",
  "#0e7490",
  "#0369a1",
  "#9333ea",
];
const cc = (s) => COLORS[(s?.charCodeAt(0) || 0) % COLORS.length];
const PTB = {
  ASSIGNMENT: "#dbeafe",
  MATERIAL: "#d1fae5",
  ANNOUNCEMENT: "#fef3c7",
  QUIZ: "#ede9fe",
  EXAM: "#fee2e2",
  DISCUSSION: "#f0fdf4",
};
const PTC = {
  ASSIGNMENT: "#1d4ed8",
  MATERIAL: "#065f46",
  ANNOUNCEMENT: "#b45309",
  QUIZ: "#6d28d9",
  EXAM: "#dc2626",
  DISCUSSION: "#15803d",
};
const PTI = {
  ASSIGNMENT: "📋",
  MATERIAL: "📄",
  ANNOUNCEMENT: "📢",
  QUIZ: "⭐",
  EXAM: "📝",
  DISCUSSION: "💬",
};
const fmtDate = (dt) =>
  dt
    ? new Date(dt).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";
const fmtDT = (dt) =>
  dt
    ? new Date(dt).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";
const ago = (dt) => {
  if (!dt) return "";
  const m = Math.floor((Date.now() - new Date(dt)) / 60000);
  return m < 1
    ? "Just now"
    : m < 60
      ? `${m}m ago`
      : m < 1440
        ? `${Math.floor(m / 60)}h ago`
        : fmtDate(dt);
};

function useApi(fn, deps = []) {
  const [data, setData] = useState(null),
    [loading, setL] = useState(true),
    [error, setE] = useState(null);
  const load = useCallback(async () => {
    setL(true);
    setE(null);
    try {
      setData(await fn());
    } catch (e) {
      setE(e.message);
    } finally {
      setL(false);
    }
  }, deps);
  useEffect(() => {
    load();
  }, [load]);
  return { data, loading, error, reload: load };
}
function useNotifPoll() {
  const [count, setCount] = useState(0);
  const refresh = useCallback(async () => {
    try {
      const d = await api.myNotifications(true);
      setCount(d?.totalElements || 0);
    } catch {}
  }, []);
  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 30000);
    return () => clearInterval(id);
  }, [refresh]);
  return [count, refresh];
}

// ─── PRIMITIVES ───────────────────────────────────────────────────────────────
function Avatar({ name = "?", size = 32, url }) {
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
function Badge({ label, color = "#e5e7eb", textColor = "#374151" }) {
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
function TypeBadge({ type }) {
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
function Spin() {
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
function ErrMsg({ msg }) {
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
function Empty({ icon = "📭", msg }) {
  return (
    <div style={{ textAlign: "center", padding: "60px 0", color: C.sub }}>
      <div style={{ fontSize: 40, marginBottom: 10 }}>{icon}</div>
      <div>{msg}</div>
    </div>
  );
}
function ErrView({ msg, onRetry }) {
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

function Modal({ title, onClose, children, width = 520 }) {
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
function Inp({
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
function Sel({ label, value, onChange, children, required }) {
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
function Btn({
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
function TopNav({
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

function Sidebar({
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
function LoginPage({ onLogin }) {
  const [tab, setTab] = useState("signin");
  const [email, setEmail] = useState(""),
    [pass, setPass] = useState(""),
    [showP, setShowP] = useState(false);
  const [fn, setFn] = useState(""),
    [ln, setLn] = useState(""),
    [uid, setUid] = useState(""),
    [re, setRe] = useState(""),
    [rp, setRp] = useState(""),
    [rp2, setRp2] = useState("");
  const [err, setErr] = useState(""),
    [loading, setLoading] = useState(false);
  const doLogin = async () => {
    if (!email || !pass) {
      setErr("Please fill in all fields");
      return;
    }
    setLoading(true);
    setErr("");
    try {
      const r = await api.login(email, pass);
      setTokens(r.token, r.refreshToken);
      onLogin(await api.me());
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };
  const doReg = async () => {
    if (!fn || !ln || !uid || !re || !rp) {
      setErr("Please fill in all fields");
      return;
    }
    if (rp !== rp2) {
      setErr("Passwords do not match");
      return;
    }
    if (rp.length < 8) {
      setErr("Password must be at least 8 characters");
      return;
    }
    setLoading(true);
    setErr("");
    try {
      const r = await api.register({
        firstName: fn,
        lastName: ln,
        email: re,
        password: rp,
        universityId: uid,
      });
      setTokens(r.token, r.refreshToken);
      onLogin(await api.me());
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };
  const boxStyle = {
    width: "100%",
    border: `1px solid ${C.border}`,
    borderRadius: 7,
    padding: "9px 12px",
    fontSize: 14,
    outline: "none",
    boxSizing: "border-box",
  };
  return (
    <div
      style={{
        minHeight: "100vh",
        background: `linear-gradient(135deg,${C.navy} 0%,${C.blue} 100%)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          width: 400,
          background: "#fff",
          borderRadius: 16,
          overflow: "hidden",
          boxShadow: "0 24px 80px rgba(0,0,0,0.3)",
        }}
      >
        <div
          style={{
            background: C.navy,
            padding: "28px 0 20px",
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              background: "rgba(255,255,255,0.15)",
              margin: "0 auto 12px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 22,
            }}
          >
            🎓
          </div>
          <div style={{ color: "#fff", fontWeight: 700, fontSize: 18 }}>
            University Portal
          </div>
          <div
            style={{
              color: "rgba(255,255,255,0.6)",
              fontSize: 12,
              marginTop: 3,
            }}
          >
            Exact and Natural Sciences Faculty
          </div>
        </div>
        <div style={{ display: "flex", borderBottom: `1px solid ${C.border}` }}>
          {[
            ["signin", "Sign In"],
            ["register", "Register"],
          ].map(([t, l]) => (
            <button
              key={t}
              onClick={() => {
                setTab(t);
                setErr("");
              }}
              style={{
                flex: 1,
                padding: "12px 0",
                border: "none",
                background: "none",
                fontWeight: 600,
                fontSize: 14,
                cursor: "pointer",
                color: tab === t ? C.text : C.sub,
                borderBottom:
                  tab === t ? `2px solid ${C.navy}` : "2px solid transparent",
              }}
            >
              {l}
            </button>
          ))}
        </div>
        <div style={{ padding: "24px 28px 20px" }}>
          <ErrMsg msg={err} />
          {tab === "signin" ? (
            <>
              <div style={{ fontWeight: 700, fontSize: 20, marginBottom: 4 }}>
                Welcome back
              </div>
              <div style={{ color: C.sub, fontSize: 13, marginBottom: 18 }}>
                Sign in with your university credentials
              </div>
              <input
                placeholder="University email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && doLogin()}
                style={{ ...boxStyle, marginBottom: 12 }}
              />
              <div style={{ position: "relative", marginBottom: 18 }}>
                <input
                  type={showP ? "text" : "password"}
                  placeholder="Password"
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && doLogin()}
                  style={{ ...boxStyle, paddingRight: 36 }}
                />
                <button
                  onClick={() => setShowP(!showP)}
                  style={{
                    position: "absolute",
                    right: 10,
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: C.sub,
                  }}
                >
                  👁
                </button>
              </div>
              <button
                onClick={doLogin}
                disabled={loading}
                style={{
                  width: "100%",
                  background: C.navy,
                  color: "#fff",
                  border: "none",
                  borderRadius: 8,
                  padding: "12px 0",
                  fontSize: 15,
                  fontWeight: 700,
                  cursor: "pointer",
                  opacity: loading ? 0.7 : 1,
                }}
              >
                {loading ? "Signing in…" : "Sign In"}
              </button>
              <div
                style={{
                  textAlign: "center",
                  marginTop: 14,
                  fontSize: 13,
                  color: C.sub,
                }}
              >
                No account?{" "}
                <span
                  onClick={() => setTab("register")}
                  style={{ fontWeight: 700, color: C.text, cursor: "pointer" }}
                >
                  Register
                </span>
              </div>
            </>
          ) : (
            <>
              <div style={{ fontWeight: 700, fontSize: 20, marginBottom: 14 }}>
                Create an account
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 10,
                  marginBottom: 12,
                }}
              >
                <input
                  placeholder="First name"
                  value={fn}
                  onChange={(e) => setFn(e.target.value)}
                  style={boxStyle}
                />
                <input
                  placeholder="Last name"
                  value={ln}
                  onChange={(e) => setLn(e.target.value)}
                  style={boxStyle}
                />
              </div>
              <input
                placeholder="University ID"
                value={uid}
                onChange={(e) => setUid(e.target.value)}
                style={{ ...boxStyle, marginBottom: 12 }}
              />
              <input
                placeholder="University email"
                value={re}
                onChange={(e) => setRe(e.target.value)}
                style={{ ...boxStyle, marginBottom: 12 }}
              />
              <div style={{ position: "relative", marginBottom: 12 }}>
                <input
                  type={showP ? "text" : "password"}
                  placeholder="Password (min 8)"
                  value={rp}
                  onChange={(e) => setRp(e.target.value)}
                  style={{ ...boxStyle, paddingRight: 36 }}
                />
                <button
                  onClick={() => setShowP(!showP)}
                  style={{
                    position: "absolute",
                    right: 10,
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: C.sub,
                  }}
                >
                  👁
                </button>
              </div>
              <input
                type="password"
                placeholder="Confirm password"
                value={rp2}
                onChange={(e) => setRp2(e.target.value)}
                style={{ ...boxStyle, marginBottom: 18 }}
              />
              <button
                onClick={doReg}
                disabled={loading}
                style={{
                  width: "100%",
                  background: C.navy,
                  color: "#fff",
                  border: "none",
                  borderRadius: 8,
                  padding: "12px 0",
                  fontSize: 15,
                  fontWeight: 700,
                  cursor: "pointer",
                  opacity: loading ? 0.7 : 1,
                }}
              >
                {loading ? "Creating…" : "Create Account"}
              </button>
              <div
                style={{
                  textAlign: "center",
                  marginTop: 14,
                  fontSize: 13,
                  color: C.sub,
                }}
              >
                Have an account?{" "}
                <span
                  onClick={() => setTab("signin")}
                  style={{ fontWeight: 700, color: C.text, cursor: "pointer" }}
                >
                  Sign In
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── PROFILE MODAL ────────────────────────────────────────────────────────────
function ProfileModal({ me, onClose, onUpdate, onLogout }) {
  const [tab, setTab] = useState("profile");
  const [fn, setFn] = useState(me?.firstName || ""),
    [ln, setLn] = useState(me?.lastName || "");
  const [phone, setPhone] = useState(me?.phone || ""),
    [addr, setAddr] = useState(me?.address || "");
  const [profLoading, setProfL] = useState(false),
    [profErr, setProfE] = useState("");
  const [curPass, setCurPass] = useState(""),
    [newPass, setNewPass] = useState(""),
    [confirmPass, setConfirmPass] = useState("");
  const [pwLoading, setPwL] = useState(false),
    [pwErr, setPwE] = useState(""),
    [pwOk, setPwOk] = useState(false);
  const picRef = useRef();

  const saveProfile = async () => {
    if (!fn || !ln) {
      setProfE("Name required");
      return;
    }
    setProfL(true);
    setProfE("");
    try {
      const u = await api.updateMe({
        firstName: fn,
        lastName: ln,
        phone,
        address: addr,
      });
      onUpdate(u);
      onClose();
    } catch (e) {
      setProfE(e.message);
    } finally {
      setProfL(false);
    }
  };
  const uploadPic = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const u = await api.uploadPfp(f);
      onUpdate(u);
    } catch (e) {
      alert(e.message);
    }
  };

  const changePassword = async () => {
    if (!curPass || !newPass || !confirmPass) {
      setPwE("All fields are required");
      return;
    }
    if (newPass.length < 8) {
      setPwE("New password must be at least 8 characters");
      return;
    }
    if (newPass !== confirmPass) {
      setPwE("New passwords do not match");
      return;
    }
    setPwL(true);
    setPwE("");
    try {
      await api.changePassword(curPass, newPass);
      setPwOk(true);
      // Backend invalidates JWT — log out after a short delay
      setTimeout(() => {
        onLogout();
      }, 2000);
    } catch (e) {
      setPwE(e.message);
    } finally {
      setPwL(false);
    }
  };

  return (
    <Modal title="My Profile" onClose={onClose} width={440}>
      <div
        style={{
          display: "flex",
          gap: 0,
          marginBottom: 20,
          borderBottom: `1px solid ${C.border}`,
        }}
      >
        {[
          ["profile", "Profile"],
          ["password", "Change Password"],
        ].map(([t, l]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              background: "none",
              border: "none",
              padding: "8px 18px",
              cursor: "pointer",
              fontWeight: tab === t ? 600 : 400,
              color: tab === t ? C.navy : C.sub,
              borderBottom:
                tab === t ? `2px solid ${C.navy}` : "2px solid transparent",
              fontSize: 14,
            }}
          >
            {l}
          </button>
        ))}
      </div>
      {tab === "profile" && (
        <>
          <ErrMsg msg={profErr} />
          <div
            style={{ textAlign: "center", marginBottom: 20, cursor: "pointer" }}
            onClick={() => picRef.current.click()}
          >
            <div style={{ position: "relative", display: "inline-block" }}>
              <Avatar
                name={`${me?.firstName} ${me?.lastName}`}
                size={64}
                url={me?.profilePictureUrl}
              />
              <div
                style={{
                  position: "absolute",
                  bottom: 0,
                  right: 0,
                  background: C.blue,
                  borderRadius: "50%",
                  width: 22,
                  height: 22,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#fff",
                  fontSize: 12,
                }}
              >
                ✏️
              </div>
            </div>
            <div style={{ fontSize: 11, color: C.sub, marginTop: 5 }}>
              Click to change photo
            </div>
            <input
              ref={picRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={uploadPic}
            />
          </div>
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
          >
            <Inp label="First Name" value={fn} onChange={setFn} required />
            <Inp label="Last Name" value={ln} onChange={setLn} required />
          </div>
          <Inp label="Phone" value={phone} onChange={setPhone} />
          <Inp label="Address" value={addr} onChange={setAddr} />
          <Inp label="Email" value={me?.email || ""} disabled />
          <Inp label="University ID" value={me?.universityId || ""} disabled />
          <div
            style={{
              display: "flex",
              gap: 10,
              justifyContent: "flex-end",
              marginTop: 8,
            }}
          >
            <Btn variant="secondary" onClick={onClose}>
              Cancel
            </Btn>
            <Btn onClick={saveProfile} loading={profLoading}>
              Save
            </Btn>
          </div>
        </>
      )}
      {tab === "password" && (
        <>
          <ErrMsg msg={pwErr} />
          {pwOk ? (
            <div
              style={{
                background: "#d1fae5",
                color: "#065f46",
                borderRadius: 8,
                padding: "16px",
                textAlign: "center",
                marginBottom: 16,
              }}
            >
              <div style={{ fontSize: 20, marginBottom: 6 }}>✓</div>
              <div style={{ fontWeight: 600 }}>
                Password changed successfully!
              </div>
              <div style={{ fontSize: 13, marginTop: 4 }}>
                You will be logged out in a moment…
              </div>
            </div>
          ) : (
            <>
              <Inp
                label="Current Password"
                type="password"
                value={curPass}
                onChange={setCurPass}
                required
              />
              <Inp
                label="New Password"
                type="password"
                value={newPass}
                onChange={setNewPass}
                placeholder="Minimum 8 characters"
                required
              />
              <Inp
                label="Confirm New Password"
                type="password"
                value={confirmPass}
                onChange={setConfirmPass}
                required
              />
              <div
                style={{
                  background: "#fffbeb",
                  border: `1px solid #fde68a`,
                  borderRadius: 6,
                  padding: "10px 12px",
                  fontSize: 12,
                  color: "#92400e",
                  marginBottom: 14,
                }}
              >
                ⚠️ Changing your password will log you out of this session.
              </div>
              <div
                style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}
              >
                <Btn variant="secondary" onClick={onClose}>
                  Cancel
                </Btn>
                <Btn
                  variant="orange"
                  onClick={changePassword}
                  loading={pwLoading}
                >
                  Change Password
                </Btn>
              </div>
            </>
          )}
        </>
      )}
    </Modal>
  );
}

// ─── NOTIFICATIONS ────────────────────────────────────────────────────────────
function NotificationsPage({ onCountChange }) {
  const { data, loading, error, reload } = useApi(() => api.myNotifications());
  const notifs = data?.content || [];
  const markRead = async (id) => {
    try {
      await api.markNotifRead(id);
      reload();
      onCountChange?.();
    } catch {}
  };
  const markAll = async () => {
    try {
      await api.markAllNotifsRead();
      reload();
      onCountChange?.();
    } catch {}
  };
  if (loading) return <Spin />;
  if (error) return <ErrView msg={error} onRetry={reload} />;
  return (
    <div style={{ padding: "24px 28px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 20,
        }}
      >
        <div>
          <div style={{ color: C.sub, fontSize: 13, marginBottom: 4 }}>
            ⓘ Information Board
          </div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
            Notifications
          </h1>
        </div>
        {notifs.some((n) => !n.isRead) && (
          <Btn variant="secondary" onClick={markAll}>
            Mark all as read
          </Btn>
        )}
      </div>
      {notifs.length === 0 ? (
        <Empty icon="🔔" msg="No notifications yet" />
      ) : (
        <div
          style={{
            background: "#fff",
            borderRadius: 10,
            border: `1px solid ${C.border}`,
            overflow: "hidden",
          }}
        >
          {notifs.map((n, i) => (
            <div
              key={n.id}
              onClick={() => !n.isRead && markRead(n.id)}
              style={{
                display: "flex",
                gap: 14,
                padding: "14px 16px",
                borderBottom:
                  i < notifs.length - 1 ? `1px solid ${C.border}` : "none",
                cursor: n.isRead ? "default" : "pointer",
                background: n.isRead ? "#fff" : "#f0f7ff",
              }}
            >
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: n.isRead ? "transparent" : C.blue,
                  flexShrink: 0,
                  marginTop: 5,
                }}
              />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: n.isRead ? 400 : 600 }}>
                  {n.message}
                </div>
                <div style={{ fontSize: 12, color: C.sub, marginTop: 3 }}>
                  {ago(n.createdAt)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── COURSES BOARD ────────────────────────────────────────────────────────────
function CoursesBoard({ onOpen }) {
  const { data, loading, error, reload } = useApi(() => api.myCourses());
  const [filter, setFilter] = useState("All");
  if (loading) return <Spin />;
  if (error) return <ErrView msg={error} onRetry={reload} />;
  const list = data || [];
  const facs = ["All", ...new Set(list.map((c) => c.faculty).filter(Boolean))];
  const shown =
    filter === "All" ? list : list.filter((c) => c.faculty === filter);
  return (
    <div style={{ padding: "24px 28px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginBottom: 16,
        }}
      >
        <div>
          <div style={{ color: C.sub, fontSize: 13, marginBottom: 4 }}>
            ⓘ Information Board
          </div>
          <h1 style={{ margin: "0 0 6px", fontSize: 22, fontWeight: 700 }}>
            My Courses
          </h1>
          <span style={{ fontSize: 13, color: C.sub }}>
            <span style={{ color: C.green }}>●</span>{" "}
            <b style={{ color: C.text }}>{list.length}</b> Enrolled
          </span>
        </div>
      </div>
      <div
        style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}
      >
        {facs.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            style={{
              padding: "5px 14px",
              borderRadius: 20,
              border: `1px solid ${filter === f ? C.navy : C.border}`,
              background: filter === f ? C.navy : "#fff",
              color: filter === f ? "#fff" : C.text,
              fontSize: 13,
              cursor: "pointer",
              fontWeight: filter === f ? 600 : 400,
            }}
          >
            {f}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <Empty icon="📚" msg="No courses enrolled yet" />
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))",
            gap: 16,
          }}
        >
          {shown.map((c) => (
            <CourseCard key={c.id} course={c} onClick={() => onOpen(c)} />
          ))}
        </div>
      )}
    </div>
  );
}

function CourseCard({ course, onClick, actions }) {
  const color = cc(course.title);
  return (
    <div
      onClick={onClick}
      style={{
        background: "#fff",
        borderRadius: 12,
        overflow: "hidden",
        boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
        cursor: "pointer",
        border: `1px solid ${C.border}`,
        transition: "transform 0.15s",
      }}
      onMouseOver={(e) =>
        (e.currentTarget.style.transform = "translateY(-2px)")
      }
      onMouseOut={(e) => (e.currentTarget.style.transform = "")}
    >
      <div style={{ background: color, padding: "14px 14px 12px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <TypeBadge type={course.sections?.[0]?.type || "LECTURE"} />
          {actions && (
            <div
              style={{ display: "flex", gap: 4 }}
              onClick={(e) => e.stopPropagation()}
            >
              {actions}
            </div>
          )}
        </div>
        <div
          style={{
            color: "#fff",
            fontWeight: 700,
            fontSize: 15,
            marginTop: 8,
            lineHeight: 1.3,
          }}
        >
          {course.title}
        </div>
        <div
          style={{
            color: "rgba(255,255,255,0.75)",
            fontSize: 11,
            marginTop: 3,
          }}
        >
          {course.semesterName}
        </div>
      </div>
      <div style={{ padding: "12px 14px" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            marginBottom: 4,
          }}
        >
          <Avatar name={course.professorName || "Prof"} size={26} />
          <div>
            <div style={{ fontWeight: 600, fontSize: 13 }}>
              {course.professorName}
            </div>
            <div style={{ fontSize: 11, color: C.sub }}>{course.faculty}</div>
          </div>
        </div>
        <div style={{ fontSize: 12, color: C.sub }}>
          📚 {course.credits} credits
        </div>
      </div>
    </div>
  );
}

// ─── STUDENT PAGES ────────────────────────────────────────────────────────────
// Shared session picker card used by both enroll and swap flows
function SessionPickerCard({ session, section, selected, onSelect }) {
  const DAY_SHORT = {
    MONDAY: "Mon",
    TUESDAY: "Tue",
    WEDNESDAY: "Wed",
    THURSDAY: "Thu",
    FRIDAY: "Fri",
    SATURDAY: "Sat",
    SUNDAY: "Sun",
  };
  return (
    <div
      onClick={() => onSelect(session.id)}
      style={{
        border: `2px solid ${selected ? C.blue : C.border}`,
        borderRadius: 10,
        padding: "14px 16px",
        cursor: "pointer",
        background: selected ? "#eff6ff" : "#fff",
        transition: "border-color 0.15s",
        marginBottom: 8,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          marginBottom: 8,
        }}
      >
        <div
          style={{
            width: 20,
            height: 20,
            borderRadius: "50%",
            border: `2px solid ${selected ? C.blue : "#d1d5db"}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          {selected && (
            <div
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                background: C.blue,
              }}
            />
          )}
        </div>
        <span style={{ fontWeight: 700, fontSize: 14 }}>{session.name}</span>
        {section && <TypeBadge type={section.type} />}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3,1fr)",
          gap: 8,
          paddingLeft: 30,
        }}
      >
        <div style={{ fontSize: 12 }}>
          <div style={{ color: C.sub, marginBottom: 2 }}>Day</div>
          <div style={{ fontWeight: 600 }}>
            {DAY_SHORT[session.dayOfWeek] || session.dayOfWeek}
          </div>
        </div>
        <div style={{ fontSize: 12 }}>
          <div style={{ color: C.sub, marginBottom: 2 }}>Time</div>
          <div style={{ fontWeight: 600 }}>
            {session.startTime}–{session.endTime}
          </div>
        </div>
        <div style={{ fontSize: 12 }}>
          <div style={{ color: C.sub, marginBottom: 2 }}>Room</div>
          <div style={{ fontWeight: 600 }}>{session.room || "TBA"}</div>
        </div>
        {session.professorName && (
          <div style={{ fontSize: 12, gridColumn: "1/-1" }}>
            <div style={{ color: C.sub, marginBottom: 2 }}>Instructor</div>
            <div style={{ fontWeight: 600 }}>{session.professorName}</div>
          </div>
        )}
        <div style={{ fontSize: 12 }}>
          <div style={{ color: C.sub, marginBottom: 2 }}>Capacity</div>
          <div style={{ fontWeight: 600 }}>
            {session.maxCapacity || "∞"} max
          </div>
        </div>
      </div>
    </div>
  );
}

// Modal shown when clicking Enroll — requires selecting exactly one session per section
function EnrollModal({ course, onClose, onDone }) {
  const {
    data: det,
    loading,
    error,
  } = useApi(() => api.getCourseDetails(course.id), [course.id]);
  const sections = det?.sections || [];

  // selectionMap: { sectionId -> sessionId }
  const [selectionMap, setSelectionMap] = useState({});
  const [enrolling, setEnrolling] = useState(false),
    [err, setErr] = useState("");

  const selectSession = (sectionId, sessionId) => {
    setSelectionMap((m) => ({ ...m, [sectionId]: sessionId }));
  };

  // All sections must have a session selected
  const allSelected =
    sections.length > 0 && sections.every((sec) => !!selectionMap[sec.id]);
  const selectedCount = Object.keys(selectionMap).length;

  const submit = async () => {
    if (!allSelected) {
      setErr(
        `Please select one session from each section (${selectedCount}/${sections.length} selected).`,
      );
      return;
    }
    setEnrolling(true);
    setErr("");
    try {
      // sessionIds is a Set<Long> on backend — send as array, backend accepts JSON array
      const sessionIds = Object.values(selectionMap);
      await api.enroll(course.id, { sessionIds });
      onDone();
    } catch (e) {
      setErr(e.message);
    } finally {
      setEnrolling(false);
    }
  };

  return (
    <Modal title={`Enroll — ${course.title}`} onClose={onClose} width={560}>
      {loading ? (
        <Spin />
      ) : error ? (
        <ErrView msg={error} />
      ) : (
        <>
          {/* Course summary */}
          <div
            style={{
              background: `linear-gradient(135deg,${cc(course.title)},${cc(course.title)}99)`,
              borderRadius: 8,
              padding: "14px 16px",
              color: "#fff",
              marginBottom: 20,
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>
              {course.title}
            </div>
            <div
              style={{
                display: "flex",
                gap: 16,
                fontSize: 12,
                opacity: 0.9,
                flexWrap: "wrap",
              }}
            >
              <span>👨‍🏫 {course.professorName}</span>
              <span>📚 {course.credits} credits</span>
              <span>📅 {course.semesterName}</span>
            </div>
            {det?.description && (
              <div
                style={{
                  fontSize: 12,
                  marginTop: 6,
                  opacity: 0.8,
                  lineHeight: 1.4,
                }}
              >
                {det.description}
              </div>
            )}
          </div>

          {sections.length === 0 ? (
            <Empty
              icon="📅"
              msg="No sessions are scheduled for this course yet."
            />
          ) : (
            <>
              <div
                style={{
                  fontSize: 12,
                  color: C.sub,
                  marginBottom: 16,
                  background: "#eff6ff",
                  padding: "10px 12px",
                  borderRadius: 6,
                  border: `1px solid #bfdbfe`,
                }}
              >
                ℹ️ This course has{" "}
                <b>
                  {sections.length} section{sections.length > 1 ? "s" : ""}
                </b>
                . You must select exactly one session from <b>each section</b>{" "}
                to enroll.
                <span
                  style={{ float: "right", fontWeight: 700, color: C.blue }}
                >
                  {selectedCount}/{sections.length} selected
                </span>
              </div>

              {sections.map((sec, si) => (
                <div key={sec.id} style={{ marginBottom: 20 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 10,
                    }}
                  >
                    <TypeBadge type={sec.type} />
                    <span style={{ fontWeight: 700, fontSize: 14 }}>
                      Section {si + 1}
                    </span>
                    {selectionMap[sec.id] ? (
                      <Badge
                        label="✓ Selected"
                        color="#d1fae5"
                        textColor="#065f46"
                      />
                    ) : (
                      <Badge
                        label="Required"
                        color="#fee2e2"
                        textColor={C.red}
                      />
                    )}
                  </div>
                  {(sec.sessions || []).length === 0 ? (
                    <div
                      style={{
                        color: C.sub,
                        fontSize: 13,
                        padding: "12px",
                        background: "#f9fafb",
                        borderRadius: 8,
                      }}
                    >
                      No sessions scheduled for this section.
                    </div>
                  ) : (
                    (sec.sessions || []).map((sess) => (
                      <SessionPickerCard
                        key={sess.id}
                        session={sess}
                        section={sec}
                        selected={selectionMap[sec.id] === sess.id}
                        onSelect={(sessionId) =>
                          selectSession(sec.id, sessionId)
                        }
                      />
                    ))
                  )}
                </div>
              ))}

              {err && <ErrMsg msg={err} />}
              <div
                style={{
                  display: "flex",
                  gap: 10,
                  justifyContent: "flex-end",
                  marginTop: 8,
                }}
              >
                <Btn variant="secondary" onClick={onClose}>
                  Cancel
                </Btn>
                <Btn
                  onClick={submit}
                  loading={enrolling}
                  disabled={!allSelected}
                >
                  Confirm Enrollment
                </Btn>
              </div>
            </>
          )}
        </>
      )}
    </Modal>
  );
}

function BrowseEnrollPage() {
  const { data: sems } = useApi(() => api.getActiveSemesters());
  const [search, setSearch] = useState(""),
    [semId, setSemId] = useState("");
  const [enrollingCourse, setEnrollingCourse] = useState(null); // course to enroll in (shows modal)
  const { data, loading, error, reload } = useApi(
    () => api.browseCourses(search, semId || undefined),
    [search, semId],
  );
  const courses = data?.content || [];

  return (
    <div style={{ padding: "24px 28px" }}>
      <div style={{ color: C.sub, fontSize: 13, marginBottom: 4 }}>
        ⓘ Information Board
      </div>
      <h1 style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 700 }}>
        Browse Courses
      </h1>
      <div style={{ color: C.sub, fontSize: 13, marginBottom: 18 }}>
        {data?.totalElements || 0} courses available
      </div>
      <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search courses or teachers…"
          style={{
            flex: 1,
            border: `1px solid ${C.border}`,
            borderRadius: 8,
            padding: "9px 14px",
            fontSize: 14,
            outline: "none",
          }}
        />
        <select
          value={semId}
          onChange={(e) => setSemId(e.target.value)}
          style={{
            border: `1px solid ${C.border}`,
            borderRadius: 8,
            padding: "9px 14px",
            fontSize: 14,
            outline: "none",
          }}
        >
          <option value="">All Semesters</option>
          {(sems || []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      {loading ? (
        <Spin />
      ) : error ? (
        <ErrView msg={error} onRetry={reload} />
      ) : (
        <div
          style={{
            background: "#fff",
            borderRadius: 10,
            border: `1px solid ${C.border}`,
            overflow: "hidden",
          }}
        >
          {courses.length === 0 ? (
            <Empty icon="🔍" msg="No courses found" />
          ) : (
            courses.map((c, i) => (
              <div
                key={c.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  padding: "14px 20px",
                  borderBottom:
                    i < courses.length - 1 ? `1px solid ${C.border}` : "none",
                }}
              >
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      alignItems: "center",
                      marginBottom: 4,
                    }}
                  >
                    <span style={{ fontWeight: 700, fontSize: 15 }}>
                      {c.title}
                    </span>
                    <Badge
                      label={c.faculty}
                      color="#f3f4f6"
                      textColor={C.sub}
                    />
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: 16,
                      fontSize: 13,
                      color: C.sub,
                    }}
                  >
                    <span style={{ color: C.blue }}>👨‍🏫 {c.professorName}</span>
                    <span>📚 {c.credits} cr</span>
                    <span>📅 {c.semesterName}</span>
                  </div>
                </div>
                <Btn
                  variant="blue"
                  onClick={() => setEnrollingCourse(c)}
                  style={{ fontSize: 12, padding: "6px 14px" }}
                >
                  Enroll
                </Btn>
              </div>
            ))
          )}
        </div>
      )}
      {enrollingCourse && (
        <EnrollModal
          course={enrollingCourse}
          onClose={() => setEnrollingCourse(null)}
          onDone={() => {
            setEnrollingCourse(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

function MyEnrollmentsPage() {
  const { data, loading, error, reload } = useApi(() => api.myEnrollments());
  const [dropping, setDropping] = useState({}),
    [swapping, setSwapping] = useState(null);
  const list = data || [];
  const drop = async (cid, title) => {
    if (!window.confirm(`Drop "${title}"? This cannot be undone.`)) return;
    setDropping((d) => ({ ...d, [cid]: true }));
    try {
      await api.dropCourse(cid);
      reload();
    } catch (e) {
      alert(e.message);
    } finally {
      setDropping((d) => ({ ...d, [cid]: false }));
    }
  };
  if (loading) return <Spin />;
  if (error) return <ErrView msg={error} onRetry={reload} />;
  return (
    <div style={{ padding: "24px 28px" }}>
      <div style={{ color: C.sub, fontSize: 13, marginBottom: 4 }}>
        ⓘ Information Board
      </div>
      <h1 style={{ margin: "0 0 20px", fontSize: 22, fontWeight: 700 }}>
        My Enrollments
      </h1>
      {list.length === 0 ? (
        <Empty icon="📋" msg="No active enrollments" />
      ) : (
        <div
          style={{
            background: "#fff",
            borderRadius: 10,
            border: `1px solid ${C.border}`,
            overflow: "hidden",
          }}
        >
          {list.map((e, i) => (
            <div
              key={e.id}
              style={{
                borderBottom:
                  i < list.length - 1 ? `1px solid ${C.border}` : "none",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "14px 20px",
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>
                    {e.courseTitle}
                  </div>
                  <div style={{ fontSize: 12, color: C.sub, marginTop: 2 }}>
                    Enrolled {fmtDate(e.enrolledAt)}
                    {e.sessionName && (
                      <span>
                        {" "}
                        · <b>Session:</b> {e.sessionName}
                      </span>
                    )}
                    {e.sessionDay && (
                      <span>
                        {" "}
                        · {e.sessionDay} {e.sessionStartTime}–{e.sessionEndTime}
                      </span>
                    )}
                    {e.sessionRoom && <span> · 📍 {e.sessionRoom}</span>}
                  </div>
                </div>
                <Badge
                  label={e.status}
                  color={e.status === "ENROLLED" ? "#d1fae5" : "#fee2e2"}
                  textColor={e.status === "ENROLLED" ? "#065f46" : C.red}
                />
                {e.status === "ENROLLED" && (
                  <>
                    <Btn
                      variant="secondary"
                      onClick={() => setSwapping(e)}
                      style={{ fontSize: 12, padding: "5px 10px" }}
                    >
                      Swap Session
                    </Btn>
                    <Btn
                      variant="danger"
                      onClick={() => drop(e.courseId, e.courseTitle)}
                      loading={!!dropping[e.courseId]}
                      style={{ fontSize: 12, padding: "5px 10px" }}
                    >
                      Drop
                    </Btn>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {swapping && (
        <SwapSessionModal
          enrollment={swapping}
          onClose={() => setSwapping(null)}
          onDone={() => {
            setSwapping(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

function SwapSessionModal({ enrollment, onClose, onDone }) {
  const {
    data: det,
    loading,
    error,
  } = useApi(
    () => api.getCourseDetails(enrollment.courseId),
    [enrollment.courseId],
  );
  const sections = det?.sections || [];
  const [selectionMap, setSelectionMap] = useState({});
  const [saving, setSaving] = useState(false),
    [err, setErr] = useState("");

  const allSelected =
    sections.length > 0 && sections.every((sec) => !!selectionMap[sec.id]);
  const selectedCount = Object.keys(selectionMap).length;

  const save = async () => {
    if (!allSelected) {
      setErr(
        `Select one session from each section (${selectedCount}/${sections.length} done).`,
      );
      return;
    }
    setSaving(true);
    setErr("");
    try {
      await api.updateEnrollment(enrollment.courseId, {
        sessionIds: Object.values(selectionMap),
      });
      onDone();
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={`Swap Sessions — ${enrollment.courseTitle}`}
      onClose={onClose}
      width={560}
    >
      {loading ? (
        <Spin />
      ) : error ? (
        <ErrView msg={error} />
      ) : (
        <>
          <div
            style={{
              fontSize: 12,
              color: C.sub,
              marginBottom: 16,
              background: "#fffbeb",
              padding: "10px 12px",
              borderRadius: 6,
              border: `1px solid #fde68a`,
            }}
          >
            ⚠️ Select a new session from <b>each section</b>. Your current
            sessions will be fully replaced.
            <span style={{ float: "right", fontWeight: 700, color: C.orange }}>
              {selectedCount}/{sections.length} selected
            </span>
          </div>
          {sections.length === 0 ? (
            <Empty icon="📅" msg="No sessions available." />
          ) : (
            sections.map((sec, si) => (
              <div key={sec.id} style={{ marginBottom: 20 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 10,
                  }}
                >
                  <TypeBadge type={sec.type} />
                  <span style={{ fontWeight: 700, fontSize: 14 }}>
                    Section {si + 1}
                  </span>
                  {selectionMap[sec.id] ? (
                    <Badge
                      label="✓ Selected"
                      color="#d1fae5"
                      textColor="#065f46"
                    />
                  ) : (
                    <Badge label="Required" color="#fee2e2" textColor={C.red} />
                  )}
                </div>
                {(sec.sessions || []).map((sess) => (
                  <SessionPickerCard
                    key={sess.id}
                    session={sess}
                    section={sec}
                    selected={selectionMap[sec.id] === sess.id}
                    onSelect={(sessionId) =>
                      setSelectionMap((m) => ({ ...m, [sec.id]: sessionId }))
                    }
                  />
                ))}
              </div>
            ))
          )}
          {err && <ErrMsg msg={err} />}
          <div
            style={{
              display: "flex",
              gap: 10,
              justifyContent: "flex-end",
              marginTop: 8,
            }}
          >
            <Btn variant="secondary" onClick={onClose}>
              Cancel
            </Btn>
            <Btn onClick={save} loading={saving} disabled={!allSelected}>
              Confirm Swap
            </Btn>
          </div>
        </>
      )}
    </Modal>
  );
}

function SchedulePage({ isProf }) {
  const { data, loading, error } = useApi(() =>
    isProf ? api.mySessions() : api.mySchedule(),
  );
  const DAYS = [
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
    "SUNDAY",
  ];
  const DS = {
    MONDAY: "Mon",
    TUESDAY: "Tue",
    WEDNESDAY: "Wed",
    THURSDAY: "Thu",
    FRIDAY: "Fri",
    SATURDAY: "Sat",
    SUNDAY: "Sun",
  };
  if (loading) return <Spin />;
  if (error) return <ErrView msg={error} />;
  const events = isProf ? data || [] : data?.events || [];
  const byDay = DAYS.reduce(
    (a, d) => ({ ...a, [d]: events.filter((e) => e.dayOfWeek === d) }),
    {},
  );
  return (
    <div style={{ padding: "24px 28px" }}>
      <div style={{ color: C.sub, fontSize: 13, marginBottom: 4 }}>
        ⓘ Information Board
      </div>
      <h1 style={{ margin: "0 0 20px", fontSize: 22, fontWeight: 700 }}>
        My Schedule
      </h1>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7,1fr)",
          gap: 8,
        }}
      >
        {DAYS.map((d) => (
          <div key={d}>
            <div
              style={{
                fontWeight: 700,
                fontSize: 12,
                color: C.sub,
                marginBottom: 8,
                textAlign: "center",
              }}
            >
              {DS[d]}
            </div>
            {byDay[d].length === 0 ? (
              <div
                style={{
                  border: `1px dashed ${C.border}`,
                  borderRadius: 8,
                  height: 56,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: C.border,
                  fontSize: 12,
                }}
              >
                —
              </div>
            ) : (
              byDay[d].map((ev, i) => (
                <div
                  key={i}
                  style={{
                    background: cc(ev.courseTitle || ev.name || "x"),
                    borderRadius: 8,
                    padding: "8px 10px",
                    marginBottom: 6,
                    color: "#fff",
                  }}
                >
                  <div
                    style={{ fontWeight: 600, fontSize: 12, lineHeight: 1.3 }}
                  >
                    {ev.courseTitle || ev.name}
                  </div>
                  <div style={{ fontSize: 11, opacity: 0.85 }}>
                    {ev.startTime}–{ev.endTime}
                  </div>
                  {ev.room && (
                    <div style={{ fontSize: 11, opacity: 0.75 }}>
                      📍{ev.room}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        ))}
      </div>
      {events.length === 0 && (
        <Empty icon="📅" msg="No schedule events found" />
      )}
    </div>
  );
}

function PendingTasksPage() {
  const { data, loading, error, reload } = useApi(() => api.myPendingTasks());
  if (loading) return <Spin />;
  if (error) return <ErrView msg={error} onRetry={reload} />;
  const tasks = data || [];
  return (
    <div style={{ padding: "24px 28px" }}>
      <div style={{ color: C.sub, fontSize: 13, marginBottom: 4 }}>
        ⓘ Information Board
      </div>
      <h1 style={{ margin: "0 0 20px", fontSize: 22, fontWeight: 700 }}>
        Pending Tasks
      </h1>
      {tasks.length === 0 ? (
        <Empty icon="✅" msg="All caught up!" />
      ) : (
        <div
          style={{
            background: "#fff",
            borderRadius: 10,
            border: `1px solid ${C.border}`,
            overflow: "hidden",
          }}
        >
          {tasks.map((t, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                gap: 14,
                padding: "14px 16px",
                borderBottom:
                  i < tasks.length - 1 ? `1px solid ${C.border}` : "none",
                alignItems: "center",
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  background: PTB[t.type] || "#f3f4f6",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <span style={{ fontSize: 18 }}>{PTI[t.type]}</span>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>
                  {t.taskTitle}
                </div>
                <div style={{ fontSize: 12, color: C.sub }}>
                  {t.courseTitle}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 12, color: C.red, fontWeight: 600 }}>
                  Due {fmtDT(t.dueDate)}
                </div>
                <div style={{ fontSize: 12, color: C.sub }}>
                  {t.maxPointsOrPassingScore} pts
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MySubmissionsPage() {
  const { data, loading, error, reload } = useApi(() => api.mySubmissions());
  if (loading) return <Spin />;
  if (error) return <ErrView msg={error} onRetry={reload} />;
  const subs = data?.content || [];
  return (
    <div style={{ padding: "24px 28px" }}>
      <div style={{ color: C.sub, fontSize: 13, marginBottom: 4 }}>
        ⓘ Information Board
      </div>
      <h1 style={{ margin: "0 0 20px", fontSize: 22, fontWeight: 700 }}>
        My Submissions
      </h1>
      {subs.length === 0 ? (
        <Empty icon="📤" msg="No submissions yet" />
      ) : (
        <div
          style={{
            background: "#fff",
            borderRadius: 10,
            border: `1px solid ${C.border}`,
            overflow: "hidden",
          }}
        >
          {subs.map((s, i) => (
            <div
              key={s.id}
              style={{
                padding: "14px 16px",
                borderBottom:
                  i < subs.length - 1 ? `1px solid ${C.border}` : "none",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>
                    Submission #{s.id}
                  </div>
                  <div style={{ fontSize: 12, color: C.sub }}>
                    Submitted {fmtDT(s.submittedAt)}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  {s.score != null ? (
                    <div
                      style={{ fontWeight: 700, color: C.green, fontSize: 16 }}
                    >
                      {s.score} pts
                    </div>
                  ) : (
                    <Badge
                      label="Pending"
                      color="#fef3c7"
                      textColor={C.orange}
                    />
                  )}
                  {s.gradedAt && (
                    <div style={{ fontSize: 11, color: C.sub }}>
                      Graded {fmtDate(s.gradedAt)}
                    </div>
                  )}
                </div>
              </div>
              {s.professorFeedback && (
                <div
                  style={{
                    fontSize: 13,
                    color: C.sub,
                    marginTop: 6,
                    padding: "6px 10px",
                    background: "#f9fafb",
                    borderRadius: 6,
                  }}
                >
                  💬 {s.professorFeedback}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function GradeBook() {
  const { data, loading, error, reload } = useApi(() => api.myGrades());
  const gc = (g) =>
    g === "A" ? C.green : g === "B" ? C.blue : g === "C" ? C.orange : C.red;
  if (loading) return <Spin />;
  if (error) return <ErrView msg={error} onRetry={reload} />;
  const list = data || [];
  return (
    <div style={{ padding: "24px 28px" }}>
      <div style={{ color: C.sub, fontSize: 13, marginBottom: 4 }}>
        ⓘ Information Board
      </div>
      <h1 style={{ margin: "0 0 20px", fontSize: 22, fontWeight: 700 }}>
        Grade Book
      </h1>
      {list.length === 0 ? (
        <Empty icon="📊" msg="No grades recorded yet" />
      ) : (
        <div
          style={{
            background: "#fff",
            borderRadius: 10,
            border: `1px solid ${C.border}`,
            overflow: "hidden",
          }}
        >
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#f9fafb" }}>
                {["COURSE", "SEMESTER", "SCORE", "GRADE"].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "10px 16px",
                      textAlign: "left",
                      fontSize: 11,
                      fontWeight: 700,
                      color: C.sub,
                      letterSpacing: 0.5,
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((r, i) => (
                <tr key={i} style={{ borderTop: `1px solid ${C.border}` }}>
                  <td style={{ padding: "12px 16px" }}>
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 8 }}
                    >
                      <div
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: "50%",
                          background: cc(r.courseTitle),
                        }}
                      />
                      <span style={{ fontWeight: 500 }}>{r.courseTitle}</span>
                    </div>
                  </td>
                  <td style={{ padding: "12px 16px", color: C.sub }}>
                    {r.semesterName}
                  </td>
                  <td style={{ padding: "12px 16px" }}>
                    {r.finalScore != null ? (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <div
                          style={{
                            width: 80,
                            height: 6,
                            borderRadius: 3,
                            background: "#e5e7eb",
                          }}
                        >
                          <div
                            style={{
                              width: `${Math.min(r.finalScore, 100)}%`,
                              height: "100%",
                              borderRadius: 3,
                              background: gc(r.finalGrade),
                            }}
                          />
                        </div>
                        <span
                          style={{ fontWeight: 700, color: gc(r.finalGrade) }}
                        >
                          {r.finalScore}%
                        </span>
                      </div>
                    ) : (
                      <span style={{ color: C.sub }}>Pending</span>
                    )}
                  </td>
                  <td
                    style={{
                      padding: "12px 16px",
                      fontWeight: 700,
                      color: gc(r.finalGrade),
                      fontSize: 16,
                    }}
                  >
                    {r.finalGrade || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── PROFESSOR DIRECTORY ──────────────────────────────────────────────────────
function ProfessorDirectoryPage() {
  const [search, setSearch] = useState(""),
    [selected, setSelected] = useState(null);
  const { data, loading, error, reload } = useApi(
    () => api.searchProfessors(search),
    [search],
  );
  const profs = data?.content || [];
  if (selected)
    return (
      <ProfessorDetailPage prof={selected} onBack={() => setSelected(null)} />
    );
  return (
    <div style={{ padding: "24px 28px" }}>
      <div style={{ color: C.sub, fontSize: 13, marginBottom: 4 }}>
        ⓘ Information Board
      </div>
      <h1 style={{ margin: "0 0 18px", fontSize: 22, fontWeight: 700 }}>
        Professor Directory
      </h1>
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search professors…"
        style={{
          border: `1px solid ${C.border}`,
          borderRadius: 8,
          padding: "9px 14px",
          fontSize: 14,
          outline: "none",
          width: "100%",
          maxWidth: 400,
          marginBottom: 20,
        }}
      />
      {loading ? (
        <Spin />
      ) : error ? (
        <ErrView msg={error} onRetry={reload} />
      ) : profs.length === 0 ? (
        <Empty icon="👨‍🏫" msg="No professors found" />
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill,minmax(240px,1fr))",
            gap: 14,
          }}
        >
          {profs.map((p) => (
            <div
              key={p.id}
              onClick={() => setSelected(p)}
              style={{
                background: "#fff",
                borderRadius: 10,
                border: `1px solid ${C.border}`,
                padding: 20,
                cursor: "pointer",
                transition: "border-color 0.15s",
              }}
              onMouseOver={(e) => (e.currentTarget.style.borderColor = C.blue)}
              onMouseOut={(e) => (e.currentTarget.style.borderColor = C.border)}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 12,
                }}
              >
                <Avatar
                  name={`${p.firstName} ${p.lastName}`}
                  size={44}
                  url={p.profilePictureUrl}
                />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {p.firstName} {p.lastName}
                  </div>
                  <div style={{ fontSize: 12, color: C.sub }}>
                    {p.department || p.faculty || "Faculty"}
                  </div>
                </div>
              </div>
              {p.title && (
                <div style={{ fontSize: 13, color: C.sub, marginBottom: 4 }}>
                  {p.title}
                </div>
              )}
              {p.office && (
                <div style={{ fontSize: 13, color: C.sub }}>📍 {p.office}</div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ProfessorDetailPage({ prof, onBack }) {
  const { data: det } = useApi(() => api.getProfessorById(prof.id), [prof.id]);
  const { data: sems } = useApi(() => api.getActiveSemesters());
  const [semId, setSemId] = useState("");
  const { data: courses, loading: cL } = useApi(
    () =>
      semId ? api.getProfessorCourses(prof.id, semId) : Promise.resolve(null),
    [prof.id, semId],
  );
  const p = det || prof;
  return (
    <div style={{ padding: "24px 28px" }}>
      <button
        onClick={onBack}
        style={{
          background: "none",
          border: "none",
          color: C.blue,
          cursor: "pointer",
          fontSize: 13,
          marginBottom: 16,
        }}
      >
        ← Directory
      </button>
      <div
        style={{
          background: C.navy,
          borderRadius: 12,
          padding: "24px 28px",
          color: "#fff",
          display: "flex",
          gap: 20,
          alignItems: "center",
          marginBottom: 24,
        }}
      >
        <Avatar
          name={`${p.firstName} ${p.lastName}`}
          size={64}
          url={p.profilePictureUrl}
        />
        <div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>
            {p.firstName} {p.lastName}
          </div>
          {p.title && (
            <div style={{ opacity: 0.8, fontSize: 14 }}>{p.title}</div>
          )}
          {p.department && (
            <div style={{ opacity: 0.7, fontSize: 13 }}>{p.department}</div>
          )}
          {p.office && (
            <div style={{ opacity: 0.7, fontSize: 13 }}>📍 {p.office}</div>
          )}
        </div>
      </div>
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 10 }}>
          Courses by Semester
        </div>
        <select
          value={semId}
          onChange={(e) => setSemId(e.target.value)}
          style={{
            border: `1px solid ${C.border}`,
            borderRadius: 8,
            padding: "8px 14px",
            fontSize: 14,
            outline: "none",
            marginBottom: 14,
          }}
        >
          <option value="">Select a semester</option>
          {(sems || []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        {cL ? (
          <Spin />
        ) : courses && (courses.content || []).length === 0 ? (
          <Empty icon="📚" msg="No courses this semester" />
        ) : (
          courses && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))",
                gap: 12,
              }}
            >
              {(courses.content || []).map((c) => (
                <CourseCard key={c.id} course={c} onClick={() => {}} />
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
}

// ─── COURSE STREAM ────────────────────────────────────────────────────────────
function CourseStream({ course, onOpen, isProf, me, onCreatePost }) {
  const [filter, setFilter] = useState("ALL");
  const { data, loading, error, reload } = useApi(
    () => api.getPosts(course.id, filter === "ALL" ? null : filter),
    [course.id, filter],
  );
  const posts = data?.content || [];
  const color = cc(course.title);
  const byWeek = posts.reduce((a, p) => {
    const w = p.week || 0;
    if (!a[w]) a[w] = [];
    a[w].push(p);
    return a;
  }, {});
  const weeks = Object.keys(byWeek).sort((a, b) => b - a);
  if (loading) return <Spin />;
  if (error) return <ErrView msg={error} onRetry={reload} />;
  return (
    <div style={{ display: "flex" }}>
      <div style={{ flex: 1, overflow: "auto" }}>
        <div
          style={{
            background: `linear-gradient(135deg,${color} 0%,${color}cc 100%)`,
            padding: "24px 28px 20px",
            color: "#fff",
          }}
        >
          <div style={{ marginBottom: 8 }}>
            <TypeBadge type={course.sections?.[0]?.type || "LECTURE"} />
          </div>
          <h1 style={{ margin: "0 0 4px", fontSize: 26, fontWeight: 700 }}>
            {course.title}
          </h1>
          <div style={{ fontSize: 13, opacity: 0.85 }}>
            {course.semesterName}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              marginTop: 14,
            }}
          >
            <Avatar name={course.professorName || "Prof"} size={34} />
            <div>
              <div style={{ fontWeight: 600 }}>{course.professorName}</div>
              <div style={{ fontSize: 12, opacity: 0.75 }}>
                Course Instructor
              </div>
            </div>
          </div>
        </div>
        <div
          style={{
            padding: "14px 28px 0",
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          {["ALL", "ANNOUNCEMENT", "ASSIGNMENT", "MATERIAL", "QUIZ"].map(
            (f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                style={{
                  padding: "4px 12px",
                  borderRadius: 20,
                  border: `1px solid ${filter === f ? C.navy : C.border}`,
                  background: filter === f ? C.navy : "#fff",
                  color: filter === f ? "#fff" : C.text,
                  fontSize: 12,
                  cursor: "pointer",
                  fontWeight: filter === f ? 600 : 400,
                }}
              >
                {f === "ALL"
                  ? "All"
                  : f === "QUIZ"
                    ? "Quizzes"
                    : f.charAt(0) + f.slice(1).toLowerCase() + "s"}
              </button>
            ),
          )}
          {isProf && (
            <>
              <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
                {["Announcement", "Assignment", "Material", "Quiz"].map((t) => (
                  <Btn
                    key={t}
                    variant="secondary"
                    onClick={() => onCreatePost(t)}
                    style={{ fontSize: 12, padding: "5px 12px" }}
                  >
                    + {t}
                  </Btn>
                ))}
              </div>
            </>
          )}
        </div>
        <div style={{ padding: "16px 28px" }}>
          {weeks.length === 0 && <Empty icon="📝" msg="No posts yet" />}
          {weeks.map((week) => (
            <div key={week} style={{ marginBottom: 24 }}>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: C.sub,
                  marginBottom: 12,
                }}
              >
                Week {week}
              </div>
              <div
                style={{ display: "flex", flexDirection: "column", gap: 12 }}
              >
                {byWeek[week].map((post) => (
                  <StreamCard
                    key={post.id}
                    post={post}
                    onClick={() => onOpen(post)}
                    isProf={isProf}
                    courseId={course.id}
                    onDelete={reload}
                    onEdit={isProf ? (p) => onCreatePost("edit", p) : null}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div
        style={{
          width: 220,
          padding: "20px 16px",
          background: "#fff",
          borderLeft: `1px solid ${C.border}`,
          flexShrink: 0,
        }}
      >
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
          Course Info
        </div>
        <div style={{ fontSize: 13, color: C.sub, marginBottom: 6 }}>
          📚 Credits{" "}
          <b style={{ color: C.text, float: "right" }}>{course.credits}</b>
        </div>
        <div
          style={{
            fontSize: 13,
            color: C.sub,
            marginBottom: 6,
            overflow: "hidden",
          }}
        >
          📅{" "}
          <span style={{ float: "right", fontSize: 11, color: C.text }}>
            {course.semesterName}
          </span>
        </div>
        {posts.filter((p) => p.dueDate && new Date(p.dueDate) > new Date())
          .length > 0 && (
          <>
            <div
              style={{
                fontSize: 13,
                fontWeight: 600,
                marginBottom: 10,
                marginTop: 16,
              }}
            >
              Upcoming
            </div>
            {posts
              .filter((p) => p.dueDate && new Date(p.dueDate) > new Date())
              .slice(0, 4)
              .map((p) => (
                <div
                  key={p.id}
                  style={{ marginBottom: 10, cursor: "pointer" }}
                  onClick={() => onOpen(p)}
                >
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{p.title}</div>
                  <div style={{ fontSize: 11, color: C.red }}>
                    Due {fmtDate(p.dueDate)}
                  </div>
                </div>
              ))}
          </>
        )}
      </div>
    </div>
  );
}

function StreamCard({ post, onClick, isProf, courseId, onDelete, onEdit }) {
  const del = async (e) => {
    e.stopPropagation();
    if (!window.confirm("Delete this post?")) return;
    try {
      await api.deletePost(courseId, post.id);
      onDelete?.();
    } catch (e) {
      alert(e.message);
    }
  };
  return (
    <div
      onClick={onClick}
      style={{
        background: "#fff",
        borderRadius: 10,
        border: `1px solid ${C.border}`,
        padding: 16,
        cursor: "pointer",
      }}
      onMouseOver={(e) => (e.currentTarget.style.borderColor = C.blue)}
      onMouseOut={(e) => (e.currentTarget.style.borderColor = C.border)}
    >
      <div style={{ display: "flex", gap: 14 }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 8,
            background: PTB[post.type] || "#f3f4f6",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: 18 }}>{PTI[post.type] || "📋"}</span>
        </div>
        <div style={{ flex: 1 }}>
          <div
            style={{
              display: "flex",
              gap: 8,
              alignItems: "center",
              marginBottom: 4,
              flexWrap: "wrap",
            }}
          >
            <Badge
              label={post.type}
              color={PTB[post.type]}
              textColor={PTC[post.type]}
            />
            {post.dueDate && (
              <span style={{ color: C.red, fontSize: 12, fontWeight: 600 }}>
                Due {fmtDT(post.dueDate)}
              </span>
            )}
            <span style={{ fontSize: 12, color: C.sub, marginLeft: "auto" }}>
              {fmtDate(post.createdAt)}
            </span>
            {isProf && (
              <div
                style={{ display: "flex", gap: 4 }}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit?.(post);
                  }}
                  style={{
                    background: "#eff6ff",
                    border: "none",
                    color: C.blue,
                    borderRadius: 4,
                    padding: "2px 8px",
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  Edit
                </button>
                <button
                  onClick={del}
                  style={{
                    background: "#fee2e2",
                    border: "none",
                    color: C.red,
                    borderRadius: 4,
                    padding: "2px 8px",
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  Delete
                </button>
              </div>
            )}
          </div>
          <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>
            {post.title}
          </div>
          <div style={{ fontSize: 13, color: C.sub, lineHeight: 1.5 }}>
            {post.body?.slice(0, 160)}
            {post.body?.length > 160 ? "…" : ""}
          </div>
          <div
            style={{
              display: "flex",
              gap: 14,
              marginTop: 10,
              fontSize: 12,
              color: C.sub,
            }}
          >
            {post.attachments?.length > 0 && (
              <span>📎 {post.attachments.length}</span>
            )}
            {post.maxPoints && <span>⭐ {post.maxPoints} pts</span>}
            {post.timeLimitMinutes && (
              <span>⏱ {post.timeLimitMinutes} min</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── CREATE / EDIT POST MODAL ─────────────────────────────────────────────────
function CreatePostModal({ type, courseId, editPost, onClose, onDone }) {
  const isEdit = !!editPost;
  const [title, setTitle] = useState(editPost?.title || "");
  const [body, setBody] = useState(editPost?.body || "");
  const [week, setWeek] = useState(String(editPost?.week || 1));
  const [vis, setVis] = useState(editPost?.visibility || "ENROLLED_ONLY");
  const [dueDate, setDueDate] = useState(
    editPost?.dueDate ? editPost.dueDate.slice(0, 16) : "",
  );
  const [maxPts, setMaxPts] = useState(String(editPost?.maxPoints || 100));
  const [tLimit, setTLimit] = useState(
    String(editPost?.timeLimitMinutes || 20),
  );
  const [passScore, setPassScore] = useState(
    String(editPost?.passingScore || 10),
  );
  const [qs, setQs] = useState(
    editPost?.questions || [
      {
        type: "MULTIPLE_CHOICE",
        text: "",
        points: 2,
        options: ["", "", "", ""],
        correctOptionIndices: [0],
      },
    ],
  );
  const [loading, setL] = useState(false),
    [err, setE] = useState("");
  const addQ = () =>
    setQs([
      ...qs,
      {
        type: "MULTIPLE_CHOICE",
        text: "",
        points: 2,
        options: ["", "", "", ""],
        correctOptionIndices: [0],
      },
    ]);
  const updQ = (i, f, v) => {
    const q = [...qs];
    q[i] = { ...q[i], [f]: v };
    setQs(q);
  };
  const updOpt = (qi, oi, v) => {
    const q = [...qs];
    q[qi].options[oi] = v;
    setQs(q);
  };
  const submit = async () => {
    if (!title || !body) {
      setE("Title and body are required");
      return;
    }
    setL(true);
    setE("");
    try {
      const base = {
        title,
        body,
        week: parseInt(week),
        visibility: vis,
        attachmentKeys: [],
      };
      if (isEdit) {
        if (type === "Announcement")
          await api.updateAnnouncement(courseId, editPost.id, base);
        else if (type === "Material")
          await api.updateMaterial(courseId, editPost.id, base);
        else if (type === "Assignment")
          await api.updateAssignment(courseId, editPost.id, {
            ...base,
            dueDate: new Date(dueDate).toISOString(),
            maxPoints: parseInt(maxPts),
          });
        else if (type === "Quiz")
          await api.updateQuiz(courseId, editPost.id, {
            ...base,
            dueDate: new Date(dueDate).toISOString(),
            timeLimitMinutes: parseInt(tLimit),
            passingScore: parseInt(passScore),
            questions: qs.filter((q) => q.text),
          });
      } else {
        if (type === "Announcement")
          await api.createAnnouncement(courseId, base);
        else if (type === "Material") await api.createMaterial(courseId, base);
        else if (type === "Assignment")
          await api.createAssignment(courseId, {
            ...base,
            dueDate: new Date(dueDate).toISOString(),
            maxPoints: parseInt(maxPts),
          });
        else if (type === "Quiz")
          await api.createQuiz(courseId, {
            ...base,
            dueDate: new Date(dueDate).toISOString(),
            timeLimitMinutes: parseInt(tLimit),
            passingScore: parseInt(passScore),
            shuffleQuestions: false,
            questions: qs.filter((q) => q.text),
          });
      }
      onDone();
      onClose();
    } catch (e) {
      setE(e.message);
    } finally {
      setL(false);
    }
  };
  return (
    <Modal
      title={`${isEdit ? "Edit" : "Create"} ${type}`}
      onClose={onClose}
      width={600}
    >
      <ErrMsg msg={err} />
      <Inp label="Title" value={title} onChange={setTitle} required />
      <Inp label="Body" value={body} onChange={setBody} required rows={3} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Inp label="Week" type="number" value={week} onChange={setWeek} />
        <Sel label="Visibility" value={vis} onChange={setVis}>
          <option value="ENROLLED_ONLY">Enrolled Only</option>
          <option value="FACULTY_ONLY">Faculty Only</option>
          <option value="PUBLIC">Public</option>
        </Sel>
      </div>
      {(type === "Assignment" || type === "Quiz") && (
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
        >
          <Inp
            label="Due Date"
            type="datetime-local"
            value={dueDate}
            onChange={setDueDate}
            required
          />
          {type === "Assignment" && (
            <Inp
              label="Max Points"
              type="number"
              value={maxPts}
              onChange={setMaxPts}
            />
          )}
          {type === "Quiz" && (
            <>
              <Inp
                label="Time Limit (min)"
                type="number"
                value={tLimit}
                onChange={setTLimit}
              />
              <Inp
                label="Passing Score"
                type="number"
                value={passScore}
                onChange={setPassScore}
              />
            </>
          )}
        </div>
      )}
      {type === "Quiz" && (
        <div>
          <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 12 }}>
            Questions
          </div>
          {qs.map((q, qi) => (
            <div
              key={qi}
              style={{
                border: `1px solid ${C.border}`,
                borderRadius: 8,
                padding: 14,
                marginBottom: 10,
              }}
            >
              <div
                style={{
                  display: "flex",
                  gap: 8,
                  marginBottom: 8,
                  alignItems: "center",
                }}
              >
                <span
                  style={{
                    background: C.blue,
                    color: "#fff",
                    borderRadius: "50%",
                    width: 22,
                    height: 22,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 12,
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  Q{qi + 1}
                </span>
                <select
                  value={q.type}
                  onChange={(e) => updQ(qi, "type", e.target.value)}
                  style={{
                    border: `1px solid ${C.border}`,
                    borderRadius: 6,
                    padding: "4px 8px",
                    fontSize: 13,
                    outline: "none",
                  }}
                >
                  <option value="MULTIPLE_CHOICE">Multiple Choice</option>
                  <option value="TRUE_FALSE">True/False</option>
                  <option value="SHORT_ANSWER">Short Answer</option>
                </select>
                <input
                  type="number"
                  value={q.points}
                  onChange={(e) =>
                    updQ(qi, "points", parseInt(e.target.value) || 1)
                  }
                  style={{
                    width: 60,
                    border: `1px solid ${C.border}`,
                    borderRadius: 6,
                    padding: "4px 8px",
                    fontSize: 13,
                    outline: "none",
                  }}
                  placeholder="Pts"
                />
                {qs.length > 1 && (
                  <button
                    onClick={() => setQs(qs.filter((_, j) => j !== qi))}
                    style={{
                      marginLeft: "auto",
                      background: "#fee2e2",
                      border: "none",
                      color: C.red,
                      borderRadius: 6,
                      padding: "3px 8px",
                      cursor: "pointer",
                      fontSize: 12,
                    }}
                  >
                    Remove
                  </button>
                )}
              </div>
              <Inp
                placeholder="Question text…"
                value={q.text}
                onChange={(v) => updQ(qi, "text", v)}
              />
              {q.type !== "SHORT_ANSWER" &&
                q.options.map((opt, oi) => (
                  <div
                    key={oi}
                    style={{
                      display: "flex",
                      gap: 8,
                      alignItems: "center",
                      marginBottom: 6,
                    }}
                  >
                    <input
                      type="radio"
                      checked={!!q.correctOptionIndices?.includes(oi)}
                      onChange={() => updQ(qi, "correctOptionIndices", [oi])}
                      style={{ flexShrink: 0 }}
                    />
                    <input
                      value={opt}
                      onChange={(e) => updOpt(qi, oi, e.target.value)}
                      placeholder={`Option ${String.fromCharCode(65 + oi)}`}
                      style={{
                        flex: 1,
                        border: `1px solid ${C.border}`,
                        borderRadius: 6,
                        padding: "6px 10px",
                        fontSize: 13,
                        outline: "none",
                      }}
                    />
                  </div>
                ))}
            </div>
          ))}
          <Btn variant="secondary" onClick={addQ} style={{ width: "100%" }}>
            + Add Question
          </Btn>
        </div>
      )}
      <div
        style={{
          display: "flex",
          gap: 10,
          justifyContent: "flex-end",
          marginTop: 16,
        }}
      >
        <Btn variant="secondary" onClick={onClose}>
          Cancel
        </Btn>
        <Btn onClick={submit} loading={loading}>
          {isEdit ? "Save Changes" : `Create ${type}`}
        </Btn>
      </div>
    </Modal>
  );
}

function QuickPostModal({ type, onClose, courses }) {
  const [cid, setCid] = useState(""),
    [open, setOpen] = useState(false);
  if (open && cid)
    return (
      <CreatePostModal
        type={type}
        courseId={cid}
        onClose={onClose}
        onDone={onClose}
      />
    );
  return (
    <Modal title={`Create ${type}`} onClose={onClose} width={420}>
      <Sel label="Select Course" value={cid} onChange={setCid} required>
        <option value="">Select a course</option>
        {courses.map((c) => (
          <option key={c.id} value={c.id}>
            {c.title}
          </option>
        ))}
      </Sel>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <Btn variant="secondary" onClick={onClose}>
          Cancel
        </Btn>
        <Btn
          onClick={() => {
            if (!cid) {
              alert("Select a course");
              return;
            }
            setOpen(true);
          }}
        >
          Continue
        </Btn>
      </div>
    </Modal>
  );
}

// ─── ITEM DETAIL ──────────────────────────────────────────────────────────────
function ItemDetail({ post, course, onBack, isProf, me, onStartQuiz }) {
  const {
    data: cd,
    loading: cl,
    reload: rc,
  } = useApi(() => api.getComments(course.id, post.id), [course.id, post.id]);
  const { data: mySub, reload: reloadSub } = useApi(
    () =>
      ["ASSIGNMENT", "QUIZ"].includes(post.type)
        ? api.getMySubmission(course.id, post.id).catch(() => null)
        : Promise.resolve(null),
    [course.id, post.id, post.type],
  );
  const comments = cd?.content || [];
  const [comment, setComment] = useState(""),
    [posting, setPosting] = useState(false);
  const [file, setFile] = useState(null),
    [submitting, setSubmitting] = useState(false);
  const [editingCmt, setEditingCmt] = useState(null),
    [editBody, setEditBody] = useState("");
  const fileRef = useRef();

  const postCmt = async () => {
    if (!comment.trim()) return;
    setPosting(true);
    try {
      await api.addComment(course.id, post.id, comment);
      setComment("");
      rc();
    } catch (e) {
      alert(e.message);
    } finally {
      setPosting(false);
    }
  };
  const delCmt = async (cmid) => {
    if (!window.confirm("Delete comment?")) return;
    try {
      await api.deleteComment(course.id, post.id, cmid);
      rc();
    } catch (e) {
      alert(e.message);
    }
  };
  const saveCmt = async (cmid) => {
    try {
      await api.updateComment(course.id, post.id, cmid, editBody);
      setEditingCmt(null);
      rc();
    } catch (e) {
      alert(e.message);
    }
  };

  const submitAssignment = async () => {
    setSubmitting(true);
    try {
      const sub = await api.submitAssignment(course.id, post.id, {
        attachmentKeys: [],
      });
      if (file)
        await api.addSubmissionAttachment(course.id, post.id, sub.id, file);
      reloadSub();
      setFile(null);
      alert("Assignment submitted!");
    } catch (e) {
      alert(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: "flex", padding: "24px 28px", gap: 24 }}>
      <div style={{ flex: 1 }}>
        <button
          onClick={onBack}
          style={{
            background: "none",
            border: "none",
            color: C.blue,
            cursor: "pointer",
            fontSize: 13,
            marginBottom: 16,
          }}
        >
          ← Back to Stream
        </button>
        <div
          style={{
            background: C.blue,
            borderRadius: 12,
            padding: "20px 24px",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            gap: 16,
            marginBottom: 20,
          }}
        >
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 10,
              background: "rgba(255,255,255,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 22,
            }}
          >
            {PTI[post.type] || "📋"}
          </div>
          <div>
            <div
              style={{
                fontSize: 12,
                opacity: 0.8,
                textTransform: "uppercase",
                fontWeight: 600,
              }}
            >
              {post.type}
            </div>
            <div style={{ fontSize: 20, fontWeight: 700 }}>{post.title}</div>
          </div>
        </div>
        <div
          style={{
            background: "#fff",
            borderRadius: 10,
            border: `1px solid ${C.border}`,
            padding: 20,
            marginBottom: 16,
          }}
        >
          <div
            style={{
              display: "flex",
              gap: 12,
              alignItems: "center",
              marginBottom: 14,
              flexWrap: "wrap",
            }}
          >
            <Avatar name={post.authorName || "Prof"} size={32} />
            <span style={{ fontWeight: 600 }}>{post.authorName}</span>
            <span style={{ color: C.sub, fontSize: 12 }}>
              · {fmtDate(post.createdAt)}
            </span>
            {post.dueDate && (
              <Badge
                label={`Due ${fmtDT(post.dueDate)}`}
                color="#fee2e2"
                textColor={C.red}
              />
            )}
            {post.maxPoints && (
              <Badge
                label={`${post.maxPoints} pts`}
                color="#d1fae5"
                textColor="#065f46"
              />
            )}
            {post.timeLimitMinutes && (
              <Badge
                label={`${post.timeLimitMinutes} min`}
                color="#ede9fe"
                textColor="#6d28d9"
              />
            )}
          </div>
          <p style={{ color: C.text, lineHeight: 1.6, margin: "0 0 16px" }}>
            {post.body}
          </p>
          {post.attachments?.length > 0 && (
            <div>
              <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 10 }}>
                ATTACHMENTS
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                {post.attachments.map((a) => (
                  <div
                    key={a.id}
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    <a
                      href={a.url}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        border: `1px solid ${C.border}`,
                        borderRadius: 8,
                        padding: "7px 12px",
                        fontSize: 13,
                        textDecoration: "none",
                        color: C.text,
                      }}
                    >
                      <span
                        style={{
                          background: "#fee2e2",
                          color: "#dc2626",
                          borderRadius: 4,
                          padding: "2px 5px",
                          fontSize: 10,
                          fontWeight: 700,
                        }}
                      >
                        {a.originalFileName?.split(".").pop()?.toUpperCase()}
                      </span>
                      <span>{a.originalFileName}</span>
                    </a>
                    {isProf && (
                      <button
                        onClick={async () => {
                          try {
                            await api.removePostAttachment(
                              course.id,
                              post.id,
                              a.id,
                            );
                            alert("Removed.");
                          } catch (e) {
                            alert(e.message);
                          }
                        }}
                        style={{
                          background: "none",
                          border: "none",
                          color: C.red,
                          cursor: "pointer",
                          fontSize: 16,
                        }}
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          {isProf && (
            <div style={{ marginTop: 16 }}>
              <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>
                Upload Resource
              </div>
              <label
                style={{
                  display: "block",
                  border: `2px dashed ${C.border}`,
                  borderRadius: 8,
                  padding: "14px",
                  textAlign: "center",
                  color: C.sub,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                📤 Click to upload file
                <input
                  type="file"
                  style={{ display: "none" }}
                  onChange={async (e) => {
                    const f = e.target.files[0];
                    if (!f) return;
                    try {
                      await api.addPostAttachment(course.id, post.id, f);
                      alert("Uploaded!");
                    } catch (e) {
                      alert(e.message);
                    }
                  }}
                />
              </label>
            </div>
          )}
        </div>
        {isProf && (post.type === "ASSIGNMENT" || post.type === "QUIZ") && (
          <SubmissionsList course={course} post={post} />
        )}
        <div
          style={{
            background: "#fff",
            borderRadius: 10,
            border: `1px solid ${C.border}`,
            padding: 20,
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: 16 }}>
            Comments ({comments.length})
          </div>
          {cl ? (
            <Spin />
          ) : (
            comments.map((c) => (
              <div
                key={c.id}
                style={{ display: "flex", gap: 12, marginBottom: 16 }}
              >
                <Avatar
                  name={c.authorName}
                  size={32}
                  url={c.authorProfilePictureUrl}
                />
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    <span style={{ fontWeight: 600, fontSize: 13 }}>
                      {c.authorName}
                    </span>
                    {c.authorName === course.professorName && (
                      <Badge
                        label="INSTRUCTOR"
                        color="#dbeafe"
                        textColor="#1d4ed8"
                      />
                    )}
                    <span style={{ color: C.sub, fontSize: 12 }}>
                      {ago(c.createdAt)}
                    </span>
                    {(isProf ||
                      c.authorName === `${me?.firstName} ${me?.lastName}`) && (
                      <div
                        style={{ marginLeft: "auto", display: "flex", gap: 6 }}
                      >
                        {c.authorName ===
                          `${me?.firstName} ${me?.lastName}` && (
                          <button
                            onClick={() => {
                              setEditingCmt(c.id);
                              setEditBody(c.body);
                            }}
                            style={{
                              background: "none",
                              border: "none",
                              color: C.blue,
                              cursor: "pointer",
                              fontSize: 12,
                            }}
                          >
                            Edit
                          </button>
                        )}
                        <button
                          onClick={() => delCmt(c.id)}
                          style={{
                            background: "none",
                            border: "none",
                            color: C.red,
                            cursor: "pointer",
                            fontSize: 12,
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                  {editingCmt === c.id ? (
                    <div style={{ marginTop: 6, display: "flex", gap: 8 }}>
                      <input
                        value={editBody}
                        onChange={(e) => setEditBody(e.target.value)}
                        style={{
                          flex: 1,
                          border: `1px solid ${C.border}`,
                          borderRadius: 6,
                          padding: "6px 10px",
                          fontSize: 13,
                          outline: "none",
                        }}
                      />
                      <Btn
                        onClick={() => saveCmt(c.id)}
                        style={{ fontSize: 12, padding: "5px 10px" }}
                      >
                        Save
                      </Btn>
                      <Btn
                        variant="secondary"
                        onClick={() => setEditingCmt(null)}
                        style={{ fontSize: 12, padding: "5px 10px" }}
                      >
                        Cancel
                      </Btn>
                    </div>
                  ) : (
                    <div style={{ fontSize: 14, color: C.text, marginTop: 3 }}>
                      {c.body}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          <div
            style={{
              display: "flex",
              gap: 10,
              alignItems: "center",
              marginTop: 8,
            }}
          >
            <Avatar
              name={`${me?.firstName || ""} ${me?.lastName || ""}`}
              size={30}
              url={me?.profilePictureUrl}
            />
            <input
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Write a comment…"
              onKeyDown={(e) => e.key === "Enter" && postCmt()}
              style={{
                flex: 1,
                border: `1px solid ${C.border}`,
                borderRadius: 6,
                padding: "8px 12px",
                fontSize: 14,
                outline: "none",
              }}
            />
            <Btn onClick={postCmt} loading={posting}>
              Post
            </Btn>
          </div>
        </div>
      </div>
      <div style={{ width: 220, flexShrink: 0 }}>
        {(post.type === "ASSIGNMENT" || post.type === "QUIZ") && !isProf && (
          <div
            style={{
              background: "#fff",
              borderRadius: 10,
              border: `1px solid ${C.border}`,
              padding: 16,
              marginBottom: 12,
            }}
          >
            <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 12 }}>
              YOUR WORK
            </div>
            <div style={{ fontSize: 13, color: C.sub, marginBottom: 6 }}>
              Due{" "}
              <span
                style={{
                  float: "right",
                  color: C.red,
                  fontWeight: 600,
                  fontSize: 12,
                }}
              >
                {fmtDate(post.dueDate)}
              </span>
            </div>
            <div style={{ fontSize: 13, color: C.sub, marginBottom: 14 }}>
              Points{" "}
              <span style={{ float: "right", fontWeight: 600, color: C.text }}>
                {post.maxPoints || post.passingScore}
              </span>
            </div>
            {mySub ? (
              <div>
                <Badge
                  label="Submitted ✓"
                  color="#d1fae5"
                  textColor="#065f46"
                  style={{
                    display: "block",
                    textAlign: "center",
                    marginBottom: 8,
                  }}
                />
                {mySub.score != null && (
                  <div
                    style={{
                      textAlign: "center",
                      fontWeight: 700,
                      color: C.green,
                      fontSize: 18,
                      marginBottom: 6,
                    }}
                  >
                    {mySub.score} pts
                  </div>
                )}
                {mySub.professorFeedback && (
                  <div
                    style={{
                      fontSize: 12,
                      color: C.sub,
                      padding: "6px 8px",
                      background: "#f9fafb",
                      borderRadius: 4,
                    }}
                  >
                    💬 {mySub.professorFeedback}
                  </div>
                )}
              </div>
            ) : (
              <>
                {post.type === "QUIZ" && (
                  <button
                    onClick={onStartQuiz}
                    style={{
                      width: "100%",
                      background: C.blue,
                      color: "#fff",
                      border: "none",
                      borderRadius: 8,
                      padding: "10px 0",
                      fontSize: 14,
                      fontWeight: 700,
                      cursor: "pointer",
                      marginBottom: 8,
                    }}
                  >
                    Start Quiz
                  </button>
                )}
                {post.type === "ASSIGNMENT" && (
                  <>
                    <label
                      style={{
                        display: "block",
                        border: `2px dashed ${C.border}`,
                        borderRadius: 8,
                        padding: "14px 8px",
                        textAlign: "center",
                        color: C.sub,
                        fontSize: 12,
                        cursor: "pointer",
                        marginBottom: 8,
                      }}
                    >
                      {file ? file.name : "Click to upload file"}
                      <input
                        ref={fileRef}
                        type="file"
                        style={{ display: "none" }}
                        onChange={(e) => setFile(e.target.files[0])}
                      />
                    </label>
                    <Btn
                      onClick={submitAssignment}
                      loading={submitting}
                      style={{ width: "100%" }}
                    >
                      Submit Assignment
                    </Btn>
                  </>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── SUBMISSIONS LIST ─────────────────────────────────────────────────────────
function SubmissionsList({ course, post }) {
  const { data, loading, error, reload } = useApi(
    () => api.getSubmissions(course.id, post.id),
    [course.id, post.id],
  );
  const subs = data?.content || [];
  const [scores, setScores] = useState({}),
    [feedback, setFeedback] = useState({}),
    [grading, setGrading] = useState({}),
    [expanded, setExpanded] = useState(null);
  const grade = async (sid) => {
    const score = parseFloat(scores[sid]);
    if (isNaN(score)) {
      alert("Enter a valid score");
      return;
    }
    setGrading((g) => ({ ...g, [sid]: true }));
    try {
      await api.gradeSubmission(course.id, post.id, sid, {
        score,
        professorFeedback: feedback[sid] || "",
      });
      reload();
    } catch (e) {
      alert(e.message);
    } finally {
      setGrading((g) => ({ ...g, [sid]: false }));
    }
  };
  if (loading) return <Spin />;
  if (error) return <ErrView msg={error} onRetry={reload} />;
  if (!subs.length)
    return (
      <div
        style={{
          background: "#fff",
          borderRadius: 10,
          border: `1px solid ${C.border}`,
          padding: 20,
          marginBottom: 16,
          color: C.sub,
          textAlign: "center",
        }}
      >
        No submissions yet
      </div>
    );
  return (
    <div
      style={{
        background: "#fff",
        borderRadius: 10,
        border: `1px solid ${C.border}`,
        padding: 20,
        marginBottom: 16,
      }}
    >
      <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 14 }}>
        Submissions ({subs.length})
      </div>
      {subs.map((s) => (
        <div
          key={s.id}
          style={{
            borderBottom: `1px solid ${C.border}`,
            paddingBottom: 12,
            marginBottom: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Avatar name={`S${s.studentId}`} size={32} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: 13 }}>
                Student #{s.studentId}
              </div>
              <div style={{ fontSize: 12, color: C.sub }}>
                {fmtDT(s.submittedAt)}
              </div>
            </div>
            {s.score != null ? (
              <Badge
                label={`${s.score} pts`}
                color="#d1fae5"
                textColor="#065f46"
              />
            ) : (
              <Badge label="Ungraded" color="#fef3c7" textColor={C.orange} />
            )}
            <button
              onClick={() => setExpanded(expanded === s.id ? null : s.id)}
              style={{
                background: C.bg,
                border: `1px solid ${C.border}`,
                borderRadius: 6,
                padding: "4px 10px",
                cursor: "pointer",
                fontSize: 12,
              }}
            >
              {expanded === s.id ? "▲" : "▼"}
            </button>
          </div>
          {expanded === s.id && (
            <div style={{ marginTop: 12, paddingLeft: 44 }}>
              {s.attachments?.length > 0 && (
                <div style={{ marginBottom: 8 }}>
                  {s.attachments.map((a) => (
                    <a
                      key={a.id}
                      href={a.url}
                      target="_blank"
                      rel="noreferrer"
                      style={{ fontSize: 12, color: C.blue, marginRight: 10 }}
                    >
                      📎 {a.originalFileName}
                    </a>
                  ))}
                </div>
              )}
              {s.professorFeedback && (
                <div
                  style={{
                    fontSize: 13,
                    color: C.sub,
                    background: "#f9fafb",
                    padding: "8px 10px",
                    borderRadius: 6,
                    marginBottom: 8,
                  }}
                >
                  💬 {s.professorFeedback}
                </div>
              )}
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input
                  value={scores[s.id] ?? s.score ?? ""}
                  onChange={(e) =>
                    setScores((sc) => ({ ...sc, [s.id]: e.target.value }))
                  }
                  placeholder="Score"
                  type="number"
                  style={{
                    width: 80,
                    border: `1px solid ${C.border}`,
                    borderRadius: 6,
                    padding: "6px 10px",
                    fontSize: 13,
                    outline: "none",
                  }}
                />
                <span style={{ fontSize: 13, color: C.sub }}>
                  / {post.maxPoints || post.passingScore}
                </span>
                <input
                  value={feedback[s.id] || ""}
                  onChange={(e) =>
                    setFeedback((f) => ({ ...f, [s.id]: e.target.value }))
                  }
                  placeholder="Feedback…"
                  style={{
                    flex: 1,
                    border: `1px solid ${C.border}`,
                    borderRadius: 6,
                    padding: "6px 10px",
                    fontSize: 13,
                    outline: "none",
                  }}
                />
                <Btn
                  variant="green"
                  onClick={() => grade(s.id)}
                  loading={!!grading[s.id]}
                  style={{ fontSize: 12, padding: "6px 14px" }}
                >
                  Grade
                </Btn>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── STUDENTS PAGE ────────────────────────────────────────────────────────────
function StudentsPage({ course, isProf }) {
  const { data, loading, error, reload } = useApi(
    () => api.getCourseRoster(course.id),
    [course.id],
  );
  const [search, setSearch] = useState(""),
    [gradingId, setGradingId] = useState(null),
    [gForm, setGForm] = useState({}),
    [saving, setSaving] = useState(false);
  const roster = data?.content || [];
  const filtered = roster.filter(
    (s) =>
      `${s.studentFirstName} ${s.studentLastName}`
        .toLowerCase()
        .includes(search.toLowerCase()) ||
      s.studentEmail?.toLowerCase().includes(search.toLowerCase()),
  );
  const saveGrade = async (eid) => {
    setSaving(true);
    try {
      await api.assignFinalGrade(course.id, eid, {
        finalScore: parseFloat(gForm.finalScore),
        finalGrade: gForm.finalGrade,
      });
      reload();
      setGradingId(null);
    } catch (e) {
      alert(e.message);
    } finally {
      setSaving(false);
    }
  };
  if (loading) return <Spin />;
  if (error) return <ErrView msg={error} onRetry={reload} />;
  return (
    <div style={{ padding: "0 28px 28px" }}>
      <div
        style={{
          background: `linear-gradient(135deg,${cc(course.title)} 0%,${cc(course.title)}cc 100%)`,
          padding: "20px 28px",
          color: "#fff",
          margin: "0 -28px 24px",
        }}
      >
        <h1 style={{ margin: "0 0 4px", fontSize: 24, fontWeight: 700 }}>
          {course.title}
        </h1>
        <div style={{ fontSize: 13, opacity: 0.8 }}>{course.semesterName}</div>
      </div>
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search students…"
        style={{
          border: `1px solid ${C.border}`,
          borderRadius: 8,
          padding: "8px 14px",
          fontSize: 14,
          width: 260,
          marginBottom: 20,
          outline: "none",
        }}
      />
      <div
        style={{
          background: "#fff",
          borderRadius: 10,
          border: `1px solid ${C.border}`,
          maxWidth: 640,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "10px 16px",
            fontSize: 12,
            fontWeight: 600,
            color: C.sub,
            borderBottom: `1px solid ${C.border}`,
          }}
        >
          Students ({roster.length})
        </div>
        {filtered.map((s, i) => (
          <div
            key={s.id}
            style={{
              borderBottom:
                i < filtered.length - 1 ? `1px solid ${C.border}` : "none",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "12px 16px",
              }}
            >
              <Avatar
                name={`${s.studentFirstName} ${s.studentLastName}`}
                size={36}
              />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>
                  {s.studentFirstName} {s.studentLastName}
                </div>
                <div style={{ fontSize: 12, color: C.sub }}>
                  {s.studentEmail}
                </div>
              </div>
              {s.finalGrade ? (
                <Badge
                  label={`${s.finalGrade}${s.finalScore != null ? ` · ${s.finalScore}%` : ""}`}
                  color="#d1fae5"
                  textColor="#065f46"
                />
              ) : (
                <Badge label="No grade" color="#f3f4f6" textColor={C.sub} />
              )}
              {isProf && (
                <Btn
                  variant="secondary"
                  onClick={() => {
                    setGradingId(gradingId === s.id ? null : s.id);
                    setGForm({
                      finalScore: s.finalScore || "",
                      finalGrade: s.finalGrade || "A",
                    });
                  }}
                  style={{ fontSize: 12, padding: "4px 10px" }}
                >
                  Grade
                </Btn>
              )}
            </div>
            {isProf && gradingId === s.id && (
              <div
                style={{
                  padding: "0 16px 12px 64px",
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                }}
              >
                <input
                  value={gForm.finalScore}
                  onChange={(e) =>
                    setGForm((f) => ({ ...f, finalScore: e.target.value }))
                  }
                  placeholder="Score %"
                  type="number"
                  style={{
                    width: 80,
                    border: `1px solid ${C.border}`,
                    borderRadius: 6,
                    padding: "6px 10px",
                    fontSize: 13,
                    outline: "none",
                  }}
                />
                <select
                  value={gForm.finalGrade}
                  onChange={(e) =>
                    setGForm((f) => ({ ...f, finalGrade: e.target.value }))
                  }
                  style={{
                    border: `1px solid ${C.border}`,
                    borderRadius: 6,
                    padding: "6px 10px",
                    fontSize: 13,
                    outline: "none",
                  }}
                >
                  {["A", "B", "C", "D", "F"].map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                <Btn
                  variant="green"
                  onClick={() => saveGrade(s.id)}
                  loading={saving}
                  style={{ fontSize: 12, padding: "6px 14px" }}
                >
                  Save
                </Btn>
                <Btn
                  variant="secondary"
                  onClick={() => setGradingId(null)}
                  style={{ fontSize: 12, padding: "6px 14px" }}
                >
                  Cancel
                </Btn>
              </div>
            )}
          </div>
        ))}
        {filtered.length === 0 && <Empty icon="👤" msg="No students found" />}
      </div>
    </div>
  );
}

// ─── QUIZ ─────────────────────────────────────────────────────────────────────
function QuizActive({ post, course, onDone }) {
  const questions = post.questions || [];
  const [q, setQ] = useState(0),
    [answers, setAnswers] = useState({}),
    [timeLeft, setTimeLeft] = useState((post.timeLimitMinutes || 20) * 60),
    [sub, setSub] = useState(false);
  const timerRef = useRef();
  useEffect(() => {
    timerRef.current = setInterval(
      () =>
        setTimeLeft((t) => {
          if (t <= 1) {
            clearInterval(timerRef.current);
            handleSubmit();
            return 0;
          }
          return t - 1;
        }),
      1000,
    );
    return () => clearInterval(timerRef.current);
  }, []);
  const fmt = (s) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  const progress = Object.keys(answers).length;
  const handleSubmit = async () => {
    clearInterval(timerRef.current);
    setSub(true);
    try {
      const r = await api.submitQuiz(course.id, post.id, {
        answers: Object.entries(answers).map(([qid, v]) => ({
          questionId: parseInt(qid),
          selectedOptionIndices: Array.isArray(v) ? v : [],
          providedText: typeof v === "string" ? v : "",
        })),
      });
      onDone(r);
    } catch (e) {
      alert(e.message);
      setSub(false);
    }
  };
  if (!questions.length)
    return (
      <div style={{ padding: 40, textAlign: "center", color: C.sub }}>
        No questions.
      </div>
    );
  const cur = questions[q];
  return (
    <div>
      <div
        style={{
          background: "#fff",
          borderBottom: `1px solid ${C.border}`,
          padding: "12px 28px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <div style={{ fontSize: 11, color: C.sub, fontWeight: 600 }}>
            QUIZ IN PROGRESS
          </div>
          <div style={{ fontWeight: 700 }}>{post.title}</div>
        </div>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <div
            style={{
              fontSize: 20,
              fontWeight: 700,
              color: timeLeft < 120 ? C.red : C.text,
            }}
          >
            ⏱ {fmt(timeLeft)}
          </div>
          <div style={{ fontSize: 13, color: C.sub }}>
            <b style={{ color: C.text }}>{progress}</b>/{questions.length}
          </div>
          <button
            onClick={handleSubmit}
            disabled={sub}
            style={{
              padding: "7px 14px",
              background: "#fff",
              border: `1px solid ${C.red}`,
              color: C.red,
              borderRadius: 6,
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            End Quiz
          </button>
        </div>
      </div>
      <div style={{ height: 3, background: C.border }}>
        <div
          style={{
            height: "100%",
            background: C.blue,
            width: `${(progress / questions.length) * 100}%`,
            transition: "width 0.3s",
          }}
        />
      </div>
      <div style={{ display: "flex", padding: "24px 28px", gap: 24 }}>
        <div style={{ flex: 1 }}>
          <div
            style={{
              background: "#fff",
              borderRadius: 10,
              border: `1px solid ${C.border}`,
              padding: "24px 28px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                marginBottom: 16,
              }}
            >
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  background: C.blue,
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 700,
                }}
              >
                {q + 1}
              </div>
              <span style={{ color: C.blue, fontWeight: 600, fontSize: 13 }}>
                Q{q + 1}/{questions.length}
              </span>
              <span style={{ color: C.sub, fontSize: 12, marginLeft: "auto" }}>
                {cur.points} pts
              </span>
            </div>
            <div style={{ fontWeight: 600, fontSize: 16, marginBottom: 20 }}>
              {cur.text}
            </div>
            {cur.type === "SHORT_ANSWER" ? (
              <textarea
                value={answers[cur.id] || ""}
                onChange={(e) =>
                  setAnswers({ ...answers, [cur.id]: e.target.value })
                }
                placeholder="Write your answer…"
                style={{
                  width: "100%",
                  border: `1px solid ${C.border}`,
                  borderRadius: 8,
                  padding: 12,
                  fontSize: 14,
                  outline: "none",
                  minHeight: 100,
                  resize: "vertical",
                  boxSizing: "border-box",
                }}
              />
            ) : (
              cur.options?.map((opt, i) => (
                <div
                  key={i}
                  onClick={() => setAnswers({ ...answers, [cur.id]: [i] })}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "12px 16px",
                    marginBottom: 10,
                    border: `1px solid ${answers[cur.id]?.includes(i) ? C.blue : C.border}`,
                    borderRadius: 8,
                    cursor: "pointer",
                    background: answers[cur.id]?.includes(i)
                      ? "#eff6ff"
                      : "#fff",
                  }}
                >
                  <div
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: "50%",
                      border: `2px solid ${answers[cur.id]?.includes(i) ? C.blue : "#d1d5db"}`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {answers[cur.id]?.includes(i) && (
                      <div
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: "50%",
                          background: C.blue,
                        }}
                      />
                    )}
                  </div>
                  <span
                    style={{ fontWeight: 600, color: C.sub, marginRight: 8 }}
                  >
                    {String.fromCharCode(65 + i)}
                  </span>
                  <span style={{ fontSize: 14 }}>{opt}</span>
                </div>
              ))
            )}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginTop: 16,
            }}
          >
            <Btn
              variant="secondary"
              onClick={() => setQ(Math.max(0, q - 1))}
              disabled={q === 0}
            >
              ← Previous
            </Btn>
            {q < questions.length - 1 ? (
              <Btn onClick={() => setQ(q + 1)}>Next →</Btn>
            ) : (
              <Btn variant="green" onClick={handleSubmit} loading={sub}>
                Submit Quiz
              </Btn>
            )}
          </div>
        </div>
        <div style={{ width: 180, flexShrink: 0 }}>
          <div
            style={{
              background: "#fff",
              borderRadius: 10,
              border: `1px solid ${C.border}`,
              padding: 16,
            }}
          >
            <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 12 }}>
              QUESTIONS
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(5,1fr)",
                gap: 6,
                marginBottom: 16,
              }}
            >
              {questions.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setQ(i)}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 6,
                    border: `1px solid ${q === i ? C.blue : answers[questions[i].id] !== undefined ? "#d1d5db" : C.border}`,
                    background:
                      q === i
                        ? C.blue
                        : answers[questions[i].id] !== undefined
                          ? "#f0fdf4"
                          : "#fff",
                    color: q === i ? "#fff" : C.text,
                    fontWeight: 600,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <button
              onClick={handleSubmit}
              disabled={sub}
              style={{
                width: "100%",
                background: C.blue,
                color: "#fff",
                border: "none",
                borderRadius: 8,
                padding: "10px 0",
                fontSize: 14,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Submit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function QuizResult({ submission, post, onBack }) {
  const score = submission?.score || 0,
    max = post?.maxPoints || post?.passingScore || 10,
    pct = Math.round((score / max) * 100);
  const grade =
    pct >= 91 ? "A" : pct >= 81 ? "B" : pct >= 71 ? "C" : pct >= 61 ? "D" : "F";
  return (
    <div style={{ padding: "24px 28px" }}>
      <button
        onClick={onBack}
        style={{
          background: "none",
          border: "none",
          color: C.blue,
          cursor: "pointer",
          fontSize: 13,
          marginBottom: 20,
        }}
      >
        ← Back
      </button>
      <div
        style={{
          background: C.blue,
          borderRadius: 12,
          padding: "32px 28px",
          color: "#fff",
          textAlign: "center",
          marginBottom: 20,
        }}
      >
        <div
          style={{
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: 1,
            marginBottom: 8,
          }}
        >
          QUIZ COMPLETE
        </div>
        <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>
          {post?.title}
        </div>
        <div style={{ display: "flex", gap: 40, justifyContent: "center" }}>
          <div>
            <div style={{ fontSize: 36, fontWeight: 800 }}>{score}</div>
            <div style={{ fontSize: 13, opacity: 0.7 }}>/ {max} pts</div>
          </div>
          <div>
            <div style={{ fontSize: 36, fontWeight: 800 }}>{pct}%</div>
            <div style={{ fontSize: 13, opacity: 0.7 }}>Score</div>
          </div>
          <div>
            <div style={{ fontSize: 36, fontWeight: 800 }}>{grade}</div>
            <div style={{ fontSize: 13, opacity: 0.7 }}>Grade</div>
          </div>
        </div>
      </div>
      {submission?.professorFeedback && (
        <div
          style={{
            background: "#fff",
            borderRadius: 10,
            border: `1px solid ${C.border}`,
            padding: 20,
          }}
        >
          <b>Feedback:</b> {submission.professorFeedback}
        </div>
      )}
    </div>
  );
}

// ─── PROFESSOR DASHBOARD & MODALS ─────────────────────────────────────────────
function ProfDashboard({ me, onOpenCourse, setModal }) {
  const {
    data: courses,
    loading,
    error,
    reload,
  } = useApi(() => api.myCourses());
  const actions = [
    { label: "Post Announcement", icon: "📢", key: "announcement" },
    { label: "Create Assignment", icon: "📋", key: "createAssignment" },
    { label: "Create Quiz", icon: "⭐", key: "createQuiz" },
    { label: "Create Material", icon: "📄", key: "createMaterial" },
    { label: "View Roster", icon: "👥", key: "viewRoster" },
  ];
  return (
    <div style={{ padding: "24px 28px" }}>
      <div style={{ color: C.sub, fontSize: 13, marginBottom: 4 }}>
        ⓘ Information Board
      </div>
      <h1 style={{ margin: "0 0 2px", fontSize: 22, fontWeight: 700 }}>
        Professor Dashboard
      </h1>
      <div style={{ color: C.sub, fontSize: 13, marginBottom: 24 }}>
        Welcome back, {me?.firstName}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(5,1fr)",
          gap: 12,
          marginBottom: 32,
        }}
      >
        {actions.map((a) => (
          <button
            key={a.key}
            onClick={() => setModal(a.key)}
            style={{
              background: "#fff",
              border: `1px solid ${C.border}`,
              borderRadius: 10,
              padding: "16px 14px",
              cursor: "pointer",
              textAlign: "left",
              transition: "border-color 0.15s,transform 0.15s",
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.borderColor = C.blue;
              e.currentTarget.style.transform = "translateY(-2px)";
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.borderColor = C.border;
              e.currentTarget.style.transform = "";
            }}
          >
            <div style={{ fontSize: 22, marginBottom: 8 }}>{a.icon}</div>
            <div style={{ fontWeight: 700, fontSize: 13 }}>{a.label}</div>
          </button>
        ))}
      </div>
      {loading ? (
        <Spin />
      ) : error ? (
        <ErrView msg={error} onRetry={reload} />
      ) : (courses || []).length === 0 ? (
        <Empty icon="📚" msg="No courses assigned yet" />
      ) : (
        <>
          <h2 style={{ margin: "0 0 16px", fontSize: 16, fontWeight: 700 }}>
            My Courses{" "}
            <span style={{ fontWeight: 400, color: C.sub, fontSize: 13 }}>
              ({(courses || []).length})
            </span>
          </h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))",
              gap: 14,
            }}
          >
            {(courses || []).map((c) => (
              <CourseCard
                key={c.id}
                course={c}
                onClick={() => onOpenCourse(c)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function AnnouncementModal({ onClose, courses }) {
  const [cid, setCid] = useState(""),
    [title, setTitle] = useState(""),
    [body, setBody] = useState(""),
    [week, setWeek] = useState("1");
  const [loading, setL] = useState(false),
    [err, setE] = useState("");
  const submit = async () => {
    if (!cid || !title || !body) {
      setE("All fields required");
      return;
    }
    setL(true);
    setE("");
    try {
      await api.createAnnouncement(cid, {
        title,
        body,
        week: parseInt(week),
        visibility: "ENROLLED_ONLY",
        attachmentKeys: [],
      });
      onClose();
    } catch (e) {
      setE(e.message);
    } finally {
      setL(false);
    }
  };
  return (
    <Modal title="Post Announcement" onClose={onClose} width={440}>
      <ErrMsg msg={err} />
      <Sel label="Course" value={cid} onChange={setCid} required>
        <option value="">Select a course</option>
        {courses.map((c) => (
          <option key={c.id} value={c.id}>
            {c.title}
          </option>
        ))}
      </Sel>
      <Inp label="Title" value={title} onChange={setTitle} required />
      <Inp label="Week" type="number" value={week} onChange={setWeek} />
      <Inp label="Message" value={body} onChange={setBody} required rows={4} />
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <Btn variant="secondary" onClick={onClose}>
          Cancel
        </Btn>
        <Btn onClick={submit} loading={loading}>
          Post
        </Btn>
      </div>
    </Modal>
  );
}

function ViewRosterModal({ onClose, courses }) {
  const [selId, setSelId] = useState(""),
    [search, setSearch] = useState("");
  const { data, loading } = useApi(
    () => (selId ? api.getCourseRoster(selId) : Promise.resolve(null)),
    [selId],
  );
  const roster = data?.content || [];
  const filtered = roster.filter((s) =>
    `${s.studentFirstName} ${s.studentLastName}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const course = courses.find((c) => String(c.id) === String(selId));
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.45)",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "flex-end",
        zIndex: 1000,
      }}
    >
      <div
        style={{
          background: "#fff",
          width: 360,
          height: "100vh",
          boxShadow: "-8px 0 40px rgba(0,0,0,0.2)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            background: C.navy,
            color: "#fff",
            padding: "14px 20px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexShrink: 0,
          }}
        >
          <span style={{ fontWeight: 600, fontSize: 15 }}>View Roster</span>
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
        <div style={{ padding: "20px 20px 0", flexShrink: 0 }}>
          <Sel
            label="Select Course"
            value={selId}
            onChange={(v) => {
              setSelId(v);
              setSearch("");
            }}
          >
            <option value="">— Select a course —</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </Sel>
          {selId && (
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search…"
              style={{
                width: "100%",
                border: `1px solid ${C.border}`,
                borderRadius: 6,
                padding: "8px 12px",
                fontSize: 14,
                outline: "none",
                boxSizing: "border-box",
                marginBottom: 14,
              }}
            />
          )}
        </div>
        <div style={{ flex: 1, overflow: "auto", padding: "0 20px 20px" }}>
          {!selId ? (
            <Empty icon="👥" msg="Select a course" />
          ) : loading ? (
            <Spin />
          ) : (
            <>
              {course && (
                <>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: C.sub,
                      marginBottom: 8,
                    }}
                  >
                    INSTRUCTOR
                  </div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: "10px 0",
                      borderBottom: `1px solid ${C.border}`,
                      marginBottom: 12,
                    }}
                  >
                    <Avatar name={course.professorName || "Prof"} size={36} />
                    <div>
                      <div style={{ fontWeight: 600 }}>
                        {course.professorName}
                      </div>
                      <div style={{ fontSize: 12, color: C.sub }}>
                        {course.faculty}
                      </div>
                    </div>
                  </div>
                </>
              )}
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: C.sub,
                  marginBottom: 8,
                }}
              >
                STUDENTS ({roster.length})
              </div>
              {filtered.map((s, i) => (
                <div
                  key={s.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "10px 0",
                    borderBottom:
                      i < filtered.length - 1
                        ? `1px solid ${C.border}`
                        : "none",
                  }}
                >
                  <Avatar
                    name={`${s.studentFirstName} ${s.studentLastName}`}
                    size={36}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>
                      {s.studentFirstName} {s.studentLastName}
                    </div>
                    <div style={{ fontSize: 12, color: C.sub }}>
                      {s.studentEmail}
                    </div>
                  </div>
                  {s.finalGrade && (
                    <Badge
                      label={s.finalGrade}
                      color="#d1fae5"
                      textColor="#065f46"
                    />
                  )}
                </div>
              ))}
              {filtered.length === 0 && <Empty icon="👤" msg="No students" />}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── ADMIN DASHBOARD ──────────────────────────────────────────────────────────
function AdminDashboard() {
  const { data: stats } = useApi(() => api.getStats());
  const [tab, setTab] = useState("users");
  return (
    <div style={{ padding: "24px 28px" }}>
      <div style={{ color: C.sub, fontSize: 13, marginBottom: 4 }}>
        ⓘ Admin Panel
      </div>
      <h1 style={{ margin: "0 0 20px", fontSize: 22, fontWeight: 700 }}>
        Admin Dashboard
      </h1>
      {stats && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3,1fr)",
            gap: 16,
            marginBottom: 28,
          }}
        >
          {[
            { l: "Total Users", v: stats.totalUsers, i: "👥" },
            { l: "Total Courses", v: stats.totalCourses, i: "📚" },
            { l: "Active Semesters", v: stats.activeSemestersCount, i: "📅" },
          ].map((s) => (
            <div
              key={s.l}
              style={{
                background: "#fff",
                borderRadius: 10,
                border: `1px solid ${C.border}`,
                padding: "20px 24px",
              }}
            >
              <div style={{ fontSize: 28, marginBottom: 6 }}>{s.i}</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: C.navy }}>
                {s.v ?? "-"}
              </div>
              <div style={{ fontSize: 13, color: C.sub }}>{s.l}</div>
            </div>
          ))}
        </div>
      )}
      <div
        style={{
          display: "flex",
          gap: 0,
          marginBottom: 20,
          borderBottom: `1px solid ${C.border}`,
        }}
      >
        {[
          ["users", "👥 Users"],
          ["courses", "📚 Courses"],
          ["semesters", "📅 Semesters"],
          ["domains", "🌐 Domains"],
        ].map(([t, l]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              background: "none",
              border: "none",
              padding: "8px 20px",
              cursor: "pointer",
              fontWeight: tab === t ? 600 : 400,
              color: tab === t ? C.navy : C.sub,
              borderBottom:
                tab === t ? `2px solid ${C.navy}` : "2px solid transparent",
              fontSize: 14,
            }}
          >
            {l}
          </button>
        ))}
      </div>
      {tab === "users" && <AdminUsers />}
      {tab === "courses" && <AdminCourses />}
      {tab === "semesters" && <AdminSemesters />}
      {tab === "domains" && <AdminDomains />}
    </div>
  );
}

// ─── ADMIN: COURSE MANAGEMENT ─────────────────────────────────────────────────
function AdminCourses() {
  const { data: sems } = useApi(() => api.getActiveSemesters());
  const [semId, setSemId] = useState(""),
    [search, setSearch] = useState("");
  const { data, loading, error, reload } = useApi(
    () => api.browseCourses(search, semId || undefined),
    [search, semId],
  );
  const courses = data?.content || [];
  const [showCreate, setShowCreate] = useState(false),
    [editCourse, setEditCourse] = useState(null),
    [manageCourse, setManageCourse] = useState(null);

  const deactivate = async (c) => {
    if (!window.confirm(`Deactivate "${c.title}"?`)) return;
    try {
      await api.deactivateCourse(c.id);
      reload();
    } catch (e) {
      alert(e.message);
    }
  };

  if (manageCourse)
    return (
      <CourseScheduleManager
        course={manageCourse}
        onBack={() => {
          setManageCourse(null);
          reload();
        }}
      />
    );

  return (
    <div>
      <div
        style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}
      >
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search courses…"
          style={{
            flex: 1,
            minWidth: 180,
            border: `1px solid ${C.border}`,
            borderRadius: 8,
            padding: "8px 14px",
            fontSize: 14,
            outline: "none",
          }}
        />
        <select
          value={semId}
          onChange={(e) => setSemId(e.target.value)}
          style={{
            border: `1px solid ${C.border}`,
            borderRadius: 8,
            padding: "8px 14px",
            fontSize: 14,
            outline: "none",
          }}
        >
          <option value="">All Semesters</option>
          {(sems || []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <Btn onClick={() => setShowCreate(true)}>+ Create Course</Btn>
      </div>
      {loading ? (
        <Spin />
      ) : error ? (
        <ErrView msg={error} onRetry={reload} />
      ) : (
        <div
          style={{
            background: "#fff",
            borderRadius: 10,
            border: `1px solid ${C.border}`,
            overflow: "hidden",
          }}
        >
          {courses.length === 0 ? (
            <Empty icon="📚" msg="No courses found" />
          ) : (
            courses.map((c, i) => (
              <div
                key={c.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  padding: "14px 20px",
                  borderBottom:
                    i < courses.length - 1 ? `1px solid ${C.border}` : "none",
                }}
              >
                <div
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    background: cc(c.title),
                    flexShrink: 0,
                  }}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{c.title}</div>
                  <div style={{ fontSize: 12, color: C.sub }}>
                    {c.professorName} · {c.faculty} · {c.semesterName} ·{" "}
                    {c.credits} cr
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <Btn
                    variant="secondary"
                    onClick={() => setManageCourse(c)}
                    style={{ fontSize: 12, padding: "4px 10px" }}
                  >
                    Manage Schedule
                  </Btn>
                  <Btn
                    variant="secondary"
                    onClick={() => setEditCourse(c)}
                    style={{ fontSize: 12, padding: "4px 10px" }}
                  >
                    Edit
                  </Btn>
                  <Btn
                    variant="danger"
                    onClick={() => deactivate(c)}
                    style={{ fontSize: 12, padding: "4px 10px" }}
                  >
                    Deactivate
                  </Btn>
                </div>
              </div>
            ))
          )}
        </div>
      )}
      {showCreate && (
        <AdminCreateCourseModal
          onClose={() => setShowCreate(false)}
          onDone={() => {
            setShowCreate(false);
            reload();
          }}
        />
      )}
      {editCourse && (
        <AdminEditCourseModal
          course={editCourse}
          onClose={() => setEditCourse(null)}
          onDone={() => {
            setEditCourse(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

function AdminCreateCourseModal({ onClose, onDone }) {
  const { data: sems } = useApi(() => api.getActiveSemesters());
  const { data: profs } = useApi(() => api.searchProfessors(""));
  const [title, setTitle] = useState(""),
    [faculty, setFaculty] = useState(""),
    [desc, setDesc] = useState(""),
    [credits, setCredits] = useState("3"),
    [semId, setSemId] = useState(""),
    [profId, setProfId] = useState(""),
    [secType, setSecType] = useState("LECTURE");
  const [loading, setL] = useState(false),
    [err, setE] = useState("");
  const submit = async () => {
    if (!title || !faculty || !semId || !profId) {
      setE("All fields required");
      return;
    }
    setL(true);
    setE("");
    try {
      const c = await api.createCourse({
        title,
        faculty,
        description: desc,
        credits: parseInt(credits),
        semesterId: parseInt(semId),
        professorId: parseInt(profId),
      });
      await api.addSection(c.id, { type: secType });
      onDone();
    } catch (e) {
      setE(e.message);
    } finally {
      setL(false);
    }
  };
  return (
    <Modal title="Create Course" onClose={onClose} width={560}>
      <ErrMsg msg={err} />
      <Inp label="Course Title" value={title} onChange={setTitle} required />
      <Inp
        label="Faculty / Department"
        value={faculty}
        onChange={setFaculty}
        required
      />
      <Inp label="Description" value={desc} onChange={setDesc} rows={2} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Inp
          label="Credits"
          type="number"
          value={credits}
          onChange={setCredits}
        />
        <Sel label="Section Type" value={secType} onChange={setSecType}>
          <option value="LECTURE">Lecture</option>
          <option value="LAB">Lab</option>
          <option value="PRACTICAL">Practical</option>
        </Sel>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Sel label="Semester" value={semId} onChange={setSemId} required>
          <option value="">Select semester</option>
          {(sems || []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Sel>
        <Sel label="Professor" value={profId} onChange={setProfId} required>
          <option value="">Select professor</option>
          {(profs?.content || []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.firstName} {p.lastName}
            </option>
          ))}
        </Sel>
      </div>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <Btn variant="secondary" onClick={onClose}>
          Cancel
        </Btn>
        <Btn onClick={submit} loading={loading}>
          Create Course
        </Btn>
      </div>
    </Modal>
  );
}

function AdminEditCourseModal({ course, onClose, onDone }) {
  const [title, setTitle] = useState(course.title || ""),
    [faculty, setFaculty] = useState(course.faculty || ""),
    [credits, setCredits] = useState(String(course.credits || 3));
  const [loading, setL] = useState(false),
    [err, setE] = useState("");
  const submit = async () => {
    setL(true);
    setE("");
    try {
      await api.updateCourse(course.id, {
        title,
        faculty,
        credits: parseInt(credits),
      });
      onDone();
    } catch (e) {
      setE(e.message);
    } finally {
      setL(false);
    }
  };
  return (
    <Modal title="Edit Course" onClose={onClose} width={460}>
      <ErrMsg msg={err} />
      <Inp label="Course Title" value={title} onChange={setTitle} required />
      <Inp label="Faculty" value={faculty} onChange={setFaculty} required />
      <Inp
        label="Credits"
        type="number"
        value={credits}
        onChange={setCredits}
      />
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <Btn variant="secondary" onClick={onClose}>
          Cancel
        </Btn>
        <Btn onClick={submit} loading={loading}>
          Save
        </Btn>
      </div>
    </Modal>
  );
}

// ─── COURSE SCHEDULE MANAGER (Admin) ─────────────────────────────────────────
function CourseScheduleManager({ course, onBack }) {
  const {
    data: det,
    loading,
    error,
    reload,
  } = useApi(() => api.getCourseDetails(course.id), [course.id]);
  const sections = det?.sections || [];
  const [addSecOpen, setAddSecOpen] = useState(false),
    [editSec, setEditSec] = useState(null),
    [addSessFor, setAddSessFor] = useState(null),
    [editSess, setEditSess] = useState(null);

  const deleteSec = async (sid) => {
    if (!window.confirm("Delete this section?")) return;
    try {
      await api.deleteSection(sid);
      reload();
    } catch (e) {
      alert(e.message);
    }
  };
  const deleteSess = async (sid) => {
    if (!window.confirm("Delete this session?")) return;
    try {
      await api.deleteSession(sid);
      reload();
    } catch (e) {
      alert(e.message);
    }
  };

  if (loading) return <Spin />;
  if (error) return <ErrView msg={error} onRetry={reload} />;

  return (
    <div style={{ padding: "24px 28px" }}>
      <button
        onClick={onBack}
        style={{
          background: "none",
          border: "none",
          color: C.blue,
          cursor: "pointer",
          fontSize: 13,
          marginBottom: 16,
        }}
      >
        ← Back to Courses
      </button>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 20,
        }}
      >
        <div>
          <h2 style={{ margin: "0 0 4px", fontSize: 20, fontWeight: 700 }}>
            {course.title}
          </h2>
          <div style={{ color: C.sub, fontSize: 13 }}>Schedule Management</div>
        </div>
        <Btn onClick={() => setAddSecOpen(true)}>+ Add Section</Btn>
      </div>
      {sections.length === 0 ? (
        <Empty icon="📅" msg="No sections yet. Add one above." />
      ) : (
        sections.map((sec) => (
          <div
            key={sec.id}
            style={{
              background: "#fff",
              borderRadius: 10,
              border: `1px solid ${C.border}`,
              marginBottom: 16,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "14px 20px",
                background: "#f9fafb",
                borderBottom: `1px solid ${C.border}`,
              }}
            >
              <TypeBadge type={sec.type} />
              <span style={{ fontWeight: 600, fontSize: 14, flex: 1 }}>
                {sec.name || `Section ${sec.id}`}
              </span>
              <div style={{ display: "flex", gap: 6 }}>
                <Btn
                  variant="secondary"
                  onClick={() => setAddSessFor(sec)}
                  style={{ fontSize: 12, padding: "4px 10px" }}
                >
                  + Session
                </Btn>
                <Btn
                  variant="secondary"
                  onClick={() => setEditSec(sec)}
                  style={{ fontSize: 12, padding: "4px 10px" }}
                >
                  Edit
                </Btn>
                <Btn
                  variant="danger"
                  onClick={() => deleteSec(sec.id)}
                  style={{ fontSize: 12, padding: "4px 10px" }}
                >
                  Delete
                </Btn>
              </div>
            </div>
            {(sec.sessions || []).length === 0 ? (
              <div style={{ padding: "16px 20px", color: C.sub, fontSize: 13 }}>
                No sessions. Add one above.
              </div>
            ) : (
              (sec.sessions || []).map((sess, i) => (
                <div
                  key={sess.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "12px 20px",
                    borderBottom:
                      i < sec.sessions.length - 1
                        ? `1px solid ${C.border}`
                        : "none",
                  }}
                >
                  <span style={{ fontSize: 18 }}>📆</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>
                      {sess.dayOfWeek} · {sess.startTime}–{sess.endTime}
                    </div>
                    <div style={{ fontSize: 12, color: C.sub }}>
                      {sess.room ? `📍 ${sess.room}` : ""}
                      {sess.capacity ? ` · Capacity: ${sess.capacity}` : ""}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <Btn
                      variant="secondary"
                      onClick={() => setEditSess(sess)}
                      style={{ fontSize: 12, padding: "4px 10px" }}
                    >
                      Edit
                    </Btn>
                    <Btn
                      variant="danger"
                      onClick={() => deleteSess(sess.id)}
                      style={{ fontSize: 12, padding: "4px 10px" }}
                    >
                      Delete
                    </Btn>
                  </div>
                </div>
              ))
            )}
          </div>
        ))
      )}
      {addSecOpen && (
        <SectionFormModal
          courseId={course.id}
          onClose={() => setAddSecOpen(false)}
          onDone={() => {
            setAddSecOpen(false);
            reload();
          }}
        />
      )}
      {editSec && (
        <SectionFormModal
          courseId={course.id}
          section={editSec}
          onClose={() => setEditSec(null)}
          onDone={() => {
            setEditSec(null);
            reload();
          }}
        />
      )}
      {addSessFor && (
        <SessionFormModal
          sectionId={addSessFor.id}
          onClose={() => setAddSessFor(null)}
          onDone={() => {
            setAddSessFor(null);
            reload();
          }}
        />
      )}
      {editSess && (
        <SessionFormModal
          sectionId={editSess.sectionId}
          session={editSess}
          onClose={() => setEditSess(null)}
          onDone={() => {
            setEditSess(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

function SectionFormModal({ courseId, section, onClose, onDone }) {
  const isEdit = !!section;
  const [type, setType] = useState(section?.type || "LECTURE");
  const [loading, setL] = useState(false),
    [err, setE] = useState("");
  const submit = async () => {
    setL(true);
    setE("");
    try {
      isEdit
        ? await api.updateSection(section.id, { type })
        : await api.addSection(courseId, { type });
      onDone();
    } catch (e) {
      setE(e.message);
    } finally {
      setL(false);
    }
  };
  return (
    <Modal
      title={isEdit ? "Edit Section" : "Add Section"}
      onClose={onClose}
      width={400}
    >
      <ErrMsg msg={err} />
      <Sel label="Type" value={type} onChange={setType} required>
        <option value="LECTURE">Lecture</option>
        <option value="LAB">Lab</option>
        <option value="PRACTICAL">Practical</option>
      </Sel>

      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <Btn variant="secondary" onClick={onClose}>
          Cancel
        </Btn>
        <Btn onClick={submit} loading={loading}>
          {isEdit ? "Save" : "Add"}
        </Btn>
      </div>
    </Modal>
  );
}

function SessionFormModal({ sectionId, session, onClose, onDone }) {
  const isEdit = !!session;
  const DAYS = [
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
    "SUNDAY",
  ];
  const [day, setDay] = useState(session?.dayOfWeek || "MONDAY");
  const [start, setStart] = useState(session?.startTime || "09:00");
  const [end, setEnd] = useState(session?.endTime || "10:30");
  const [room, setRoom] = useState(session?.room || "");
  const [name, setName] = useState(session?.name || "");
  const [cap, setCap] = useState(
    String(session?.maxCapacity || session?.capacity || 30),
  );
  const [profSearch, setProfSearch] = useState("");
  const [selProfId, setSelProfId] = useState(
    String(session?.professorId || ""),
  );
  const { data: profsData } = useApi(
    () => api.searchProfessors(profSearch),
    [profSearch],
  );
  const profs = profsData?.content || [];
  const [loading, setL] = useState(false),
    [err, setE] = useState("");

  const submit = async () => {
    if (!name) {
      setE("Session name is required");
      return;
    }
    if (!room) {
      setE("Room is required");
      return;
    }
    if (!cap || parseInt(cap) < 1) {
      setE("Capacity is required");
      return;
    }
    if (!selProfId) {
      setE("Please assign a professor to this session");
      return;
    }
    setL(true);
    setE("");
    try {
      const b = {
        dayOfWeek: day,
        startTime: start,
        endTime: end,
        room,
        name,
        maxCapacity: parseInt(cap),
        professorId: parseInt(selProfId),
      };
      isEdit
        ? await api.updateSession(session.id, b)
        : await api.addSession(sectionId, b);
      onDone();
    } catch (e) {
      setE(e.message);
    } finally {
      setL(false);
    }
  };

  return (
    <Modal
      title={isEdit ? "Edit Session" : "Add Session"}
      onClose={onClose}
      width={480}
    >
      <ErrMsg msg={err} />
      <Inp
        label="Session Name"
        value={name}
        onChange={setName}
        placeholder="e.g. Group A"
        required
      />
      <Sel label="Day of Week" value={day} onChange={setDay} required>
        {DAYS.map((d) => (
          <option key={d} value={d}>
            {d.charAt(0) + d.slice(1).toLowerCase()}
          </option>
        ))}
      </Sel>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Inp
          label="Start Time"
          type="time"
          value={start}
          onChange={setStart}
          required
        />
        <Inp
          label="End Time"
          type="time"
          value={end}
          onChange={setEnd}
          required
        />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Inp
          label="Room"
          value={room}
          onChange={setRoom}
          placeholder="e.g. B204"
          required
        />
        <Inp
          label="Max Capacity"
          type="number"
          value={cap}
          onChange={setCap}
          required
        />
      </div>
      <div style={{ marginBottom: 13 }}>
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
          Assign Professor *
        </div>
        <input
          value={profSearch}
          onChange={(e) => setProfSearch(e.target.value)}
          placeholder="Search professors…"
          style={{
            width: "100%",
            border: `1px solid ${C.border}`,
            borderRadius: 6,
            padding: "8px 12px",
            fontSize: 14,
            outline: "none",
            marginBottom: 6,
            boxSizing: "border-box",
          }}
        />
        {profs.length > 0 && (
          <div
            style={{
              border: `1px solid ${C.border}`,
              borderRadius: 6,
              maxHeight: 160,
              overflow: "auto",
            }}
          >
            {profs.map((p) => (
              <div
                key={p.id}
                onClick={() => {
                  setSelProfId(String(p.id));
                  setProfSearch(`${p.firstName} ${p.lastName}`);
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "8px 12px",
                  cursor: "pointer",
                  background: selProfId === String(p.id) ? "#eff6ff" : "#fff",
                  borderBottom: `1px solid ${C.border}`,
                }}
                onMouseOver={(e) =>
                  (e.currentTarget.style.background = "#f9fafb")
                }
                onMouseOut={(e) =>
                  (e.currentTarget.style.background =
                    selProfId === String(p.id) ? "#eff6ff" : "#fff")
                }
              >
                <Avatar
                  name={`${p.firstName} ${p.lastName}`}
                  size={28}
                  url={p.profilePictureUrl}
                />
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>
                    {p.firstName} {p.lastName}
                  </div>
                  <div style={{ fontSize: 11, color: C.sub }}>
                    {p.department || p.faculty || ""}
                  </div>
                </div>
                {selProfId === String(p.id) && (
                  <span
                    style={{
                      marginLeft: "auto",
                      color: C.blue,
                      fontWeight: 700,
                    }}
                  >
                    ✓
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
        {selProfId && !profSearch && (
          <div style={{ fontSize: 12, color: C.sub, marginTop: 4 }}>
            Professor ID {selProfId} assigned. Search to change.
          </div>
        )}
      </div>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <Btn variant="secondary" onClick={onClose}>
          Cancel
        </Btn>
        <Btn onClick={submit} loading={loading}>
          {isEdit ? "Save Changes" : "Add Session"}
        </Btn>
      </div>
    </Modal>
  );
}

// ─── ADMIN: USERS ─────────────────────────────────────────────────────────────
function AdminUsers() {
  const [role, setRole] = useState(""),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(0),
    [showCreate, setShowCreate] = useState(false),
    [editUser, setEditUser] = useState(null);
  const { data, loading, error, reload } = useApi(
    () => api.getUsers(role || undefined, search || undefined, page),
    [role, search, page],
  );
  const users = data?.content || [];
  const toggleStatus = async (u) => {
    const isDeactivated = !!u.deactivated;
    if (
      !window.confirm(
        `${isDeactivated ? "Activate" : "Deactivate"} ${u.firstName} ${u.lastName}?`,
      )
    )
      return;
    try {
      await api.updateUserStatus(u.id, !isDeactivated);
      reload();
    } catch (e) {
      alert(e.message);
    }
  };
  return (
    <div>
      <div
        style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}
      >
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          placeholder="Search users…"
          style={{
            flex: 1,
            minWidth: 180,
            border: `1px solid ${C.border}`,
            borderRadius: 8,
            padding: "8px 14px",
            fontSize: 14,
            outline: "none",
          }}
        />
        <select
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(0);
          }}
          style={{
            border: `1px solid ${C.border}`,
            borderRadius: 8,
            padding: "8px 14px",
            fontSize: 14,
            outline: "none",
          }}
        >
          <option value="">All Roles</option>
          <option value="ROLE_STUDENT">Students</option>
          <option value="ROLE_PROF">Professors</option>
          <option value="ROLE_ADMIN">Admins</option>
        </select>
        <Btn onClick={() => setShowCreate(true)}>+ Create User</Btn>
      </div>
      {loading ? (
        <Spin />
      ) : error ? (
        <ErrView msg={error} onRetry={reload} />
      ) : (
        <>
          <div
            style={{
              background: "#fff",
              borderRadius: 10,
              border: `1px solid ${C.border}`,
              overflow: "hidden",
              marginBottom: 12,
            }}
          >
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#f9fafb" }}>
                  {["NAME", "EMAIL", "UNIV ID", "ROLE", "STATUS", ""].map(
                    (h) => (
                      <th
                        key={h}
                        style={{
                          padding: "10px 14px",
                          textAlign: "left",
                          fontSize: 11,
                          fontWeight: 700,
                          color: C.sub,
                          letterSpacing: 0.5,
                        }}
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} style={{ borderTop: `1px solid ${C.border}` }}>
                    <td style={{ padding: "11px 14px" }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <Avatar
                          name={`${u.firstName} ${u.lastName}`}
                          size={28}
                          url={u.profilePictureUrl}
                        />
                        <span style={{ fontWeight: 600, fontSize: 13 }}>
                          {u.firstName} {u.lastName}
                        </span>
                      </div>
                    </td>
                    <td
                      style={{
                        padding: "11px 14px",
                        fontSize: 13,
                        color: C.sub,
                      }}
                    >
                      {u.email}
                    </td>
                    <td
                      style={{
                        padding: "11px 14px",
                        fontSize: 13,
                        color: C.sub,
                      }}
                    >
                      {u.universityId}
                    </td>
                    <td style={{ padding: "11px 14px" }}>
                      <Badge
                        label={u.role?.replace("ROLE_", "")}
                        color={
                          u.role === "ROLE_ADMIN"
                            ? "#fee2e2"
                            : u.role === "ROLE_PROF"
                              ? "#ede9fe"
                              : "#dbeafe"
                        }
                        textColor={
                          u.role === "ROLE_ADMIN"
                            ? C.red
                            : u.role === "ROLE_PROF"
                              ? "#6d28d9"
                              : "#1d4ed8"
                        }
                      />
                    </td>
                    <td style={{ padding: "11px 14px" }}>
                      <Badge
                        label={u.deactivated ? "Inactive" : "Active"}
                        color={u.deactivated ? "#fee2e2" : "#d1fae5"}
                        textColor={u.deactivated ? C.red : "#065f46"}
                      />
                    </td>
                    <td style={{ padding: "11px 14px" }}>
                      <div style={{ display: "flex", gap: 6 }}>
                        <Btn
                          variant="secondary"
                          onClick={() => setEditUser(u)}
                          style={{ fontSize: 11, padding: "3px 10px" }}
                        >
                          Edit
                        </Btn>
                        <Btn
                          variant={u.deactivated ? "green" : "danger"}
                          onClick={() => toggleStatus(u)}
                          style={{ fontSize: 11, padding: "3px 10px" }}
                        >
                          {u.deactivated ? "Activate" : "Deactivate"}
                        </Btn>
                      </div>
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      style={{ padding: 24, textAlign: "center", color: C.sub }}
                    >
                      No users found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
            <Btn
              variant="secondary"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
            >
              ← Prev
            </Btn>
            <span style={{ padding: "8px 14px", fontSize: 13, color: C.sub }}>
              Page {page + 1} of {data?.totalPages || 1}
            </span>
            <Btn
              variant="secondary"
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= (data?.totalPages || 1) - 1}
            >
              Next →
            </Btn>
          </div>
        </>
      )}
      {showCreate && (
        <AdminCreateUserModal
          onClose={() => setShowCreate(false)}
          onDone={() => {
            setShowCreate(false);
            reload();
          }}
        />
      )}
      {editUser && (
        <AdminEditUserModal
          user={editUser}
          onClose={() => setEditUser(null)}
          onDone={() => {
            setEditUser(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

function AdminCreateUserModal({ onClose, onDone }) {
  const [fn, setFn] = useState(""),
    [ln, setLn] = useState(""),
    [email, setEmail] = useState(""),
    [pass, setPass] = useState(""),
    [uid, setUid] = useState(""),
    [role, setRole] = useState("ROLE_STUDENT");
  const [loading, setL] = useState(false),
    [err, setE] = useState("");
  const submit = async () => {
    if (!fn || !ln || !email || !pass || !uid) {
      setE("All fields required");
      return;
    }
    if (pass.length < 8) {
      setE("Password must be at least 8 characters");
      return;
    }
    setL(true);
    setE("");
    try {
      await api.createUserByAdmin({
        firstName: fn,
        lastName: ln,
        email,
        password: pass,
        universityId: uid,
        role,
      });
      onDone();
    } catch (e) {
      setE(e.message);
    } finally {
      setL(false);
    }
  };
  return (
    <Modal title="Create User" onClose={onClose} width={460}>
      <ErrMsg msg={err} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Inp label="First Name" value={fn} onChange={setFn} required />
        <Inp label="Last Name" value={ln} onChange={setLn} required />
      </div>
      <Inp
        label="Email"
        type="email"
        value={email}
        onChange={setEmail}
        required
      />
      <Inp label="University ID" value={uid} onChange={setUid} required />
      <Inp
        label="Password"
        type="password"
        value={pass}
        onChange={setPass}
        required
      />
      <Sel label="Role" value={role} onChange={setRole}>
        <option value="ROLE_STUDENT">Student</option>
        <option value="ROLE_PROF">Professor</option>
        <option value="ROLE_ADMIN">Admin</option>
      </Sel>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <Btn variant="secondary" onClick={onClose}>
          Cancel
        </Btn>
        <Btn onClick={submit} loading={loading}>
          Create User
        </Btn>
      </div>
    </Modal>
  );
}

function AdminEditUserModal({ user, onClose, onDone }) {
  const [tab, setTab] = useState("profile");
  const [fn, setFn] = useState(user.firstName || ""),
    [ln, setLn] = useState(user.lastName || "");
  const [dept, setDept] = useState(user.department || ""),
    [title, setTitle] = useState(user.title || ""),
    [office, setOffice] = useState(user.office || "");
  const [profLoading, setProfL] = useState(false),
    [profErr, setProfE] = useState("");
  const [newPass, setNewPass] = useState(""),
    [confirmPass, setConfirmPass] = useState("");
  const [pwLoading, setPwL] = useState(false),
    [pwErr, setPwE] = useState(""),
    [pwOk, setPwOk] = useState(false);

  const saveProfile = async () => {
    setProfL(true);
    setProfE("");
    try {
      await api.updateUserByAdmin(user.id, {
        firstName: fn,
        lastName: ln,
        department: dept,
        title,
        office,
      });
      onDone();
    } catch (e) {
      setProfE(e.message);
    } finally {
      setProfL(false);
    }
  };
  const resetPassword = async () => {
    if (!newPass) {
      setPwE("New password is required");
      return;
    }
    if (newPass.length < 8) {
      setPwE("Password must be at least 8 characters");
      return;
    }
    if (newPass !== confirmPass) {
      setPwE("Passwords do not match");
      return;
    }
    setPwL(true);
    setPwE("");
    try {
      await api.resetUserPassword(user.id, newPass);
      setPwOk(true);
      setNewPass("");
      setConfirmPass("");
    } catch (e) {
      setPwE(e.message);
    } finally {
      setPwL(false);
    }
  };

  return (
    <Modal
      title={`Edit — ${user.firstName} ${user.lastName}`}
      onClose={onClose}
      width={480}
    >
      <div
        style={{
          display: "flex",
          gap: 0,
          marginBottom: 20,
          borderBottom: `1px solid ${C.border}`,
        }}
      >
        {[
          ["profile", "Profile"],
          ["password", "Reset Password"],
        ].map(([t, l]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              background: "none",
              border: "none",
              padding: "8px 18px",
              cursor: "pointer",
              fontWeight: tab === t ? 600 : 400,
              color: tab === t ? C.navy : C.sub,
              borderBottom:
                tab === t ? `2px solid ${C.navy}` : "2px solid transparent",
              fontSize: 14,
            }}
          >
            {l}
          </button>
        ))}
      </div>
      {tab === "profile" && (
        <>
          <ErrMsg msg={profErr} />
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
          >
            <Inp label="First Name" value={fn} onChange={setFn} required />
            <Inp label="Last Name" value={ln} onChange={setLn} required />
          </div>
          {user.role === "ROLE_PROF" && (
            <>
              <Inp label="Department" value={dept} onChange={setDept} />
              <Inp label="Title" value={title} onChange={setTitle} />
              <Inp label="Office" value={office} onChange={setOffice} />
            </>
          )}
          <Inp label="Email" value={user.email} disabled />
          <Inp label="University ID" value={user.universityId} disabled />
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <Btn variant="secondary" onClick={onClose}>
              Cancel
            </Btn>
            <Btn onClick={saveProfile} loading={profLoading}>
              Save
            </Btn>
          </div>
        </>
      )}
      {tab === "password" && (
        <>
          <ErrMsg msg={pwErr} />
          {pwOk && (
            <div
              style={{
                background: "#d1fae5",
                color: "#065f46",
                borderRadius: 8,
                padding: "12px 16px",
                marginBottom: 14,
                fontWeight: 600,
              }}
            >
              ✓ Password reset successfully.
            </div>
          )}
          <div
            style={{
              background: "#eff6ff",
              border: `1px solid #bfdbfe`,
              borderRadius: 6,
              padding: "10px 12px",
              fontSize: 12,
              color: "#1e40af",
              marginBottom: 14,
            }}
          >
            ℹ️ As admin you can set a new password for{" "}
            <b>
              {user.firstName} {user.lastName}
            </b>{" "}
            without needing their current password. The user will need to use
            this new password on their next login.
          </div>
          <Inp
            label="New Password"
            type="password"
            value={newPass}
            onChange={setNewPass}
            placeholder="Minimum 8 characters"
            required
          />
          <Inp
            label="Confirm New Password"
            type="password"
            value={confirmPass}
            onChange={setConfirmPass}
            required
          />
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <Btn variant="secondary" onClick={onClose}>
              Cancel
            </Btn>
            <Btn variant="orange" onClick={resetPassword} loading={pwLoading}>
              Reset Password
            </Btn>
          </div>
        </>
      )}
    </Modal>
  );
}

// ─── ADMIN: SEMESTERS & DOMAINS ───────────────────────────────────────────────
function AdminSemesters() {
  const { data, loading, error, reload } = useApi(() => api.getSemesters());
  const sems = data?.content || [];
  const [showCreate, setShowCreate] = useState(false),
    [editSem, setEditSem] = useState(null);
  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <h3 style={{ margin: 0 }}>Semesters</h3>
        <Btn onClick={() => setShowCreate(true)}>+ Create Semester</Btn>
      </div>
      {loading ? (
        <Spin />
      ) : error ? (
        <ErrView msg={error} onRetry={reload} />
      ) : (
        <div
          style={{
            background: "#fff",
            borderRadius: 10,
            border: `1px solid ${C.border}`,
            overflow: "hidden",
          }}
        >
          {sems.length === 0 ? (
            <Empty icon="📅" msg="No semesters yet" />
          ) : (
            sems.map((s, i) => (
              <div
                key={s.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  padding: "14px 20px",
                  borderBottom:
                    i < sems.length - 1 ? `1px solid ${C.border}` : "none",
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{s.name}</div>
                  <div style={{ fontSize: 12, color: C.sub }}>
                    {fmtDate(s.startDate)} – {fmtDate(s.endDate)} · Enrollment:{" "}
                    {fmtDate(s.enrollmentStartDate)} –{" "}
                    {fmtDate(s.enrollmentEndDate)}
                  </div>
                </div>
                <Badge
                  label={s.isActive ? "Active" : "Inactive"}
                  color={s.isActive ? "#d1fae5" : "#f3f4f6"}
                  textColor={s.isActive ? "#065f46" : C.sub}
                />
                <Btn
                  variant="secondary"
                  onClick={() => setEditSem(s)}
                  style={{ fontSize: 12, padding: "5px 12px" }}
                >
                  Edit
                </Btn>
              </div>
            ))
          )}
        </div>
      )}
      {showCreate && (
        <SemesterFormModal
          onClose={() => setShowCreate(false)}
          onDone={() => {
            setShowCreate(false);
            reload();
          }}
        />
      )}
      {editSem && (
        <SemesterFormModal
          sem={editSem}
          onClose={() => setEditSem(null)}
          onDone={() => {
            setEditSem(null);
            reload();
          }}
        />
      )}
    </div>
  );
}

function SemesterFormModal({ sem, onClose, onDone }) {
  const isEdit = !!sem;
  const [name, setName] = useState(sem?.name || ""),
    [start, setStart] = useState(sem?.startDate || ""),
    [end, setEnd] = useState(sem?.endDate || "");
  const [enrStart, setEnrStart] = useState(sem?.enrollmentStartDate || ""),
    [enrEnd, setEnrEnd] = useState(sem?.enrollmentEndDate || "");
  const [loading, setL] = useState(false),
    [err, setE] = useState("");
  const submit = async () => {
    if (!name || !start || !end || !enrStart || !enrEnd) {
      setE("All fields required");
      return;
    }
    setL(true);
    setE("");
    try {
      const b = {
        name,
        startDate: start,
        endDate: end,
        enrollmentStartDate: enrStart,
        enrollmentEndDate: enrEnd,
      };
      isEdit
        ? await api.updateSemester(sem.id, b)
        : await api.createSemester(b);
      onDone();
    } catch (e) {
      setE(e.message);
    } finally {
      setL(false);
    }
  };
  return (
    <Modal
      title={isEdit ? "Edit Semester" : "Create Semester"}
      onClose={onClose}
      width={460}
    >
      <ErrMsg msg={err} />
      <Inp
        label="Semester Name"
        value={name}
        onChange={setName}
        placeholder="e.g. Spring 2027"
        required
      />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Inp
          label="Start Date"
          type="date"
          value={start}
          onChange={setStart}
          required
        />
        <Inp
          label="End Date"
          type="date"
          value={end}
          onChange={setEnd}
          required
        />
        <Inp
          label="Enrollment Start"
          type="date"
          value={enrStart}
          onChange={setEnrStart}
          required
        />
        <Inp
          label="Enrollment End"
          type="date"
          value={enrEnd}
          onChange={setEnrEnd}
          required
        />
      </div>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <Btn variant="secondary" onClick={onClose}>
          Cancel
        </Btn>
        <Btn onClick={submit} loading={loading}>
          {isEdit ? "Save" : "Create"}
        </Btn>
      </div>
    </Modal>
  );
}

function AdminDomains() {
  const { data, loading, reload } = useApi(() => api.getDomains());
  const [list, setList] = useState(null),
    [saving, setSaving] = useState(false),
    [err, setE] = useState("");
  useEffect(() => {
    if (data) setList([...data]);
  }, [data]);
  const save = async () => {
    setSaving(true);
    setE("");
    try {
      await api.updateDomains({ domains: list.filter(Boolean) });
      reload();
    } catch (e) {
      setE(e.message);
    } finally {
      setSaving(false);
    }
  };
  if (loading) return <Spin />;
  const d = list || [];
  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <h3 style={{ margin: 0 }}>Allowed Email Domains</h3>
        <Btn onClick={() => setList([...d, ""])}>+ Add Domain</Btn>
      </div>
      <ErrMsg msg={err} />
      <div
        style={{
          background: "#fff",
          borderRadius: 10,
          border: `1px solid ${C.border}`,
          padding: 20,
          marginBottom: 16,
        }}
      >
        {d.length === 0 && (
          <div style={{ color: C.sub, textAlign: "center", padding: "12px 0" }}>
            No domains configured.
          </div>
        )}
        {d.map((dm, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              gap: 10,
              alignItems: "center",
              marginBottom: 10,
            }}
          >
            <input
              value={dm}
              onChange={(e) => {
                const n = [...d];
                n[i] = e.target.value;
                setList(n);
              }}
              placeholder="e.g. university.edu"
              style={{
                flex: 1,
                border: `1px solid ${C.border}`,
                borderRadius: 6,
                padding: "8px 12px",
                fontSize: 14,
                outline: "none",
              }}
            />
            <button
              onClick={() => setList(d.filter((_, j) => j !== i))}
              style={{
                background: "#fee2e2",
                border: "none",
                color: C.red,
                borderRadius: 6,
                width: 32,
                height: 32,
                cursor: "pointer",
                fontSize: 16,
              }}
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <Btn onClick={save} loading={saving}>
        Save Domains
      </Btn>
    </div>
  );
}

// ─── APP SHELLS ───────────────────────────────────────────────────────────────
function StudentApp({ me, onLogout, onUpdateMe }) {
  const [page, setPage] = useState("courses"),
    [activeCourse, setActiveCourse] = useState(null),
    [courseTab, setCourseTab] = useState("Stream"),
    [activePost, setActivePost] = useState(null),
    [quizState, setQuizState] = useState(null),
    [quizSub, setQuizSub] = useState(null),
    [profileOpen, setProfileOpen] = useState(false);
  const [notifCount, refreshNotif] = useNotifPoll();
  const navTop = [
    { label: "Home", key: "courses" },
    { label: "Pending Tasks", key: "tasks" },
    { label: "My Submissions", key: "submissions" },
    { label: "Grade Book", key: "grades" },
    { label: "Browse & Enroll", key: "browse" },
    { label: "My Enrollments", key: "enrollments" },
    { label: "Schedule", key: "schedule" },
    { label: "Directory", key: "directory" },
  ];
  const sideItems = [
    { label: "My Courses", icon: "⊞", key: "courses" },
    {
      label: "Notifications",
      icon: "🔔",
      key: "notifications",
      badge: notifCount,
    },
  ];
  const inCourse = page === "course";
  const nav = (p) => {
    setPage(p);
    setActiveCourse(null);
    setActivePost(null);
    setQuizState(null);
  };
  return (
    <div
      style={{
        display: "flex",
        height: "100vh",
        fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
        fontSize: 14,
        background: C.bg,
      }}
    >
      <Sidebar
        items={sideItems}
        activePage={page}
        onNav={nav}
        inCourse={inCourse}
        onBack={() => nav("courses")}
        courseTab={courseTab}
        setCourseTab={(t) => {
          setCourseTab(t);
          setActivePost(null);
          setQuizState(null);
        }}
      />
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <TopNav
          me={me}
          navItems={navTop}
          activePage={page}
          onNav={nav}
          onProfile={() => setProfileOpen(true)}
          onLogout={onLogout}
          notifCount={notifCount}
        />
        <div style={{ flex: 1, overflow: "auto" }}>
          {page === "courses" && (
            <CoursesBoard
              onOpen={(c) => {
                setActiveCourse(c);
                setCourseTab("Stream");
                setActivePost(null);
                setQuizState(null);
                setPage("course");
              }}
            />
          )}
          {page === "tasks" && <PendingTasksPage />}
          {page === "submissions" && <MySubmissionsPage />}
          {page === "grades" && <GradeBook />}
          {page === "browse" && <BrowseEnrollPage />}
          {page === "enrollments" && <MyEnrollmentsPage />}
          {page === "schedule" && <SchedulePage />}
          {page === "directory" && <ProfessorDirectoryPage />}
          {page === "notifications" && (
            <NotificationsPage onCountChange={refreshNotif} />
          )}
          {page === "course" &&
            activeCourse &&
            !activePost &&
            quizState === null &&
            (courseTab === "Stream" || courseTab === "Classwork") && (
              <CourseStream
                course={activeCourse}
                onOpen={(p) => {
                  setActivePost(p);
                  setQuizState(null);
                }}
                me={me}
              />
            )}
          {page === "course" &&
            activeCourse &&
            !activePost &&
            quizState === null &&
            courseTab === "Students" && <StudentsPage course={activeCourse} />}
          {page === "course" && activePost && quizState === null && (
            <ItemDetail
              post={activePost}
              course={activeCourse}
              onBack={() => setActivePost(null)}
              me={me}
              onStartQuiz={() => setQuizState("active")}
            />
          )}
          {page === "course" && activePost && quizState === "active" && (
            <QuizActive
              post={activePost}
              course={activeCourse}
              onDone={(s) => {
                setQuizSub(s);
                setQuizState("result");
              }}
            />
          )}
          {page === "course" && activePost && quizState === "result" && (
            <QuizResult
              submission={quizSub}
              post={activePost}
              onBack={() => {
                setActivePost(null);
                setQuizState(null);
              }}
            />
          )}
        </div>
      </div>
      {profileOpen && (
        <ProfileModal
          me={me}
          onClose={() => setProfileOpen(false)}
          onUpdate={onUpdateMe}
          onLogout={onLogout}
        />
      )}
    </div>
  );
}

function ProfessorApp({ me, onLogout, onUpdateMe }) {
  const [page, setPage] = useState("dashboard"),
    [modal, setModal] = useState(null),
    [activeCourse, setActiveCourse] = useState(null),
    [courseTab, setCourseTab] = useState("Stream"),
    [activePost, setActivePost] = useState(null),
    [profileOpen, setProfileOpen] = useState(false),
    [createPost, setCreatePost] = useState(null);
  const { data: courses, reload: reloadCourses } = useApi(() =>
    api.myCourses(),
  );
  const [notifCount, refreshNotif] = useNotifPoll();
  const navTop = [
    { label: "Home", key: "dashboard" },
    { label: "Schedule", key: "schedule" },
  ];
  const sideItems = [
    { label: "My Courses", icon: "⊞", key: "dashboard" },
    {
      label: "Notifications",
      icon: "🔔",
      key: "notifications",
      badge: notifCount,
    },
  ];
  const inCourse = page === "course";
  const nav = (p) => {
    setPage(p);
    setActiveCourse(null);
    setActivePost(null);
  };
  const handleCreatePost = (type, editPost) => {
    if (editPost) {
      setCreatePost({ type, courseId: activeCourse?.id, editPost });
    } else {
      setCreatePost({ type, courseId: activeCourse?.id });
    }
  };
  return (
    <div
      style={{
        display: "flex",
        height: "100vh",
        fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
        fontSize: 14,
        background: C.bg,
      }}
    >
      <Sidebar
        items={sideItems}
        activePage={page}
        onNav={nav}
        inCourse={inCourse}
        onBack={() => nav("dashboard")}
        courseTab={courseTab}
        setCourseTab={(t) => {
          setCourseTab(t);
          setActivePost(null);
        }}
      />
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <TopNav
          me={me}
          navItems={navTop}
          activePage={page}
          onNav={nav}
          onProfile={() => setProfileOpen(true)}
          onLogout={onLogout}
          notifCount={notifCount}
        />
        <div style={{ flex: 1, overflow: "auto" }}>
          {page === "dashboard" && (
            <ProfDashboard
              me={me}
              onOpenCourse={(c) => {
                setActiveCourse(c);
                setCourseTab("Stream");
                setActivePost(null);
                setPage("course");
              }}
              setModal={setModal}
            />
          )}
          {page === "schedule" && <SchedulePage isProf />}
          {page === "notifications" && (
            <NotificationsPage onCountChange={refreshNotif} />
          )}
          {page === "course" &&
            activeCourse &&
            !activePost &&
            (courseTab === "Stream" || courseTab === "Classwork") && (
              <CourseStream
                course={activeCourse}
                onOpen={(p) => setActivePost(p)}
                isProf
                me={me}
                onCreatePost={(type, editPost) =>
                  handleCreatePost(type, editPost)
                }
              />
            )}
          {page === "course" &&
            activeCourse &&
            !activePost &&
            courseTab === "Students" && (
              <StudentsPage course={activeCourse} isProf />
            )}
          {page === "course" && activePost && (
            <ItemDetail
              post={activePost}
              course={activeCourse}
              onBack={() => setActivePost(null)}
              isProf
              me={me}
            />
          )}
        </div>
      </div>
      {modal === "announcement" && (
        <AnnouncementModal
          onClose={() => setModal(null)}
          courses={courses || []}
        />
      )}
      {modal === "viewRoster" && (
        <ViewRosterModal
          onClose={() => setModal(null)}
          courses={courses || []}
        />
      )}
      {(modal === "createAssignment" ||
        modal === "createQuiz" ||
        modal === "createMaterial") && (
        <QuickPostModal
          type={
            modal === "createAssignment"
              ? "Assignment"
              : modal === "createQuiz"
                ? "Quiz"
                : "Material"
          }
          onClose={() => setModal(null)}
          courses={courses || []}
        />
      )}
      {createPost && (
        <CreatePostModal
          type={createPost.type}
          courseId={createPost.courseId}
          editPost={createPost.editPost}
          onClose={() => setCreatePost(null)}
          onDone={() => setCreatePost(null)}
        />
      )}
      {profileOpen && (
        <ProfileModal
          me={me}
          onClose={() => setProfileOpen(false)}
          onUpdate={onUpdateMe}
          onLogout={onLogout}
        />
      )}
    </div>
  );
}

function AdminApp({ me, onLogout, onUpdateMe }) {
  const [page, setPage] = useState("dashboard"),
    [profileOpen, setProfileOpen] = useState(false);
  const [notifCount, refreshNotif] = useNotifPoll();
  const navTop = [
    { label: "Dashboard", key: "dashboard" },
    { label: "Directory", key: "directory" },
  ];
  const sideItems = [
    { label: "Dashboard", icon: "⊞", key: "dashboard" },
    {
      label: "Notifications",
      icon: "🔔",
      key: "notifications",
      badge: notifCount,
    },
  ];
  return (
    <div
      style={{
        display: "flex",
        height: "100vh",
        fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
        fontSize: 14,
        background: C.bg,
      }}
    >
      <Sidebar
        items={sideItems}
        activePage={page}
        onNav={setPage}
        inCourse={false}
        courseTab=""
        setCourseTab={() => {}}
      />
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <TopNav
          me={me}
          navItems={navTop}
          activePage={page}
          onNav={setPage}
          onProfile={() => setProfileOpen(true)}
          onLogout={onLogout}
          notifCount={notifCount}
        />
        <div style={{ flex: 1, overflow: "auto" }}>
          {page === "dashboard" && <AdminDashboard />}
          {page === "directory" && <ProfessorDirectoryPage />}
          {page === "notifications" && (
            <NotificationsPage onCountChange={refreshNotif} />
          )}
        </div>
      </div>
      {profileOpen && (
        <ProfileModal
          me={me}
          onClose={() => setProfileOpen(false)}
          onUpdate={onUpdateMe}
          onLogout={onLogout}
        />
      )}
    </div>
  );
}

export default function App() {
  const [me, setMe] = useState(null);
  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {}
    clearTokens();
    setMe(null);
  };
  if (!me) return <LoginPage onLogin={setMe} />;
  if (me.role === "ROLE_ADMIN")
    return <AdminApp me={me} onLogout={handleLogout} onUpdateMe={setMe} />;
  if (me.role === "ROLE_PROF")
    return <ProfessorApp me={me} onLogout={handleLogout} onUpdateMe={setMe} />;
  return <StudentApp me={me} onLogout={handleLogout} onUpdateMe={setMe} />;
}
