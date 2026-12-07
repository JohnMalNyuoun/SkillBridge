import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PublicSiteLayout from '../components/PublicSiteLayout';
import { getPreviewCourses } from '../mocks/publicPreviewAdapter';
import { COURSE_CATEGORIES, DELIVERY_MODES } from '../utils/constants';
import './publicPages.css';

const PublicCourseCatalogue = () => {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [deliveryMode, setDeliveryMode] = useState('');

  useEffect(() => {
    let active = true;
    getPreviewCourses()
      .then((previewCourses) => {
        if (active) setCourses(previewCourses);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleCourses = useMemo(() => {
    const query = search.trim().toLowerCase();
    return courses.filter((course) => (
      (!query || `${course.title} ${course.description} ${course.location}`.toLowerCase().includes(query))
      && (!category || course.category === category)
      && (!deliveryMode || course.deliveryMode === deliveryMode)
    ));
  }, [category, courses, deliveryMode, search]);

  return (
    <PublicSiteLayout>
      <main className="public-page">
        <header className="public-page__heading">
          <p className="public-page__eyebrow">Learning opportunities</p>
          <h1>Course catalogue</h1>
          <p>Explore the online, in-person and hybrid learning formats SkillBridge supports.</p>
        </header>

        <aside className="preview-notice" role="note">
          <strong>Preview catalogue — sample data only.</strong>
          <span>
            Live courses are currently available to signed-in youth accounts. These examples are not real listings.
          </span>
        </aside>

        <section className="catalogue-controls" aria-label="Filter course previews">
          <label>
            Search examples
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search catalogue"
            />
          </label>
          <label>
            Category
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All categories</option>
              {COURSE_CATEGORIES.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
          <label>
            Delivery mode
            <select value={deliveryMode} onChange={(event) => setDeliveryMode(event.target.value)}>
              <option value="">All modes</option>
              {DELIVERY_MODES.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
        </section>

        {loading ? (
          <p className="public-page__state" role="status">Loading preview listings…</p>
        ) : visibleCourses.length === 0 ? (
          <p className="public-page__state">No sample listings match those filters.</p>
        ) : (
          <section className="public-course-grid" aria-label="Sample course listings">
            {visibleCourses.map((course) => (
              <article className="public-course-card" key={course.id}>
                <span className="preview-badge">Example data</span>
                <p className="public-page__eyebrow">
                  {COURSE_CATEGORIES.find((item) => item.value === course.category)?.label}
                </p>
                <h2>{course.title}</h2>
                <p>{course.description}</p>
                <dl>
                  <div><dt>Mode</dt><dd>{DELIVERY_MODES.find((item) => item.value === course.deliveryMode)?.label}</dd></div>
                  <div><dt>Location</dt><dd>{course.location}</dd></div>
                </dl>
                <Link to={`/catalogue/${course.id}`}>View example</Link>
              </article>
            ))}
          </section>
        )}

        <p className="public-page__footnote">
          To browse real opportunities and submit an application, sign in with an existing youth account.
        </p>
        <Link className="public-page__button" to="/login">Sign in to browse live courses</Link>
      </main>
    </PublicSiteLayout>
  );
};

export default PublicCourseCatalogue;
