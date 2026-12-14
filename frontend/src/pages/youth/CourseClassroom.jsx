import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import {
  getCourseClassroom,
  completeCourseLesson,
  saveCurrentCourseLesson
} from '../../services/courseService';
import { resolveImageUrl } from '../../utils/imageUrl';
import LearningContentBlock from '../../components/LearningContentBlock';
import '../learning/learningWorkspace.css';

const ordered = (items) => [...(Array.isArray(items) ? items : [])]
  .sort((left, right) => (left.order ?? 0) - (right.order ?? 0));
const curriculumItemType = (item) => ({
  assignment: '📝 Assignment',
  quiz: '❓ Quiz',
  reading: '📚 Reading',
  video: '▶ Video',
  resource: '📄 Resource'
}[item?.itemType] || '📖 Lesson');

const CourseClassroom = () => {
  const { courseId } = useParams();
  const [classroom, setClassroom] = useState(null);
  const [activeLessonId, setActiveLessonId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [completionBusy, setCompletionBusy] = useState(false);
  const [completionNotice, setCompletionNotice] = useState('');
  const [positionNotice, setPositionNotice] = useState('');
  const progressQueue = useRef(Promise.resolve());

  const saveCurrentLesson = useCallback((lessonId) => {
    if (!lessonId) return;
    progressQueue.current = progressQueue.current
      .catch(() => undefined)
      .then(() => saveCurrentCourseLesson(courseId, lessonId))
      .then(() => setPositionNotice(''))
      .catch((err) => {
        setPositionNotice(err?.response?.data?.message || 'Current lesson position could not be saved.');
      });
  }, [courseId]);

  useEffect(() => {
    let active = true;
    getCourseClassroom(courseId)
      .then((response) => {
        if (!active) return;
        const data = response?.data;
        setClassroom(data || null);
        const allLessons = ordered(data?.course?.curriculum)
          .flatMap((section) => ordered(section.lessons));
        const savedLesson = allLessons.find(
          (lesson) => lesson.id === data?.learningProgress?.currentLessonId
        );
        const selectedLesson = savedLesson || allLessons[0];
        setActiveLessonId(selectedLesson?.id || '');
        if (!savedLesson && selectedLesson) saveCurrentLesson(selectedLesson.id);
      })
      .catch((err) => {
        if (active) {
          setError(err?.response?.data?.message || 'Unable to load this classroom.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [courseId, saveCurrentLesson]);

  const sections = useMemo(
    () => ordered(classroom?.course?.curriculum),
    [classroom]
  );
  const lessons = useMemo(
    () => sections.flatMap((section) => ordered(section.lessons)
      .map((lesson) => ({ ...lesson, sectionId: section.id, sectionTitle: section.title }))),
    [sections]
  );
  const savedCompletedIds = useMemo(() => new Set(
    (classroom?.learningProgress?.completedLessons || []).map((item) => item.lessonId)
  ), [classroom]);
  const savedCompletedCount = lessons.filter((lesson) => savedCompletedIds.has(lesson.id)).length;
  const progressPercent = lessons.length
    ? Math.round((savedCompletedCount / lessons.length) * 100)
    : 0;
  const currentIndex = lessons.findIndex((lesson) => lesson.id === activeLessonId);
  const activeLesson = currentIndex >= 0 ? lessons[currentIndex] : null;

  const changeLesson = (lesson) => {
    setActiveLessonId(lesson.id);
    setCompletionNotice('');
    saveCurrentLesson(lesson.id);
  };

  const markLessonComplete = async () => {
    if (!activeLesson || !classroom?.course?._id) return;
    setCompletionBusy(true);
    setCompletionNotice('');
    try {
      const response = await completeCourseLesson(classroom.course._id, activeLesson.id);
      setClassroom((current) => {
        const completed = current?.learningProgress?.completedLessons || [];
        const alreadySaved = completed.some((item) => item.lessonId === activeLesson.id);
        return {
          ...current,
          learningProgress: {
            ...(current?.learningProgress || {}),
            completedLessons: alreadySaved
              ? completed
              : [...completed, { lessonId: activeLesson.id, completedAt: new Date().toISOString() }],
            currentLessonId: activeLesson.id,
            lastAccessedAt: new Date().toISOString(),
            updatedAt: response.data?.updatedAt || new Date().toISOString()
          }
        };
      });
      setCompletionNotice(response.message || 'Lesson completion saved.');
    } catch (err) {
      setCompletionNotice(err?.response?.data?.message || 'Unable to save lesson completion.');
    } finally {
      setCompletionBusy(false);
    }
  };

  const saveAssessmentSubmission = (submission) => {
    setClassroom((current) => ({
      ...current,
      learningProgress: {
        ...(current?.learningProgress || {}),
        assessmentSubmissions: [
          ...(current?.learningProgress?.assessmentSubmissions || []),
          submission
        ]
      }
    }));
  };

  if (loading) return <Loader />;

  if (error || !classroom?.course) {
    return (
      <div className="fh-page">
        <Navbar />
        <main className="learning-shell">
          <div className="learning-alert" role="alert">
            {error || 'This classroom is unavailable.'}
          </div>
          <Link className="learning-link" to="/my-courses">Return to My Courses</Link>
        </main>
      </div>
    );
  }

  const { course } = classroom;
  const courseImage = resolveImageUrl(course.coverImage);

  return (
    <div className="fh-page">
      <Navbar />
      <main className="learning-shell">
        <div className="learning-breadcrumb">
          <Link to="/my-courses">My Courses</Link>
          <span aria-hidden="true">/</span>
          <span>{course.title}</span>
        </div>
        <header className="learning-course-header">
          {courseImage && <img src={courseImage} alt="" />}
          <div>
            <p className="learning-eyebrow">Learner classroom</p>
            <h1>{course.title}</h1>
            <p>{course.description}</p>
            <div className="learning-progress-summary">
              <span>{savedCompletedCount} of {lessons.length} lessons completed</span>
              <span>{progressPercent}%</span>
            </div>
            <progress aria-label="Saved course progress" max="100" value={progressPercent} />
            <p className="learning-muted">
              Progress reflects completed lesson records returned by SkillBridge.
            </p>
          </div>
        </header>

        <div className="classroom-layout">
          <aside className="classroom-outline" aria-label="Course curriculum">
            <h2>Course curriculum</h2>
            {sections.length === 0 ? (
              <p className="learning-empty">No curriculum has been added to this course yet.</p>
            ) : sections.map((section, sectionIndex) => {
              const sectionLessons = ordered(section.lessons);
              const sectionDone = sectionLessons.filter((lesson) => savedCompletedIds.has(lesson.id)).length;
              return (
                <section className="classroom-section" key={section.id}>
                  <h3>{sectionIndex + 1}. {section.title}</h3>
                  {section.description && <p>{section.description}</p>}
                  <p className="learning-muted">
                    {sectionDone} of {sectionLessons.length} lessons complete
                  </p>
                  <ol>
                    {sectionLessons.map((lesson, lessonIndex) => (
                      <li key={lesson.id}>
                        <button
                          aria-current={lesson.id === activeLessonId ? 'true' : undefined}
                          className={lesson.id === activeLessonId ? 'classroom-lesson classroom-lesson--active' : 'classroom-lesson'}
                          onClick={() => changeLesson({
                            ...lesson,
                            sectionId: section.id,
                            sectionTitle: section.title
                          })}
                          type="button"
                        >
                          <span>{lessonIndex + 1}. {curriculumItemType(lesson)}: {lesson.title}</span>
                          {savedCompletedIds.has(lesson.id) && <span className="learning-saved-tag">Saved complete</span>}
                        </button>
                      </li>
                    ))}
                  </ol>
                </section>
              );
            })}
          </aside>

          <section className="classroom-content" aria-label="Selected lesson">
            {activeLesson ? (
              <>
                <p className="learning-eyebrow">{activeLesson.sectionTitle} · {curriculumItemType(activeLesson)}</p>
                <h2>{activeLesson.title}</h2>
                {activeLesson.description && <p>{activeLesson.description}</p>}
                {(activeLesson.videoUrl || !activeLesson.contentBlocks?.some((block) => block.type === 'video')) && (
                <div className="classroom-video">
                  {activeLesson.videoUrl && /\.(mp4|webm|ogg)(\?.*)?$/i.test(activeLesson.videoUrl) ? (
                    <video controls preload="metadata" src={activeLesson.videoUrl}>
                      Your browser does not support video playback.
                    </video>
                  ) : activeLesson.videoUrl ? (
                    <div className="classroom-video__link">
                      <p>Lesson video is hosted externally.</p>
                      <a href={activeLesson.videoUrl} rel="noreferrer" target="_blank">
                        Open lesson video
                      </a>
                    </div>
                  ) : (
                    <div className="classroom-video__empty">No video is attached to this lesson.</div>
                  )}
                </div>
                )}

                {ordered(activeLesson.contentBlocks).map((block) => (
                  <LearningContentBlock
                    block={block}
                    courseId={course._id}
                    key={block.id}
                    lessonId={activeLesson.id}
                    onSubmitted={saveAssessmentSubmission}
                    submissions={classroom.learningProgress?.assessmentSubmissions}
                  />
                ))}

                <section className="classroom-resources">
                  <h3>Learning resources</h3>
                  {(activeLesson.resources || []).length === 0 ? (
                    <p className="learning-empty">No additional resources for this lesson.</p>
                  ) : (
                    <ul>
                      {activeLesson.resources.map((resource, index) => (
                        <li key={`${resource.url}-${index}`}>
                          <a href={resource.url} rel="noreferrer" target="_blank">{resource.title}</a>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <div className="classroom-actions">
                  <button
                    className="learning-button learning-button--secondary"
                    disabled={currentIndex <= 0}
                    onClick={() => changeLesson(lessons[currentIndex - 1])}
                    type="button"
                  >
                    Previous lesson
                  </button>
                  <div className="classroom-completion">
                    {savedCompletedIds.has(activeLesson.id) ? (
                      <span className="learning-saved-tag">Completion saved</span>
                    ) : null}
                    <button
                      className="learning-button"
                      disabled={completionBusy || savedCompletedIds.has(activeLesson.id)}
                      onClick={markLessonComplete}
                      type="button"
                    >
                      {completionBusy
                        ? 'Saving…'
                        : (savedCompletedIds.has(activeLesson.id) ? 'Completed' : 'Mark complete')}
                    </button>
                  </div>
                  <button
                    className="learning-button learning-button--secondary"
                    disabled={currentIndex < 0 || currentIndex >= lessons.length - 1}
                    onClick={() => changeLesson(lessons[currentIndex + 1])}
                    type="button"
                  >
                    Next lesson
                  </button>
                </div>
                {completionNotice && <p className="learning-preview-notice" role="status">{completionNotice}</p>}
                {positionNotice && <p className="learning-preview-notice" role="alert">{positionNotice}</p>}
              </>
            ) : (
              <div className="learning-empty">
                Select a lesson from the curriculum to begin.
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};

export default CourseClassroom;
