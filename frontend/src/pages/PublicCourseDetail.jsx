import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PublicSiteLayout from '../components/PublicSiteLayout';
import { getPreviewCourse } from '../mocks/publicPreviewAdapter';
import { COURSE_CATEGORIES, DELIVERY_MODES } from '../utils/constants';
import './publicPages.css';

const PublicCourseDetail = () => {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getPreviewCourse(id)
      .then((previewCourse) => {
        if (active) setCourse(previewCourse);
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
          <p className="public-page__state" role="status">Loading example…</p>
        ) : !course ? (
          <section className="public-info-card">
            <h1>Example course not found</h1>
            <Link to="/catalogue">Return to catalogue</Link>
          </section>
        ) : (
          <>
            <aside className="preview-notice" role="note">
              <strong>Example course — not a live opportunity.</strong>
              <span>No application or enrollment can be submitted from this preview.</span>
            </aside>
            <article className="public-info-card">
              <p className="public-page__eyebrow">
                {COURSE_CATEGORIES.find((item) => item.value === course.category)?.label}
              </p>
              <h1>{course.title}</h1>
              <p>{course.description}</p>
              <dl className="public-detail-list">
                <div>
                  <dt>Delivery mode</dt>
                  <dd>{DELIVERY_MODES.find((item) => item.value === course.deliveryMode)?.label}</dd>
                </div>
                <div><dt>Location</dt><dd>{course.location}</dd></div>
                <div><dt>Organisation</dt><dd>Not provided in this sample</dd></div>
                <div><dt>Instructor</dt><dd>Not provided in this sample</dd></div>
                <div><dt>Schedule and deadline</dt><dd>Not provided in this sample</dd></div>
              </dl>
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
