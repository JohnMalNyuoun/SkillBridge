import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PublicSiteLayout from '../components/PublicSiteLayout';
import { getPublicCourse } from '../services/courseService';
import { COURSE_CATEGORIES, DELIVERY_MODES } from '../utils/constants';
import { resolveImageUrl } from '../utils/imageUrl';
import './publicPages.css';

const PublicCourseDetail = () => {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getPublicCourse(id)
      .then((response) => {
        if (active) setCourse(response.data);
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.message || 'This course could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <PublicSiteLayout>
      <main className="public-page public-page--narrow">
        {loading ? (
          <p className="public-page__state" role="status">Loading course…</p>
        ) : error || !course ? (
          <section className="public-info-card">
            <h1>Course unavailable</h1>
            {error && <p role="alert">{error}</p>}
            <Link to="/catalogue">Return to catalogue</Link>
          </section>
        ) : (
          <>
            <article className="public-info-card">
              <p className="public-page__eyebrow">
                {COURSE_CATEGORIES.find((item) => item.value === course.category)?.label}
              </p>
              <h1>{course.title}</h1>
              {course.subtitle && <p style={{ color: 'var(--text-secondary)', fontWeight: 700 }}>{course.subtitle}</p>}
              <p>{course.description}</p>
              {resolveImageUrl(course.coverImage) && (
                <img
                  src={resolveImageUrl(course.coverImage)}
                  alt={`${course.title} course cover`}
                  style={{ width: '100%', maxHeight: '420px', objectFit: 'cover', borderRadius: 'var(--radius)' }}
                />
              )}
              <dl className="public-detail-list">
                <div>
                  <dt>Delivery mode</dt>
                  <dd>{DELIVERY_MODES.find((item) => item.value === course.deliveryMode)?.label}</dd>
                </div>
                <div><dt>Location</dt><dd>{course.location}</dd></div>
                <div><dt>Organisation</dt><dd>{course.organisation?.name || 'Organisation'}</dd></div>
                <div><dt>Start date</dt><dd>{course.startDate ? new Date(course.startDate).toLocaleDateString() : 'Not specified'}</dd></div>
                <div><dt>End date</dt><dd>{course.endDate ? new Date(course.endDate).toLocaleDateString() : 'Not specified'}</dd></div>
                <div><dt>Application deadline</dt><dd>{course.applicationDeadline ? new Date(course.applicationDeadline).toLocaleDateString() : 'Not specified'}</dd></div>
                <div><dt>Available slots</dt><dd>{Math.max(0, (course.totalSlots || 0) - (course.filledSlots || 0))}</dd></div>
                {course.estimatedDuration?.value && (
                  <div>
                    <dt>Estimated duration</dt>
                    <dd>{course.estimatedDuration.value} {course.estimatedDuration.unit}</dd>
                  </div>
                )}
                {course.difficultyLevel && <div><dt>Difficulty</dt><dd>{course.difficultyLevel.replace('_', ' ')}</dd></div>}
                {course.language && <div><dt>Language</dt><dd>{course.language}</dd></div>}
                <div><dt>Certificate</dt><dd>{course.certificateAvailable ? 'Available' : 'Not specified'}</dd></div>
              </dl>
              {course.learningObjectives?.length > 0 && (
                <section>
                  <h2>Learning objectives</h2>
                  <ul>{course.learningObjectives.map((objective, index) => <li key={`${objective}-${index}`}>{objective}</li>)}</ul>
                </section>
              )}
              {course.prerequisites?.length > 0 && (
                <section>
                  <h2>Prerequisites</h2>
                  <ul>{course.prerequisites.map((prerequisite, index) => <li key={`${prerequisite}-${index}`}>{prerequisite}</li>)}</ul>
                </section>
              )}
              {course.instructorInformation?.name && (
                <section>
                  <h2>Instructor</h2>
                  <p>{course.instructorInformation.name}{course.instructorInformation.title ? `, ${course.instructorInformation.title}` : ''}</p>
                  {course.instructorInformation.bio && <p>{course.instructorInformation.bio}</p>}
                </section>
              )}
              {course.applicationQuestions?.length > 0 && (
                <section>
                  <h2>Application requirements</h2>
                  <ul>
                    {course.applicationQuestions.map((question, index) => (
                      <li key={`${question.question}-${index}`}>
                        {question.question}{question.isRequired ? ' (required)' : ''}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {course.curriculum?.length > 0 && (
                <section>
                  <h2>Curriculum preview</h2>
                  {course.curriculum.map((section, sectionIndex) => (
                    <div key={section.id || sectionIndex}>
                      <h3>{sectionIndex + 1}. {section.title}</h3>
                      {section.description && <p>{section.description}</p>}
                      {section.lessons?.length > 0 && (
                        <ul>
                          {section.lessons.map((lesson, lessonIndex) => (
                            <li key={lesson.id || lessonIndex}>
                              <strong>{lesson.title}</strong>
                              {lesson.description ? ` — ${lesson.description}` : ''}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </section>
              )}
              <div className="public-page__actions">
                <Link className="public-page__button" to="/login">Sign in for live opportunities</Link>
                <Link className="public-page__text-link" to="/catalogue">Back to catalogue</Link>
              </div>
            </article>
          </>
        )}
      </main>
    </PublicSiteLayout>
  );
};

export default PublicCourseDetail;
