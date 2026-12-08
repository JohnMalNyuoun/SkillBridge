import api from './api';

export const getCertificateTemplates = async () => {
  const response = await api.get('/org/certificates/templates');
  return response.data;
};

export const createCertificateTemplate = async (data) => {
  const response = await api.post('/org/certificates/templates', data);
  return response.data;
};

export const updateCertificateTemplate = async (id, data) => {
  const response = await api.put(`/org/certificates/templates/${id}`, data);
  return response.data;
};

export const duplicateCertificateTemplate = async (id) => {
  const response = await api.post(`/org/certificates/templates/${id}/duplicate`);
  return response.data;
};

export const archiveCertificateTemplate = async (id) => {
  const response = await api.put(`/org/certificates/templates/${id}/archive`);
  return response.data;
};

export const uploadCertificateTemplateImage = async (id, kind, file) => {
  const formData = new FormData();
  formData.append('image', file);
  const response = await api.post(`/org/certificates/templates/${id}/image/${kind}`, formData);
  return response.data;
};

export const getCertificateEligibility = async (courseId) => {
  const response = await api.get(`/org/certificates/courses/${courseId}/eligibility`);
  return response.data;
};

export const issueCertificate = async (data) => {
  const response = await api.post('/org/certificates/issue', data);
  return response.data;
};

export const batchIssueCertificates = async (data) => {
  const response = await api.post('/org/certificates/batch-issue', data);
  return response.data;
};

export const getOrganisationCertificates = async (params) => {
  const response = await api.get('/org/certificates', { params });
  return response.data;
};

export const revokeCertificate = async (id, reason) => {
  const response = await api.put(`/org/certificates/${id}/revoke`, { reason });
  return response.data;
};

export const getYouthCertificates = async () => {
  const response = await api.get('/youth/certificates');
  return response.data;
};

export const verifyCertificate = async (code) => {
  const response = await api.get(`/certificates/verify/${encodeURIComponent(code)}`);
  return response.data;
};

export const downloadYouthCertificate = async (id) => {
  const response = await api.get(`/youth/certificates/${id}/download`, { responseType: 'blob' });
  return response.data;
};

export const downloadOrganisationCertificate = async (id) => {
  const response = await api.get(`/org/certificates/${id}/download`, { responseType: 'blob' });
  return response.data;
};
