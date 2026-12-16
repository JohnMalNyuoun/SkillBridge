import api from './api';

export const getOrgDashboard = async (params, config = {}) => {
  const response = await api.get('/org/dashboard', { ...config, params });
  return response.data;
};

export const getOrgDashboardOverview = async (params, config = {}) => {
  const response = await api.get('/org/dashboard/overview', { ...config, params });
  return response.data;
};

export const downloadOrgDashboardReport = async (params) => {
  const response = await api.get('/org/dashboard/report', {
    params,
    responseType: 'blob'
  });
  return response.data;
};

export const createOrgMember = async (data) => {
  const response = await api.post('/org/create-member', data);
  return response.data;
};

export const updateOrgMember = async (id, data) => {
  const response = await api.patch(`/org/member/${id}`, data);
  return response.data;
};
