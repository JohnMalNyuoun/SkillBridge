import { useQuery } from '@tanstack/react-query';
import { getOrgCourses } from '../services/courseService';
import { getUserCacheKey, queryKeys } from '../lib/queryClient';
import useAuth from './useAuth';

const useOrgCoursesQuery = () => {
  const { user } = useAuth();
  const userId = getUserCacheKey(user);

  return useQuery({
    queryKey: queryKeys.private.organisationCourses(userId),
    queryFn: ({ signal }) => getOrgCourses({ signal }),
    enabled: Boolean(userId),
    staleTime: 60 * 1000
  });
};

export default useOrgCoursesQuery;
