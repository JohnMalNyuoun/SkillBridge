import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate, Link } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import Loader from '../../components/common/Loader';
import Button from '../../components/common/Button';
import ShareButton from '../../components/common/ShareButton';
import { getCourse } from '../../services/courseService';
import { applyForCourse } from '../../services/applicationService';
import useMyApplicationsQuery from '../../hooks/useMyApplicationsQuery';
import useAuth from '../../hooks/useAuth';
import { capture } from '../../lib/posthog';
import { resolveImageUrl } from '../../utils/imageUrl';
import { getUserCacheKey, queryKeys } from '../../lib/queryClient';

const CourseDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = getUserCacheKey(user);
  const courseQuery = useQuery({
    queryKey: queryKeys.private.course(userId, id),
    queryFn: ({ signal }) => getCourse(id, { signal }),
    enabled: Boolean(userId && id),
    staleTime: 5 * 60 * 1000
  });
  const applicationsQuery = useMyApplicationsQuery();
  const course = courseQuery.data?.data || null;
  const applications = applicationsQuery.data?.data || [];
  const application = applications.find((item) => (
    String(item.course?._id || item.course) === id
  ));
  const alreadyApplied = Boolean(application);
  const applicationStatus = application?.status || '';
  const loading = courseQuery.isPending;
  const [applying, setApplying] = useState(false);
  const [answerState, setAnswerState] = useState({ courseId: '', answers: [] });
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!course) return;
    capture('course_viewed', {
      course_id: course._id,
      course_title: course.title,
      org_id: course.organisation?._id,
      org_name: course.organisation?.name
    });
  }, [course, id]);
  const answers = answerState.courseId === id
    ? answerState.answers
    : (course?.applicationQuestions || []).map((question) => ({
      question: question.question,
      answer: ''
    }));

  const handleAnswerChange = (index, value) => {
    const updated = [...answers];
    updated[index].answer = value;
    setAnswerState({ courseId: id, answers: updated });
  };

  const handleApply = async () => {
    setError('');
    const missingRequired = (course.applicationQuestions || []).some((question, index) => (
      question.isRequired && !answers[index]?.answer?.trim()
    ));
    if (missingRequired) {
      setError('Please answer all required application questions.');
      return;
    }
    setApplying(true);

    try {
      const response = await applyForCourse(id, { answers });
      setSuccess('Application submitted successfully!');
      queryClient.setQueryData(queryKeys.private.applications(userId), (current) => (
        current
          ? {
            ...current,
            data: [response?.data, ...(current.data || []).filter((item) => (
              String(item.course?._id || item.course) !== id
            ))]
          }
          : current
      ));
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.private.applications(userId)
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.private.courseCatalogueRoot(userId)
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.private.youthDashboardRoot(userId)
        })
      ]);
    } catch (err) {
      setError(err.response?.data?.message || 'Application failed');
    } finally {
      setApplying(false);
    }
  };

  if (loading) return <Loader message="Loading course details..." />;
  if (courseQuery.isError) {
    return <p role="alert">{courseQuery.error?.response?.data?.message || 'Unable to load this course.'}</p>;
  }
  if (!course) return <div>Course not found</div>;

  const isDeadlinePassed = new Date() > new Date(course.applicationDeadline);
  const isFull = course.filledSlots >= course.totalSlots;
  const canApply = !alreadyApplied
    && !isDeadlinePassed
    && !isFull
    && applicationsQuery.isSuccess;
  const detailImage = resolveImageUrl(course.coverImage);

  return (
    <div style={{ background: 'var(--bg-base)', minHeight: '100vh' }}>
      <Navbar />

      <div style={{ maxWidth: '720px', margin: '0 auto', padding: '40px 24px' }}>

        {/* Back */}
        <button
          onClick={() => navigate('/courses')}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--fb-blue)',
            fontWeight: '600',
            fontSize: '0.9rem',
            cursor: 'pointer',
            marginBottom: '24px',
            padding: 0
          }}
        >
          Back to courses
        </button>

        {/* Header */}
        <div style={{
          padding: detailImage ? '0 0 24px' : '0 0 24px',
          marginBottom: '24px',
          borderBottom: '1px solid var(--border-color)'
        }}>
          {detailImage ? (
            <img
              src={detailImage}
              alt={`${course.title} course cover`}
              onError={(event) => { event.currentTarget.style.display = 'none'; }}
              style={{
                width: '100%',
                height: '280px',
                objectFit: 'cover',
                display: 'block',
                borderBottom: '1px solid var(--border-color)',
                marginBottom: '24px'
              }}
            />
          ) : (
            <div style={{
              width: '100%',
              height: '220px',
              borderBottom: '1px solid var(--border-color)',
              marginBottom: '24px',
              background: 'var(--bg-section-alt)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-secondary)',
              fontSize: '1rem',
              fontWeight: '800'
            }}>
              Course Cover
            </div>
          )}

          <div style={{ padding: detailImage ? '0 32px' : 0 }}>
          <div style={{
            display: 'inline-block',
            padding: '4px 12px',
            borderRadius: '20px',
            fontSize: '0.75rem',
            fontWeight: '700',
            textTransform: 'uppercase',
            background: 'var(--fb-blue-subtle)',
            color: 'var(--fb-blue)',
            marginBottom: '16px'
          }}>
            {course.category}
          </div>

          <h1 style={{
            fontSize: '1.5rem',
            fontWeight: '800',
            color: 'var(--text-primary)',
            marginBottom: '8px'
          }}>
            {course.title}
          </h1>

          <div style={{ marginBottom: '12px' }}>
            <ShareButton
              title={course.title}
              text={`${course.organisation?.name || ''} · ${course.location || ''}`.trim()}
              compact
            />
          </div>

          <p style={{
            fontSize: '0.95rem',
            color: 'var(--fb-blue)',
            fontWeight: '600',
            marginBottom: '20px'
          }}>
            <Link
              to={`/profiles/organisation/${course.organisation?._id}`}
              style={{ color: 'var(--fb-blue)', textDecoration: 'underline' }}
            >
              {course.organisation?.name}
            </Link>{' '}
            · {course.organisation?.type}
          </p>

          <p style={{
            fontSize: '0.95rem',
            color: 'var(--text-secondary)',
            lineHeight: '1.7',
            marginBottom: '24px'
          }}>
            {course.description}
          </p>

          {course.subtitle && (
            <p style={{ color: 'var(--text-secondary)', fontWeight: 700, marginBottom: '18px' }}>
              {course.subtitle}
            </p>
          )}

          {/* Details Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
            gap: '12px',
            padding: '16px 0',
            borderTop: '1px solid var(--border-color)',
            borderBottom: '1px solid var(--border-color)'
          }}>
            {[
              { label: 'Location', value: course.location },
              { label: 'Delivery', value: course.deliveryMode.replace('_', ' ') },
              { label: 'Start Date', value: new Date(course.startDate).toLocaleDateString() },
              { label: 'End Date', value: new Date(course.endDate).toLocaleDateString() },
              { label: 'Deadline', value: new Date(course.applicationDeadline).toLocaleDateString() },
              { label: 'Slots Available', value: `${course.totalSlots - course.filledSlots} of ${course.totalSlots}` },
              { label: 'Target Audience', value: course.targetAudience.replace('_', ' ') },
              { label: 'Gender', value: course.gender },
              ...(course.estimatedDuration?.value
                ? [{ label: 'Estimated Duration', value: `${course.estimatedDuration.value} ${course.estimatedDuration.unit}` }]
                : []),
              ...(course.difficultyLevel
                ? [{ label: 'Difficulty', value: course.difficultyLevel.replace('_', ' ') }]
                : []),
              ...(course.language ? [{ label: 'Language', value: course.language }] : []),
              { label: 'Certificate', value: course.certificateAvailable ? 'Available' : 'Not specified' }
            ].map((item, i) => (
              <div key={i}>
                <p style={{
                  fontSize: '0.75rem',
                  fontWeight: '700',
                  textTransform: 'uppercase',
                  color: 'var(--text-muted)',
                  marginBottom: '2px'
                }}>
                  {item.label}
                </p>
                <p style={{
                  fontSize: '0.9rem',
                  color: 'var(--text-primary)',
                  fontWeight: '500',
                  textTransform: 'capitalize'
                }}>
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          {course.learningObjectives?.length > 0 && (
            <section style={{ borderBottom: '1px solid var(--border-color)', padding: '16px 0' }}>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: '8px' }}>Learning objectives</h2>
              <ul style={{ paddingLeft: '20px', color: 'var(--text-secondary)' }}>
                {course.learningObjectives.map((objective, index) => <li key={`${objective}-${index}`}>{objective}</li>)}
              </ul>
            </section>
          )}
          {course.prerequisites?.length > 0 && (
            <section style={{ borderBottom: '1px solid var(--border-color)', padding: '16px 0' }}>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: '8px' }}>Prerequisites</h2>
              <ul style={{ paddingLeft: '20px', color: 'var(--text-secondary)' }}>
                {course.prerequisites.map((prerequisite, index) => <li key={`${prerequisite}-${index}`}>{prerequisite}</li>)}
              </ul>
            </section>
          )}
          {course.instructorInformation?.name && (
            <section style={{ borderBottom: '1px solid var(--border-color)', padding: '16px 0' }}>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: '8px' }}>Instructor</h2>
              <p>{course.instructorInformation.name}{course.instructorInformation.title ? `, ${course.instructorInformation.title}` : ''}</p>
              {course.instructorInformation.bio && <p>{course.instructorInformation.bio}</p>}
            </section>
          )}

          {Array.isArray(course.curriculum) && course.curriculum.length > 0 && (
            <section style={{ borderBottom: '1px solid var(--border-color)', padding: '16px 0' }} aria-label="Course curriculum preview">
              <h2 style={{ fontSize: '1.05rem', fontWeight: 800, marginBottom: '10px' }}>Curriculum preview</h2>
              {course.curriculum.map((section, sectionIndex) => (
                <div key={section.id || sectionIndex} style={{ marginBottom: '10px' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    {sectionIndex + 1}. {section.title}
                  </h3>
                  {section.description && (
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', marginTop: '3px' }}>{section.description}</p>
                  )}
                  {(section.lessons || []).length > 0 && (
                    <ul style={{ marginTop: '6px', paddingLeft: '18px', color: 'var(--text-secondary)', fontSize: '0.82rem' }}>
                      {section.lessons.map((lesson, lessonIndex) => (
                        <li key={lesson.id || lessonIndex}>
                          <strong>{lesson.title}</strong>
                          {lesson.description && ` — ${lesson.description}`}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
              <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                Videos and restricted learning resources become available after admission.
              </p>
            </section>
          )}

          {/* Google Form link */}
          {course.googleFormLink && (
            <div style={{
              marginTop: '16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              padding: '14px 0',
              borderBottom: '1px solid var(--border-color)'
            }}>
              <div>
                <p style={{
                  fontSize: '0.85rem',
                  fontWeight: '800',
                  color: 'var(--fb-blue)',
                  marginBottom: '2px'
                }}>
                  📎 Document Upload Required
                </p>
                <p style={{
                  fontSize: '0.82rem',
                  color: 'var(--text-secondary)'
                }}>
                  Upload your supporting documents via Google Form
                </p>
              </div>

              <a
                href={course.googleFormLink}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  background: 'var(--fb-blue)',
                  color: 'var(--text-on-primary)',
                  padding: '10px 20px',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.85rem',
                  fontWeight: '800',
                  textDecoration: 'none',
                  whiteSpace: 'nowrap'
                }}
              >
                Upload Documents
              </a>
            </div>
          )}
          </div>

        </div>

        {/* Application Section */}
        <div style={{
          padding: '8px 0 0'
        }}>
          <h2 style={{
            fontSize: '1.1rem',
            fontWeight: '700',
            color: 'var(--text-primary)',
            marginBottom: '20px'
          }}>
            Apply for this course
          </h2>

          {/* Status messages */}
          {alreadyApplied && !success && (
            <div style={{
              background: 'var(--fb-blue-subtle)',
              border: '1px solid var(--fb-blue)',
              borderRadius: 'var(--radius)',
              padding: '12px',
              fontSize: '0.9rem',
              color: 'var(--fb-blue)',
              marginBottom: '16px'
            }}>
              Application status: <strong>{applicationStatus ? applicationStatus.replace(/_/g, ' ') : 'Submitted'}</strong>.
              {applicationStatus === 'accepted' ? ' You can now access this course in My Courses.' : ' Applying does not guarantee acceptance.'}
            </div>
          )}

          {success && (
            <div style={{
              background: 'var(--fb-blue-subtle)',
              border: '1px solid var(--fb-blue)',
              borderRadius: 'var(--radius)',
              padding: '12px',
              fontSize: '0.9rem',
              color: 'var(--fb-blue)',
              marginBottom: '16px'
            }}>
              {success} You can track its status in My Applications. Applying does not guarantee acceptance.
            </div>
          )}

          {error && (
            <div style={{
              background: 'var(--danger-bg)',
              border: '1px solid var(--danger-primary)',
              borderRadius: 'var(--radius)',
              padding: '12px',
              fontSize: '0.9rem',
              color: 'var(--danger-text)',
              marginBottom: '16px'
            }}>
              {error}
            </div>
          )}
          {applicationsQuery.isError && (
            <p role="alert" style={{ color: 'var(--danger-text)' }}>
              Application status could not be verified. Reload the page before applying.
            </p>
          )}

          {isDeadlinePassed && (
            <div style={{
              background: 'var(--danger-bg)',
              border: '1px solid var(--danger-primary)',
              borderRadius: 'var(--radius)',
              padding: '12px',
              fontSize: '0.9rem',
              color: 'var(--danger-text)',
              marginBottom: '16px'
            }}>
              Application deadline has passed.
            </div>
          )}

          {isFull && (
            <div style={{
              background: 'var(--danger-bg)',
              border: '1px solid var(--danger-primary)',
              borderRadius: 'var(--radius)',
              padding: '12px',
              fontSize: '0.9rem',
              color: 'var(--danger-text)',
              marginBottom: '16px'
            }}>
              This course is full.
            </div>
          )}

          {/* Application Questions */}
          {canApply && course.applicationQuestions.length > 0 && (
            <div style={{ marginBottom: '20px' }}>
              {course.applicationQuestions.map((q, i) => (
                <div key={i} style={{ marginBottom: '16px' }}>
                  <label style={{
                    display: 'block',
                    fontSize: '0.85rem',
                    fontWeight: '600',
                    color: 'var(--text-secondary)',
                    marginBottom: '6px'
                  }}>
                    {q.question}
                    {q.isRequired && (
                      <span style={{ color: 'var(--danger-primary)', marginLeft: '4px' }}>*</span>
                    )}
                  </label>

                  {q.fieldType === 'textarea' ? (
                    <textarea
                      value={answers[i]?.answer || ''}
                      onChange={(e) => handleAnswerChange(i, e.target.value)}
                      rows={3}
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        fontSize: '0.95rem',
                        color: 'var(--text-primary)',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius)',
                        resize: 'vertical'
                      }}
                    />
                  ) : q.fieldType === 'yes_no' ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={(answers[i]?.answer || '').toLowerCase() === 'yes'}
                          onChange={(e) => handleAnswerChange(i, e.target.checked ? 'yes' : '')}
                          style={{ width: '16px', height: '16px', accentColor: 'var(--fb-blue)', cursor: 'pointer' }}
                        />
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', fontWeight: '600' }}>Yes</span>
                      </label>

                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={(answers[i]?.answer || '').toLowerCase() === 'no'}
                          onChange={(e) => handleAnswerChange(i, e.target.checked ? 'no' : '')}
                          style={{ width: '16px', height: '16px', accentColor: 'var(--fb-blue)', cursor: 'pointer' }}
                        />
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', fontWeight: '600' }}>No</span>
                      </label>
                    </div>
                  ) : q.fieldType === 'select' ? (
                    <select
                      value={answers[i]?.answer || ''}
                      onChange={(e) => handleAnswerChange(i, e.target.value)}
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        fontSize: '0.95rem',
                        color: 'var(--text-primary)',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius)',
                      }}
                    >
                      <option value="">Select an option</option>
                      {q.options.map((opt, j) => (
                        <option key={j} value={opt}>{opt}</option>
                      ))}
                    </select>
                  ) : q.fieldType === 'number' ? (
                    <input
                      type="number"
                      value={answers[i]?.answer || ''}
                      onChange={(e) => handleAnswerChange(i, e.target.value)}
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        fontSize: '0.95rem',
                        color: 'var(--text-primary)',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius)',
                      }}
                    />
                  ) : q.fieldType === 'date' ? (
                    <input
                      type="date"
                      value={answers[i]?.answer || ''}
                      onChange={(e) => handleAnswerChange(i, e.target.value)}
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        fontSize: '0.95rem',
                        color: 'var(--text-primary)',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius)',
                      }}
                    />
                  ) : (
                    <input
                      type="text"
                      value={answers[i]?.answer || ''}
                      onChange={(e) => handleAnswerChange(i, e.target.value)}
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        fontSize: '0.95rem',
                        color: 'var(--text-primary)',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius)',
                      }}
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          {canApply && (
            <Button
              fullWidth
              loading={applying}
              onClick={handleApply}
            >
              Submit Application
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default CourseDetail;