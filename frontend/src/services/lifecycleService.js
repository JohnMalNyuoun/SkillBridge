import api from './api';

export const getCourseSessions = async (courseId) => {
  const response = await api.get(`/org/courses/${courseId}/sessions`);
  return response.data;
};

export const createCourseSession = async (courseId, data) => {
  const response = await api.post(`/org/courses/${courseId}/sessions`, data);
  return response.data;
};

export const updateCourseSession = async (courseId, sessionId, data) => {
  const response = await api.patch(`/org/courses/${courseId}/sessions/${sessionId}`, data);
  return response.data;
};

export const generateSessionAttendanceCode = async (courseId, sessionId) => {
  const response = await api.post(`/org/courses/${courseId}/sessions/${sessionId}/attendance-code`);
  return response.data;
};

export const getSessionAttendance = async (courseId, sessionId) => {
  const response = await api.get(`/org/courses/${courseId}/sessions/${sessionId}/attendance`);
  return response.data;
};

export const recordSessionAttendance = async (courseId, sessionId, youthId, data) => {
  const response = await api.put(
    `/org/courses/${courseId}/sessions/${sessionId}/attendance/${youthId}`,
    data
  );
  return response.data;
};

export const getCourseLearnerProgress = async (courseId) => {
  const response = await api.get(`/org/courses/${courseId}/progress`);
  return response.data;
};
