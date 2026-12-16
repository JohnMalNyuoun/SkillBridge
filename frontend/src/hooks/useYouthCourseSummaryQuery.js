import { useQuery } from '@tanstack/react-query';
import { getYouthDashboardSummary } from '../services/dashboardService';
import { getUserCacheKey, queryKeys } from '../lib/queryClient';
import useAuth from './useAuth';

const useYouthCourseSummaryQuery = () => {
  const { user } = useAuth();
  const userId = getUserCacheKey(user);

  return useQuery({
    queryKey: queryKeys.private.youthDashboard(userId, 'courses'),
    queryFn: async ({ signal }) => {
      const response = await getYouthDashboardSummary(
        { sections: 'courses' },
        { signal }
      );
      if (!Array.isArray(response?.data?.courses)) {
        throw new Error('The course summary response is invalid.');
      }
      return response.data;
    },
    enabled: Boolean(userId),
    staleTime: 60 * 1000
  });
};

export default useYouthCourseSummaryQuery;
