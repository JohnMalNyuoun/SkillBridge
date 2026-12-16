import api from './api';

export const getPublicCourses = async (params, config = {}) => {
  const response = await api.get('/public/courses', { ...config, params });
  return response.data;
};

export const getPublicCourse = async (id, config = {}) => {
  const response = await api.get(`/public/courses/${id}`, config);
  return response.data;
};

export const getAllCourses = async (params, config = {}) => {
  const response = await api.get('/youth/courses', { ...config, params });
  return response.data;
};

export const getCourse = async (id, config = {}) => {
  const response = await api.get(`/youth/courses/${id}`, config);
  return response.data;
};

export const getCourseClassroom = async (courseId, config = {}) => {
  const response = await api.get(`/youth/courses/${courseId}/classroom`, config);
  return response.data;
};

export const completeCourseLesson = async (courseId, lessonId) => {
  const response = await api.put(`/youth/courses/${courseId}/progress/lessons/${lessonId}`);
  return response.data;
};

export const saveCurrentCourseLesson = async (courseId, lessonId) => {
  const response = await api.put(
    `/youth/courses/${courseId}/progress/current-lesson/${lessonId}`
  );
  return response.data;
};

export const getCourseMediaDownload = async (courseId, assetKey, audience = 'youth') => {
  const prefix = audience === 'organisation' ? '/org' : '/youth';
  const response = await api.get(`${prefix}/courses/${courseId}/media/download`, {
    params: { assetKey }
  });
  return response.data;
};

export const uploadCourseMedia = async (courseId, file) => {
  const prepared = await api.post(`/org/courses/${courseId}/media/uploads`, {
    fileName: file.name,
    mimeType: file.type,
    sizeBytes: file.size
  });
  const upload = prepared.data?.data;
  if (!upload?.url || !upload?.key || !upload?.fields) {
    throw new Error('The API did not return valid course media upload details.');
  }
  const formData = new FormData();
  Object.entries(upload?.fields || {}).forEach(([key, value]) => formData.append(key, value));
  formData.append('file', file);

  const uploadResponse = await fetch(upload.url, { method: 'POST', body: formData });
  if (!uploadResponse.ok) {
    throw new Error(`The media file could not be uploaded to storage (HTTP ${uploadResponse.status}).`);
  }

  const completed = await api.post(`/org/courses/${courseId}/media/complete`, {
    key: upload.key,
    fileName: upload.fileName,
    mimeType: upload.mimeType,
    sizeBytes: upload.sizeBytes
  });
  return completed.data?.data;
};

export const deleteCourseMedia = async (courseId, assetKey) => {
  const response = await api.delete(`/org/courses/${courseId}/media`, {
    data: { assetKey }
  });
  return response.data;
};

export const submitCourseAssessment = async (courseId, lessonId, blockId, answers, extra = {}) => {
  const response = await api.post(
    `/youth/courses/${courseId}/assessments/${lessonId}/${blockId}/submissions`,
    { answers, ...extra }
  );
  return response.data;
};

export const getLearnerGradebook = async () => {
  const response = await api.get('/youth/courses/gradebook');
  return response.data;
};

export const getAssessmentSubmissions = async (courseId) => {
  const response = await api.get(`/org/courses/${courseId}/assessments/submissions`);
  return response.data;
};

export const gradeAssessmentSubmission = async (courseId, submissionId, data) => {
  const response = await api.patch(
    `/org/courses/${courseId}/assessments/submissions/${submissionId}/grade`,
    data
  );
  return response.data;
};

export const recordPhysicalAssessment = async (courseId, lessonId, blockId, youthId, data) => {
  const response = await api.post(
    `/org/courses/${courseId}/assessments/${lessonId}/${blockId}/learners/${youthId}/physical-result`,
    data
  );
  return response.data;
};

export const getLearnerCourseSessions = async (courseId, config = {}) => {
  const response = await api.get(`/youth/courses/${courseId}/sessions`, config);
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

export const getOrgCourses = async (config = {}) => {
  const response = await api.get('/org/courses', config);
  return response.data;
};

export const getOrgDiscoverCourses = async (config = {}) => {
  const response = await api.get('/org/courses/discover', config);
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

export const moveCurriculumItem = async (courseId, itemId, sectionId, order) => {
  const response = await api.patch(
    `/org/courses/${courseId}/curriculum/items/${itemId}/move`,
    { sectionId, order }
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

export const archiveCourse = async (id) => {
  const response = await api.put(`/org/courses/${id}/archive`);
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