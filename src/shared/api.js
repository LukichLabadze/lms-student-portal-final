import { useState, useEffect, useRef, useCallback } from "react";

export const BASE = "http://localhost:8080/api/v1";
export let _token = null,
  _refreshToken = null;
export const setTokens = (t, r) => {
  _token = t;
  _refreshToken = r;
};
export const clearTokens = () => {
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

export const api = {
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
  getPost: (cid, pid) => 
    apiFetch(`/courses/${cid}/posts/${pid}`),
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
export const C = {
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
export const COLORS = [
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
export const cc = (s) => COLORS[(s?.charCodeAt(0) || 0) % COLORS.length];
export const PTB = {
  ASSIGNMENT: "#dbeafe",
  MATERIAL: "#d1fae5",
  ANNOUNCEMENT: "#fef3c7",
  QUIZ: "#ede9fe",
  EXAM: "#fee2e2",
  DISCUSSION: "#f0fdf4",
};
export const PTC = {
  ASSIGNMENT: "#1d4ed8",
  MATERIAL: "#065f46",
  ANNOUNCEMENT: "#b45309",
  QUIZ: "#6d28d9",
  EXAM: "#dc2626",
  DISCUSSION: "#15803d",
};
export const PTI = {
  ASSIGNMENT: "📋",
  MATERIAL: "📄",
  ANNOUNCEMENT: "📢",
  QUIZ: "⭐",
  EXAM: "📝",
  DISCUSSION: "💬",
};
export const fmtDate = (dt) =>
  dt
    ? new Date(dt).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";
export const fmtDT = (dt) =>
  dt
    ? new Date(dt).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";
export const ago = (dt) => {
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

export function useApi(fn, deps = []) {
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
export function useNotifPoll() {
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
