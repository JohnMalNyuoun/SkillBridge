import { useQuery } from '@tanstack/react-query';
import { getOrgApplications } from '../services/applicationService';
import { getUserCacheKey, queryKeys } from '../lib/queryClient';
import useAuth from './useAuth';

const useOrgApplicationsQuery = (params = {}) => {
  const { user } = useAuth();
  const userId = getUserCacheKey(user);

  return useQuery({
    queryKey: queryKeys.private.organisationApplications(userId, params),
    queryFn: ({ signal }) => getOrgApplications(params, { signal }),
    enabled: Boolean(userId),
    staleTime: 60 * 1000
  });
};

export default useOrgApplicationsQuery;
