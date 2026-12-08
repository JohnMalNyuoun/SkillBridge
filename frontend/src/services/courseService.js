import api from './api';

export const getAllCourses = async (params) => {
  const response = await api.get('/youth/courses', { params });
  return response.data;
};

export const getCourse = async (id) => {
  const response = await api.get(`/youth/courses/${id}`);
  return response.data;
};

export const getCourseClassroom = async (courseId) => {
  const response = await api.get(`/youth/courses/${courseId}/classroom`);
  return response.data;
};

export const completeCourseLesson = async (courseId, lessonId) => {
  const response = await api.put(`/youth/courses/${courseId}/progress/lessons/${lessonId}`);
  return response.data;
};

export const getLearnerCourseSessions = async (courseId) => {
  const response = await api.get(`/youth/courses/${courseId}/sessions`);
  return response.data;
};

export const checkInCourseSession = async (courseId, sessionId, code) => {
  const response = await api.post(`/youth/courses/${courseId}/sessions/${sessionId}/check-in`, { code });
  return response.data;
};

export const getCourseEngagement = async (id) => {
  const response = await api.get(`/youth/courses/${id}/engagement`);
  return response.data;
};

export const toggleCourseReaction = async (id) => {
  const response = await api.put(`/youth/courses/${id}/reaction`);
  return response.data;
};

export const addCourseComment = async (id, text) => {
  const response = await api.post(`/youth/courses/${id}/comments`, { text });
  return response.data;
};

export const getOrgCourses = async () => {
  const response = await api.get('/org/courses');
  return response.data;
};

export const getOrgDiscoverCourses = async () => {
  const response = await api.get('/org/courses/discover');
  return response.data;
};

export const getOrgCourse = async (id) => {
  const response = await api.get(`/org/courses/${id}`);
  return response.data;
};

export const getCourseCurriculum = async (courseId) => {
  const response = await api.get(`/org/courses/${courseId}/curriculum`);
  return response.data;
};

export const createCurriculumSection = async (courseId, data) => {
  const response = await api.post(`/org/courses/${courseId}/curriculum/sections`, data);
  return response.data;
};

export const updateCurriculumSection = async (courseId, sectionId, data) => {
  const response = await api.patch(
    `/org/courses/${courseId}/curriculum/sections/${sectionId}`,
    data
  );
  return response.data;
};

export const deleteCurriculumSection = async (courseId, sectionId) => {
  const response = await api.delete(
    `/org/courses/${courseId}/curriculum/sections/${sectionId}`
  );
  return response.data;
};

export const reorderCurriculumSections = async (courseId, sectionIds) => {
  const response = await api.patch(
    `/org/courses/${courseId}/curriculum/sections/order`,
    { sectionIds }
  );
  return response.data;
};

export const createCurriculumLesson = async (courseId, sectionId, data) => {
  const response = await api.post(
    `/org/courses/${courseId}/curriculum/sections/${sectionId}/lessons`,
    data
  );
  return response.data;
};

export const updateCurriculumLesson = async (courseId, sectionId, lessonId, data) => {
  const response = await api.patch(
    `/org/courses/${courseId}/curriculum/sections/${sectionId}/lessons/${lessonId}`,
    data
  );
  return response.data;
};

export const deleteCurriculumLesson = async (courseId, sectionId, lessonId) => {
  const response = await api.delete(
    `/org/courses/${courseId}/curriculum/sections/${sectionId}/lessons/${lessonId}`
  );
  return response.data;
};

export const reorderCurriculumLessons = async (courseId, sectionId, lessonIds) => {
  const response = await api.patch(
    `/org/courses/${courseId}/curriculum/sections/${sectionId}/lessons/order`,
    { lessonIds }
  );
  return response.data;
};

export const createCourse = async (data) => {
  const response = await api.post('/org/courses', data);
  return response.data;
};

export const updateCourse = async (id, data) => {
  const response = await api.put(`/org/courses/${id}`, data);
  return response.data;
};

export const publishCourse = async (id) => {
  const response = await api.put(`/org/courses/${id}/publish`);
  return response.data;
};

export const getCoursePublicationReadiness = async (id) => {
  const response = await api.get(`/org/courses/${id}/publication-readiness`);
  return response.data;
};

export const closeCourse = async (id) => {
  const response = await api.put(`/org/courses/${id}/close`);
  return response.data;
};

export const deleteCourse = async (id) => {
  const response = await api.delete(`/org/courses/${id}`);
  return response.data;
};

export const getCourseGroupChat = async (courseId) => {
  const response = await api.get(`/org/courses/${courseId}/group-chat`);
  return response.data;
};

export const createCourseGroupChat = async (courseId) => {
  const response = await api.post(`/org/courses/${courseId}/group-chat`);
  return response.data;
};

export const updateGroupChatModerators = async (courseId, data) => {
  const response = await api.patch(`/org/courses/${courseId}/group-chat/moderators`, data);
  return response.data;
};

export const updateGroupChatMembers = async (courseId, data) => {
  const response = await api.patch(`/org/courses/${courseId}/group-chat/members`, data);
  return response.data;
};

export const searchGroupChatMembers = async (courseId, query) => {
  const response = await api.get(`/org/courses/${courseId}/group-chat/members/search`, {
    params: { q: query }
  });
  return response.data;
};

export const uploadGroupChatAttachment = async (courseId, file) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await api.post(
    `/org/courses/${courseId}/group-chat/attachments`,
    formData
  );
  return response.data;
};

export const downloadGroupChatAttachment = async (courseId, attachmentId) => {
  const response = await api.get(
    `/org/courses/${courseId}/group-chat/attachments/${attachmentId}`,
    { responseType: 'blob' }
  );
  return response.data;
};

export const getChatMemberProfile = async (userId) => {
  const response = await api.get(`/profiles/member/${userId}`);
  return response.data;
};