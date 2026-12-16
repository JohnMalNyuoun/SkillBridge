import api from './api';

export const getYouthDashboardSummary = async (params, config = {}) => {
  const response = await api.get('/youth/dashboard/summary', { ...config, params });
  return response.data;
};
