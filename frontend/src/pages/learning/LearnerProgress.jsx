import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import useYouthCourseSummaryQuery from '../../hooks/useYouthCourseSummaryQuery';
import { LearnerPageHeader, LearnerStatCard, LearnerEmptyState } from '../../components/learner/LearnerComponents';
import '../../components/learner/learnerWorkspace.css';
import './learningWorkspace.css';

const LearnerProgress = () => {
  const progressQuery = useYouthCourseSummaryQuery();
  const courses = progressQuery.data?.courses || [];
  const loading = progressQuery.isPending;
  const error = progressQuery.isError
    ? progressQuery.error?.response?.data?.message
      || progressQuery.error?.message
      || 'Unable to load learning progress.'
    : '';
  if (loading) return <Loader message="Loading your learning progress..." />;

  const lessonCount = courses.reduce((total, course) => (
    total + course.progress.totalLessons
  ), 0);
  const completedCount = courses.reduce((total, course) => (
    total + course.progress.completedLessons
  ), 0);

  return (
    <div className="fh-page">
      <Navbar />
      <LearnerPageHeader
        eyebrow="My learning"
        title="Learning progress"
        description="Progress is calculated from lesson records stored in your accepted-course applications."
      />
      <main className="fh-container">
        {error ? (
          <p className="learning-alert" role="alert">{error}</p>
        ) : (
          <>
            <section className="learner-stats-grid" aria-label="Learning summary">
              <LearnerStatCard label="Accepted courses" value={courses.length} to="/my-courses" />
              <LearnerStatCard label="Lessons available" value={lessonCount} />
              <LearnerStatCard label="Lessons completed" value={completedCount} />
              <LearnerStatCard
                label="Overall progress"
                value={`${lessonCount ? Math.round((completedCount / lessonCount) * 100) : 0}%`}
              />
            </section>

            {courses.length === 0 ? (
              <LearnerEmptyState
                title="No saved course progress"
                description="Your accepted courses and their saved lesson records will appear here."
                to="/my-courses"
                actionLabel="View My Courses"
              />
            ) : (
              <section className="learner-progress-list" aria-label="Course progress">
                {courses.map((course) => {
                  const { progress } = course;
                  return (
                    <article className="learner-progress-card" key={course.courseId}>
                      <h2>{course.title}</h2>
                      <p>{progress.completedLessons} of {progress.totalLessons} lessons completed</p>
                      <progress max="100" value={progress.percent} aria-label={`${course.title} progress`} />
                      <Link className="learner-primary-button" to={`/courses/${course.courseId}/classroom`}>
                        Continue learning
                      </Link>
                    </article>
                  );
                })}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default LearnerProgress;
