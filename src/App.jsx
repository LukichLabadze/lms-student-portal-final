import { useState, useEffect, useRef, useCallback } from 'react';
import { api, clearTokens, C, useApi, useNotifPoll } from './shared/api';
import { TopNav, Sidebar } from './shared/components';
import { LoginPage, ProfileModal, AdminDashboard, ProfessorDirectoryPage, NotificationsPage, ProfDashboard, SchedulePage, CourseStream, StudentsPage, ItemDetail, AnnouncementModal, ViewRosterModal, QuickPostModal, CreatePostModal, BrowseEnrollPage, MyEnrollmentsPage, SwapSessionModal, PendingTasksPage, MySubmissionsPage, GradeBook, CoursesBoard, QuizActive, QuizResult } from './shared/pages';
export function StudentApp({ me, onLogout, onUpdateMe }) {
  const [page, setPage] = useState("courses"),
    [activeCourse, setActiveCourse] = useState(null),
    [courseTab, setCourseTab] = useState("Stream"),
    [activePost, setActivePost] = useState(null),
    [quizState, setQuizState] = useState(null),
    [quizPost, setQuizPost] = useState(null),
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
    setQuizPost(null);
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
          setQuizPost(null);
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
              onStartQuiz={(fullPost) => {
                setQuizPost(fullPost);
                setQuizState("active");
              }}
            />
          )}
          {page === "course" && activePost && quizState === "active" && (
            <QuizActive
              post={quizPost || activePost}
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
                setQuizPost(null);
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

export function ProfessorApp({ me, onLogout, onUpdateMe }) {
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

export function AdminApp({ me, onLogout, onUpdateMe }) {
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
