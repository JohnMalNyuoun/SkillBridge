import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import useAuth from '../../hooks/useAuth';
import { getCourseClassroom } from '../../services/courseService';
import { isLearningDemoMode, getDemoCompletedLessonIds, toggleDemoLessonCompletion } from '../../mocks/learningPreviewAdapter';
import { resolveImageUrl } from '../../utils/imageUrl';
import '../learning/learningWorkspace.css';

const ordered = (items) => [...(Array.isArray(items) ? items : [])]
  .sort((left, right) => (left.order ?? 0) - (right.order ?? 0));

const CourseClassroom = () => {
  const { courseId } = useParams();
  const { user } = useAuth();
  const [classroom, setClassroom] = useState(null);
  const [activeLessonId, setActiveLessonId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [demoCompletedIds, setDemoCompletedIds] = useState(new Set());
  const [demoNotice, setDemoNotice] = useState('');

  useEffect(() => {
    let active = true;
    getCourseClassroom(courseId)
      .then((response) => {
        if (!active) return;
        const data = response?.data;
        setClassroom(data || null);
        const firstLesson = ordered(data?.course?.curriculum)
          .flatMap((section) => ordered(section.lessons))[0];
        setActiveLessonId(firstLesson?.id || '');
        setDemoCompletedIds(new Set(getDemoCompletedLessonIds(user?._id || user?.id, courseId)));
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
  }, [courseId, user]);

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
  const demoMode = isLearningDemoMode();

  const changeLesson = (lesson) => {
    setActiveLessonId(lesson.id);
    setDemoNotice('');
  };

  const toggleDemoCompletion = () => {
    if (!activeLesson || !classroom?.course?._id) return;
    const result = toggleDemoLessonCompletion(
      user?._id || user?.id,
      classroom.course._id,
      activeLesson.id
    );
    setDemoCompletedIds(new Set(result.completedLessonIds));
    setDemoNotice(result.message);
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

        {demoMode && (
          <aside className="learning-preview-notice" role="note">
            Demo controls are enabled in development only. Demo lesson changes are local to this running app and are not saved to the learner account.
          </aside>
        )}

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
                          <span>{lessonIndex + 1}. {lesson.title}</span>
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
                <p className="learning-eyebrow">{activeLesson.sectionTitle}</p>
                <h2>{activeLesson.title}</h2>
                {activeLesson.description && <p>{activeLesson.description}</p>}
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
                    ) : demoCompletedIds.has(activeLesson.id) ? (
                      <span className="learning-preview-tag">Demo complete · not saved</span>
                    ) : null}
                    <button
                      className="learning-button"
                      disabled={!demoMode}
                      onClick={toggleDemoCompletion}
                      type="button"
                    >
                      {demoMode
                        ? (demoCompletedIds.has(activeLesson.id) ? 'Undo demo completion' : 'Mark complete (demo)')
                        : 'Completion tracking unavailable'}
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
                {demoNotice && <p className="learning-preview-notice" role="status">{demoNotice}</p>}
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
