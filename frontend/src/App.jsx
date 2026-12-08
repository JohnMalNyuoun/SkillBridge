import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import useAuth from './hooks/useAuth';

// Auth pages
import YouthLogin from './pages/auth/YouthLogin';
import YouthRegister from './pages/auth/YouthRegister';
import OrgLogin from './pages/auth/OrgLogin';
import OrgRegister from './pages/auth/OrgRegister';
import OrgReinstate from './pages/auth/OrgReinstate';
import PasswordRecovery from './pages/auth/PasswordRecovery';

// Youth pages
import YouthHome from './pages/youth/Home';
import YouthCourses from './pages/youth/Courses';
import MyCourses from './pages/youth/MyCourses';
import GroupChats from './pages/youth/GroupChats';
import CourseDetail from './pages/youth/CourseDetail';
import YouthApplications from './pages/youth/Applications';
import CourseCall from './pages/youth/CourseCall';
import CourseDiscussion from './pages/youth/CourseDiscussion';
import YouthNotifications from './pages/youth/Notifications';
import YouthProfile from './pages/youth/Profile';
import YouthSettings from './pages/youth/Settings';
import YouthAccount from './pages/youth/Account';
import YouthQuickAccess from './pages/youth/QuickAccess';
import Preferences from './pages/youth/Preferences';
import CourseClassroom from './pages/youth/CourseClassroom';
import LearnerAttendance from './pages/learning/LearnerAttendance';
import LearnerAssessments from './pages/learning/LearnerAssessments';
import LearnerCertificates from './pages/learning/LearnerCertificates';

// Organisation pages
import OrgDashboard from './pages/organisation/Dashboard';
import CourseAnalytics from './pages/organisation/CourseAnalytics';
import OrgCourses from './pages/organisation/Courses';
import OrgCourseForm from './pages/organisation/CourseForm';
import OrgCourseDetail from './pages/organisation/CourseDetail';
import OrgGroupChats from './pages/organisation/GroupChats';
import OrgApplications from './pages/organisation/Applications';
import OrgProfile from './pages/organisation/Profile';
import OrgSettings from './pages/organisation/Settings';
import InstructorDashboard from './pages/instructor/Dashboard';
import InstructorClasses from './pages/instructor/Classes';
import InstructorAssessments from './pages/instructor/Assessments';

// Admin pages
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
import OrgNotifications from './pages/organisation/Notifications';
import Landing from './pages/Landing';
import Updates from './pages/Updates';
import PublicCourseCatalogue from './pages/PublicCourseCatalogue';
import PublicCourseDetail from './pages/PublicCourseDetail';
import PublicInfoPage from './pages/PublicInfoPage';
import Impact from './pages/organisation/Impact';
import CourseOutcomes from './pages/organisation/CourseOutcomes';
import OutcomeForm from './pages/youth/OutcomeForm';
import Loader from './components/common/Loader';
import PublicYouthProfile from './pages/common/PublicYouthProfile';
import PublicOrganisationProfile from './pages/common/PublicOrganisationProfile';
import Seo from './components/common/Seo';
import CourseCallInvitationToast from './components/common/CourseCallInvitationToast';
import GroupChatMessageToast from './components/common/GroupChatMessageToast';
import PwaServiceWorkerRegistration from './components/common/PwaServiceWorkerRegistration';
import AndroidUpdateNotice from './components/common/AndroidUpdateNotice';
import Learners from './pages/organisation/Learners';
import Team from './pages/organisation/Team';
import OrgPlannedFeature from './pages/organisation/OrgPlannedFeature';
import Certificates from './pages/organisation/Certificates';
import CertificateDesigner from './pages/organisation/CertificateDesigner';
import PublicCertificateVerification from './pages/PublicCertificateVerification';
import './components/admin/adminWorkspace.css';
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
  if (loading) return <Loader />;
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
  const routeRefreshKey = `${location.pathname}:${location.state?.__refreshNonce || 0}`;

  return (
    <>
      <Seo />
      <CourseCallInvitationToast />
      <GroupChatMessageToast />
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
        <Route path="/org/attendance" element={<OrgRoute><OrgPlannedFeature title="Attendance" description="Physical and hybrid learning attendance" backendStatus="Planned" availableData="Course start and end dates are available on course pages." /></OrgRoute>} />
        <Route path="/org/certificates" element={<OrgRoute><OrgPlannedFeature title="Certificates" description="Certificate issuance and verification oversight" backendStatus="Planned" availableData="Completion statuses are available on the Impact dashboard." /></OrgRoute>} />
        <Route path="/org/help" element={<OrgRoute><OrgPlannedFeature title="Help and Support" description="Organisation workspace support" backendStatus="Existing public help page" availableData="Open the public Help page for platform guidance." /></OrgRoute>} />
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
      </Routes>
      </Suspense>
    </>
  );
}

export default App;