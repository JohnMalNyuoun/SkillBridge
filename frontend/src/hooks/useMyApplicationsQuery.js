import { useQuery } from '@tanstack/react-query';
import { getMyApplications } from '../services/applicationService';
import { getUserCacheKey, queryKeys } from '../lib/queryClient';
import useAuth from './useAuth';

const useMyApplicationsQuery = (enabled = true) => {
  const { user } = useAuth();
  const userId = getUserCacheKey(user);

  return useQuery({
    queryKey: queryKeys.private.applications(userId),
    queryFn: ({ signal }) => getMyApplications({ signal }),
    enabled: Boolean(userId) && enabled,
    staleTime: 60 * 1000
  });
};

export default useMyApplicationsQuery;
