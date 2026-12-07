const demoCompletions = new Map();
const demoSessions = new Map();
let nextSessionId = 1;

const clone = (value) => JSON.parse(JSON.stringify(value));
const learnerCourseKey = (learnerId, courseId) => `${learnerId}:${courseId}`;
const sessionsFor = (instructorId) => demoSessions.get(String(instructorId)) || [];

export const isLearningDemoMode = () => import.meta.env.DEV;

export const getDemoCompletedLessonIds = (learnerId, courseId) => (
  [...(demoCompletions.get(learnerCourseKey(learnerId, courseId)) || [])]
);

export const toggleDemoLessonCompletion = (learnerId, courseId, lessonId) => {
  if (!isLearningDemoMode()) {
    return {
      completedLessonIds: getDemoCompletedLessonIds(learnerId, courseId),
      message: 'Lesson completion is unavailable until a backend write endpoint is provided.'
    };
  }

  const key = learnerCourseKey(learnerId, courseId);
  const completed = new Set(demoCompletions.get(key) || []);
  if (completed.has(lessonId)) completed.delete(lessonId);
  else completed.add(lessonId);
  demoCompletions.set(key, completed);
  return {
    completedLessonIds: [...completed],
    message: 'Demo state only — this change was not saved to SkillBridge.'
  };
};

export const getDemoSessions = async (instructorId) => clone(sessionsFor(instructorId));

export const createDemoSession = async (instructorId, session) => {
  if (!isLearningDemoMode()) {
    throw new Error('Class scheduling is unavailable until a backend endpoint is provided.');
  }
  const created = { ...session, id: `preview-session-${nextSessionId++}` };
  const sessions = sessionsFor(instructorId);
  sessions.unshift(created);
  demoSessions.set(String(instructorId), sessions);
  return { ...created };
};

export const updateDemoSession = async (instructorId, sessionId, updates) => {
  if (!isLearningDemoMode()) {
    throw new Error('Class scheduling is unavailable until a backend endpoint is provided.');
  }
  const sessions = sessionsFor(instructorId);
  const index = sessions.findIndex((session) => session.id === sessionId);
  if (index < 0) throw new Error('Preview session not found.');
  sessions[index] = { ...sessions[index], ...updates };
  return { ...sessions[index] };
};

export const deleteDemoSession = async (instructorId, sessionId) => {
  if (!isLearningDemoMode()) {
    throw new Error('Class scheduling is unavailable until a backend endpoint is provided.');
  }
  const sessions = sessionsFor(instructorId);
  const index = sessions.findIndex((session) => session.id === sessionId);
  if (index < 0) throw new Error('Preview session not found.');
  sessions.splice(index, 1);
};

export const submitDemoAttendanceCode = async () => ({
  recorded: false,
  message: 'Attendance is not connected. No check-in was recorded.'
});
