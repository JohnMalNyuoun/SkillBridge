import { QueryClient } from '@tanstack/react-query';

export const getUserCacheKey = (user) => {
  const id = user?._id || user?.id;
  return id ? `${user.role || 'account'}:${id}` : null;
};

export const queryKeys = {
  public: {
    root: ['public'],
    courseCatalogue: (params) => ['public', 'course-catalogue', params],
    course: (id) => ['public', 'course', id]
  },
  private: {
    root: ['private'],
    applications: (userId) => ['private', userId, 'applications'],
    courseCatalogue: (userId, params) => ['private', userId, 'course-catalogue', params],
    courseCatalogueRoot: (userId) => ['private', userId, 'course-catalogue'],
    course: (userId, id) => ['private', userId, 'course', id],
    classroom: (userId, courseId) => ['private', userId, 'classroom', courseId],
    courseSessions: (userId, courseId) => ['private', userId, 'course-sessions', courseId],
    youthDashboardRoot: (userId) => ['private', userId, 'youth-dashboard'],
    youthDashboard: (userId, sections = 'all') => ['private', userId, 'youth-dashboard', sections],
    instructorCourses: (userId) => ['private', userId, 'instructor-dashboard', 'courses'],
    organisationDashboard: (userId) => ['private', userId, 'organisation-dashboard'],
    organisationWorkspace: (userId) => ['private', userId, 'organisation-workspace'],
    organisationCourses: (userId) => ['private', userId, 'organisation-courses'],
    organisationDiscoverCourses: (userId) => ['private', userId, 'organisation-discover-courses'],
    organisationApplicationsRoot: (userId) => ['private', userId, 'organisation-applications'],
    organisationApplications: (userId, params = {}) => ['private', userId, 'organisation-applications', params],
    organisationOverviewRoot: (userId) => ['private', userId, 'organisation-overview'],
    instructorCoursesRoot: (userId) => ['private', userId, 'instructor-dashboard'],
    organisationOverview: (userId, params) => ['private', userId, 'organisation-overview', params]
  }
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      gcTime: 10 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false
    }
  }
});

export const clearPrivateQueryCache = async () => {
  await queryClient.cancelQueries({ queryKey: queryKeys.private.root });
  queryClient.removeQueries({ queryKey: queryKeys.private.root });
};
