import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import useAuth from './hooks/useAuth';
import Loader from './components/common/Loader';
import Seo from './components/common/Seo';
import PwaServiceWorkerRegistration from './components/common/PwaServiceWorkerRegistration';
import AndroidUpdateNotice from './components/common/AndroidUpdateNotice';
import './components/admin/adminWorkspace.css';

const YouthLogin = lazy(() => import('./pages/auth/YouthLogin'));
const Landing = lazy(() => import('./pages/Landing'));
const YouthRegister = lazy(() => import('./pages/auth/YouthRegister'));
const OrgLogin = lazy(() => import('./pages/auth/OrgLogin'));
const OrgRegister = lazy(() => import('./pages/auth/OrgRegister'));
const OrgReinstate = lazy(() => import('./pages/auth/OrgReinstate'));
const PasswordRecovery = lazy(() => import('./pages/auth/PasswordRecovery'));
const YouthHome = lazy(() => import('./pages/youth/Home'));
const YouthCourses = lazy(() => import('./pages/youth/Courses'));
const MyCourses = lazy(() => import('./pages/youth/MyCourses'));
const GroupChats = lazy(() => import('./pages/youth/GroupChats'));
const CourseDetail = lazy(() => import('./pages/youth/CourseDetail'));
const YouthApplications = lazy(() => import('./pages/youth/Applications'));
const CourseCall = lazy(() => import('./pages/youth/CourseCall'));
const CourseDiscussion = lazy(() => import('./pages/youth/CourseDiscussion'));
const YouthNotifications = lazy(() => import('./pages/youth/Notifications'));
const YouthProfile = lazy(() => import('./pages/youth/Profile'));
const YouthSettings = lazy(() => import('./pages/youth/Settings'));
const YouthAccount = lazy(() => import('./pages/youth/Account'));
const YouthQuickAccess = lazy(() => import('./pages/youth/QuickAccess'));
const Preferences = lazy(() => import('./pages/youth/Preferences'));
const CourseClassroom = lazy(() => import('./pages/youth/CourseClassroom'));
const LearnerAttendance = lazy(() => import('./pages/learning/LearnerAttendance'));
const LearnerAssessments = lazy(() => import('./pages/learning/LearnerAssessments'));
const LearnerCertificates = lazy(() => import('./pages/learning/LearnerCertificates'));
const OrgDashboard = lazy(() => import('./pages/organisation/Dashboard'));
const CourseAnalytics = lazy(() => import('./pages/organisation/CourseAnalytics'));
const OrgCourses = lazy(() => import('./pages/organisation/Courses'));
const OrgCourseForm = lazy(() => import('./pages/organisation/CourseForm'));
const OrgCourseDetail = lazy(() => import('./pages/organisation/CourseDetail'));
const OrgGroupChats = lazy(() => import('./pages/organisation/GroupChats'));
const OrgApplications = lazy(() => import('./pages/organisation/Applications'));
const OrgProfile = lazy(() => import('./pages/organisation/Profile'));
const OrgSettings = lazy(() => import('./pages/organisation/Settings'));
const InstructorDashboard = lazy(() => import('./pages/instructor/Dashboard'));
const InstructorClasses = lazy(() => import('./pages/instructor/Classes'));
const InstructorAssessments = lazy(() => import('./pages/instructor/Assessments'));
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminOrganisations = lazy(() => import('./pages/admin/Organisations'));
const AdminCourses = lazy(() => import('./pages/admin/Courses'));
const AdminUsers = lazy(() => import('./pages/admin/Users'));
const AdminSettings = lazy(() => import('./pages/admin/Settings'));
const AdminCourseDetail = lazy(() => import('./pages/admin/CourseDetail'));
const AdminNotifications = lazy(() => import('./pages/admin/Notifications'));
const AdminUpdates = lazy(() => import('./pages/admin/Updates'));
const PlannedFeature = lazy(() => import('./pages/admin/PlannedFeature'));
const LearnerProgress = lazy(() => import('./pages/learning/LearnerProgress'));
const LearnerSchedule = lazy(() => import('./pages/learning/LearnerSchedule'));
const OrgNotifications = lazy(() => import('./pages/organisation/Notifications'));
const Updates = lazy(() => import('./pages/Updates'));
const PublicCourseCatalogue = lazy(() => import('./pages/PublicCourseCatalogue'));
const PublicCourseDetail = lazy(() => import('./pages/PublicCourseDetail'));
const PublicInfoPage = lazy(() => import('./pages/PublicInfoPage'));
const Impact = lazy(() => import('./pages/organisation/Impact'));
const CourseOutcomes = lazy(() => import('./pages/organisation/CourseOutcomes'));
const OutcomeForm = lazy(() => import('./pages/youth/OutcomeForm'));
const PublicYouthProfile = lazy(() => import('./pages/common/PublicYouthProfile'));
const PublicOrganisationProfile = lazy(() => import('./pages/common/PublicOrganisationProfile'));
const Learners = lazy(() => import('./pages/organisation/Learners'));
const Team = lazy(() => import('./pages/organisation/Team'));
const Certificates = lazy(() => import('./pages/organisation/Certificates'));
const CertificateDesigner = lazy(() => import('./pages/organisation/CertificateDesigner'));
const PublicCertificateVerification = lazy(() => import('./pages/PublicCertificateVerification'));
const NotFound = lazy(() => import('./pages/NotFound'));
const CourseCallInvitationToast = lazy(() => import('./components/common/CourseCallInvitationToast'));
const GroupChatMessageToast = lazy(() => import('./components/common/GroupChatMessageToast'));
// Route guards 
const AuthRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  if (!user) return <Navigate to="/login" />;
  return children;
};

const YouthRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  if (!user) return <Navigate to="/login" />;
  if (user.role !== 'youth') return <Navigate to="/login" />;
  return children;
};

const OrgRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <Loader message="Preparing your organisation workspace..." />;
  if (!user) return <Navigate to="/org/login" />;
  if (!['organisation', 'org_admin', 'staff', 'trainee'].includes(user.role)) {
    return <Navigate to="/org/login" />;
  }
  return children;
};

const InstructorRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  if (!user) return <Navigate to="/org/login" />;
  if (user.role !== 'staff') return <Navigate to="/org/courses" />;
  return children;
};


const AdminRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  if (!user) return <Navigate to="/login" />;
  if (user.role !== 'admin') return <Navigate to="/login" />;
  return children;
};
function App () {
  const location = useLocation();
  const { user } = useAuth();
  const routeRefreshKey = `${location.pathname}:${location.state?.__refreshNonce || 0}`;

  return (
    <>
      <Seo />
      {user && (
        <Suspense fallback={null}>
          <CourseCallInvitationToast />
          <GroupChatMessageToast />
        </Suspense>
      )}
      <PwaServiceWorkerRegistration />
      <AndroidUpdateNotice />
      <Suspense fallback={<Loader />}>
      <Routes key={routeRefreshKey}>
        {/* Public */}

        <Route path="/" element={<Landing />} />
        <Route path="/updates" element={<Updates />} />
        <Route path="/catalogue" element={<PublicCourseCatalogue />} />
        <Route path="/catalogue/:id" element={<PublicCourseDetail />} />
        <Route path="/verify-certificate/:code" element={<PublicCertificateVerification />} />
        <Route path="/learning-formats" element={<PublicInfoPage page="learning-formats" />} />
        <Route path="/about" element={<PublicInfoPage page="about" />} />
        <Route path="/contact" element={<PublicInfoPage page="contact" />} />
        <Route path="/help" element={<PublicInfoPage page="help" />} />
        <Route path="/privacy" element={<PublicInfoPage page="privacy" />} />
        <Route path="/terms" element={<PublicInfoPage page="terms" />} />
        <Route path="/login" element={<YouthLogin />} />
        <Route path="/register" element={<YouthRegister />} />
        <Route path="/org/login" element={<OrgLogin />} />
        <Route path="/org/register" element={<OrgRegister />} />
        <Route path="/org/reinstate" element={<OrgReinstate />} />
        <Route path="/forgot-password" element={<PasswordRecovery accountType="youth" loginPath="/login" />} />
        <Route path="/org/forgot-password" element={<PasswordRecovery accountType="organisation" loginPath="/org/login" />} />

        {/* Shared profiles */}
        <Route path="/profiles/youth/:id" element={<AuthRoute><PublicYouthProfile /></AuthRoute>} />
        <Route path="/profiles/organisation/:id" element={<AuthRoute><PublicOrganisationProfile /></AuthRoute>} />

        {/* Youth */}
        <Route path="/home" element={<YouthRoute><YouthHome /></YouthRoute>} />
        <Route path="/courses" element={<YouthRoute><YouthCourses /></YouthRoute>} />
        <Route path="/my-courses" element={<YouthRoute><MyCourses /></YouthRoute>} />
        <Route path="/courses/:courseId/classroom" element={<YouthRoute><CourseClassroom /></YouthRoute>} />
        <Route path="/learning/attendance" element={<YouthRoute><LearnerAttendance /></YouthRoute>} />
        <Route path="/learning/assessments" element={<YouthRoute><LearnerAssessments /></YouthRoute>} />
        <Route path="/learning/certificates" element={<YouthRoute><LearnerCertificates /></YouthRoute>} />
        <Route path="/learning/progress" element={<YouthRoute><LearnerProgress /></YouthRoute>} />
        <Route path="/learning/schedule" element={<YouthRoute><LearnerSchedule /></YouthRoute>} />
        <Route path="/group-chats" element={<YouthRoute><GroupChats /></YouthRoute>} />
        <Route path="/courses/:id" element={<YouthRoute><CourseDetail /></YouthRoute>} />
        <Route path="/applications" element={<YouthRoute><YouthApplications /></YouthRoute>} />
        <Route path="/courses/:id/discussion" element={<YouthRoute><CourseDiscussion /></YouthRoute>} />
        <Route path="/group-chats/:id" element={<YouthRoute><CourseDiscussion /></YouthRoute>} />
        <Route path="/calls/:id" element={<AuthRoute><CourseCall /></AuthRoute>} />
        <Route path="/notifications" element={<YouthRoute><YouthNotifications /></YouthRoute>} />
        <Route path="/profile" element={<YouthRoute><YouthProfile /></YouthRoute>} />
        <Route path="/youth/profile" element={<YouthRoute><YouthProfile /></YouthRoute>} />
        <Route path="/settings" element={<YouthRoute><YouthSettings /></YouthRoute>} />
        <Route path="/youth/settings" element={<YouthRoute><YouthSettings /></YouthRoute>} />
        <Route path="/account" element={<YouthRoute><YouthAccount /></YouthRoute>} />
        <Route path="/youth/account" element={<YouthRoute><YouthAccount /></YouthRoute>} />
        <Route path="/quick-access" element={<YouthRoute><YouthQuickAccess /></YouthRoute>} />
        <Route path="/youth/quick-access" element={<YouthRoute><YouthQuickAccess /></YouthRoute>} />
        <Route path="/preferences" element={<YouthRoute><Preferences /></YouthRoute>} />
        <Route path="/youth/preferences" element={<YouthRoute><Preferences /></YouthRoute>} />

        {/* Organisation */}
        <Route path="/org/dashboard" element={<OrgRoute><OrgDashboard /></OrgRoute>} />
        <Route path="/org/analytics" element={<OrgRoute><CourseAnalytics /></OrgRoute>} />
        <Route path="/org/courses" element={<OrgRoute><OrgCourses /></OrgRoute>} />
        <Route path="/org/courses/new" element={<OrgRoute><OrgCourseForm /></OrgRoute>} />
        <Route path="/org/courses/:id/preview" element={<OrgRoute><OrgCourseDetail preview /></OrgRoute>} />
        <Route path="/org/courses/:id" element={<OrgRoute><OrgCourseDetail /></OrgRoute>} />
        <Route path="/org/courses/:id/edit" element={<OrgRoute><OrgCourseForm /></OrgRoute>} />
        <Route path="/org/group-chats" element={<OrgRoute><OrgGroupChats /></OrgRoute>} />
        <Route path="/org/group-chats/:id" element={<OrgRoute><OrgGroupChats /></OrgRoute>} />
        <Route path="/org/applications" element={<OrgRoute><OrgApplications /></OrgRoute>} />
        <Route path="/org/profile" element={<OrgRoute><OrgProfile /></OrgRoute>} />
        <Route path="/org/settings" element={<OrgRoute><OrgSettings /></OrgRoute>} />
        <Route path="/org/learners" element={<OrgRoute><Learners /></OrgRoute>} />
        <Route path="/org/team" element={<OrgRoute><Team /></OrgRoute>} />
        <Route path="/org/certificates" element={<OrgRoute><Certificates /></OrgRoute>} />
        <Route path="/org/certificates/designer" element={<OrgRoute><CertificateDesigner /></OrgRoute>} />
        <Route path="/org/certificates/designer/:id" element={<OrgRoute><CertificateDesigner /></OrgRoute>} />
        <Route path="/org/attendance" element={<OrgRoute><InstructorClasses /></OrgRoute>} />
        <Route path="/org/help" element={<Navigate to="/help" replace />} />
        <Route path="/instructor/dashboard" element={<InstructorRoute><InstructorDashboard /></InstructorRoute>} />
        <Route path="/instructor/classes" element={<InstructorRoute><InstructorClasses /></InstructorRoute>} />
        <Route path="/instructor/assessments" element={<InstructorRoute><InstructorAssessments /></InstructorRoute>} />

        {/* Admin */}
        <Route path="/admin/dashboard" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
        <Route path="/admin/organisations" element={<AdminRoute><AdminOrganisations /></AdminRoute>} />
        <Route path="/admin/courses" element={<AdminRoute><AdminCourses /></AdminRoute>} />
        <Route path="/admin/courses/:id" element={<AdminRoute><AdminCourseDetail /></AdminRoute>} />
        <Route path="/admin/users" element={<AdminRoute><AdminUsers /></AdminRoute>} />
        <Route path="/admin/notifications" element={<AdminRoute><AdminNotifications /></AdminRoute>} />
        <Route path="/admin/updates" element={<AdminRoute><AdminUpdates /></AdminRoute>} />
        <Route path="/admin/settings" element={<AdminRoute><AdminSettings /></AdminRoute>} />
        <Route path="/admin/analytics" element={<AdminRoute><PlannedFeature title="Platform Analytics" description="Detailed platform activity and trends" backendStatus="Partial APIs available" availableData="User activity and moderation analytics are available on the Dashboard." /></AdminRoute>} />
        <Route path="/admin/verification" element={<AdminRoute><Navigate to="/admin/organisations" replace /></AdminRoute>} />
        <Route path="/admin/applications" element={<AdminRoute><PlannedFeature title="Applications and Enrolments" description="Platform-wide application oversight" backendStatus="No dedicated admin directory" availableData="Application counts and course applicants are available on Courses." /></AdminRoute>} />
        <Route path="/admin/learning" element={<AdminRoute><PlannedFeature title="Learning Activity" description="Participation and learning progress overview" backendStatus="No dedicated endpoint" availableData="Login and application activity is available on the Dashboard." /></AdminRoute>} />
        <Route path="/admin/attendance" element={<AdminRoute><PlannedFeature title="Attendance" description="Physical and hybrid learning attendance" backendStatus="Planned" availableData="No backend attendance records are currently exposed." /></AdminRoute>} />
        <Route path="/admin/certificates" element={<AdminRoute><PlannedFeature title="Certificates" description="Certificate issuance and verification oversight" backendStatus="Planned" availableData="No certificate records or issuing endpoints are currently exposed." /></AdminRoute>} />
        <Route path="/admin/reports" element={<AdminRoute><PlannedFeature title="Reports and Moderation" description="Moderation queue and review activity" backendStatus="Partial APIs available" availableData="Organisation moderation metrics are available on the Dashboard." /></AdminRoute>} />
        <Route path="/admin/activity" element={<AdminRoute><PlannedFeature title="Audit Activity" description="Administrative action history" backendStatus="No audit log endpoint" availableData="Recent organisation approval and suspension activity is shown on the Dashboard." /></AdminRoute>} />
        <Route path="/org/notifications" element={<OrgRoute><OrgNotifications /></OrgRoute>} />

        {/* Organisation impact */}
        <Route path="/org/impact" element={<OrgRoute><Impact /></OrgRoute>} />
        <Route path="/org/courses/:id/outcomes" element={<OrgRoute><CourseOutcomes /></OrgRoute>} />

        {/* Youth outcome form */}
        <Route path="/outcomes" element={<YouthRoute><OutcomeForm /></YouthRoute>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
    </>
  );
}

export default App;