import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import { getMyApplications } from '../../services/applicationService';
import { getCourseClassroom } from '../../services/courseService';
import { LearnerPageHeader, LearnerStatCard, LearnerEmptyState } from '../../components/learner/LearnerComponents';
import '../../components/learner/learnerWorkspace.css';
import './learningWorkspace.css';

const LearnerProgress = () => {
  const [applications, setApplications] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const fetchProgress = async () => {
      try {
        const response = await getMyApplications();
        const accepted = (response.data || []).filter((application) => application.status === 'accepted');
        if (!active) return;
        setApplications(accepted);

        const classroomResponses = await Promise.allSettled(
          accepted.map((application) => getCourseClassroom(application.course?._id))
        );
        if (!active) return;
        setClassrooms(classroomResponses
          .filter((result) => result.status === 'fulfilled')
          .map((result) => result.value?.data)
          .filter(Boolean));
      } catch (err) {
        if (active) setError(err?.response?.data?.message || 'Unable to load learning progress.');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchProgress();
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <Loader />;

  const lessonCount = classrooms.reduce((total, classroom) => (
    total + (classroom.course?.curriculum || []).reduce(
      (sectionTotal, section) => sectionTotal + (section.lessons?.length || 0),
      0
    )
  ), 0);
  const completedCount = classrooms.reduce(
    (total, classroom) => total + (classroom.learningProgress?.completedLessons?.length || 0),
    0
  );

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
              <LearnerStatCard label="Accepted courses" value={applications.length} to="/my-courses" />
              <LearnerStatCard label="Lessons available" value={lessonCount} />
              <LearnerStatCard label="Lessons completed" value={completedCount} />
              <LearnerStatCard
                label="Overall progress"
                value={`${lessonCount ? Math.round((completedCount / lessonCount) * 100) : 0}%`}
              />
            </section>

            {classrooms.length === 0 ? (
              <LearnerEmptyState
                title="No saved course progress"
                description="Your accepted courses and their saved lesson records will appear here."
                to="/my-courses"
                actionLabel="View My Courses"
              />
            ) : (
              <section className="learner-progress-list" aria-label="Course progress">
                {classrooms.map((classroom) => {
                  const curriculum = classroom.course?.curriculum || [];
                  const lessonTotal = curriculum.reduce(
                    (total, section) => total + (section.lessons?.length || 0),
                    0
                  );
                  const completed = classroom.learningProgress?.completedLessons?.length || 0;
                  const percent = lessonTotal ? Math.round((completed / lessonTotal) * 100) : 0;
                  return (
                    <article className="learner-progress-card" key={classroom.course._id}>
                      <h2>{classroom.course.title}</h2>
                      <p>{completed} of {lessonTotal} lessons completed</p>
                      <progress max="100" value={percent} aria-label={`${classroom.course.title} progress`} />
                      <Link className="learner-primary-button" to={`/courses/${classroom.course._id}/classroom`}>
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
