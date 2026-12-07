import { useCallback, useEffect, useState } from 'react';
import {
  createCurriculumLesson,
  createCurriculumSection,
  deleteCurriculumLesson,
  deleteCurriculumSection,
  getCourseCurriculum,
  reorderCurriculumLessons,
  reorderCurriculumSections,
  updateCurriculumLesson,
  updateCurriculumSection
} from '../services/courseService';
import './CurriculumEditor.css';

const emptySection = { title: '', description: '' };
const emptyLesson = {
  title: '',
  description: '',
  videoUrl: '',
  resources: []
};

const getErrorMessage = (err) => (
  err?.response?.data?.message || err?.message || 'Curriculum could not be updated.'
);

const isRecord = (value) => value && typeof value === 'object' && !Array.isArray(value);

const CurriculumEditor = ({ courseId, courseStatus }) => {
  const [curriculum, setCurriculum] = useState([]);
  const [expandedSections, setExpandedSections] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [showSectionForm, setShowSectionForm] = useState(false);
  const [editingSectionId, setEditingSectionId] = useState('');
  const [sectionDraft, setSectionDraft] = useState(emptySection);
  const [lessonEditor, setLessonEditor] = useState(null);
  const [lessonDraft, setLessonDraft] = useState(emptyLesson);

  const fetchCurriculum = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await getCourseCurriculum(courseId);
      const sections = Array.isArray(response?.data) ? response.data : [];
      setCurriculum(sections);
      setExpandedSections(new Set(sections.map((section) => section.id)));
    } catch (err) {
      setLoadError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    let active = true;
    getCourseCurriculum(courseId)
      .then((response) => {
        if (active) {
          const sections = Array.isArray(response?.data) ? response.data : [];
          setCurriculum(sections);
          setExpandedSections(new Set(sections.map((section) => section.id)));
        }
      })
      .catch((err) => {
        if (active) setLoadError(getErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [courseId]);

  const performMutation = async (operation, successMessage, onSuccess) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await operation();
      onSuccess(response?.data);
      setNotice(successMessage);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const resetSectionForm = () => {
    setShowSectionForm(false);
    setEditingSectionId('');
    setSectionDraft(emptySection);
  };

  const saveSection = async (event) => {
    event.preventDefault();
    const payload = {
      title: sectionDraft.title.trim(),
      description: sectionDraft.description.trim()
    };

    if (editingSectionId) {
      const currentSection = curriculum.find((section) => section.id === editingSectionId);
      if (!currentSection) return;
      await performMutation(
        () => updateCurriculumSection(courseId, editingSectionId, payload),
        'Section changes saved.',
        (updatedSection) => {
          setCurriculum((current) => current.map((section) => (
            section.id === editingSectionId
              ? { ...section, ...(isRecord(updatedSection) ? updatedSection : payload) }
              : section
          )));
          resetSectionForm();
        }
      );
      return;
    }

    await performMutation(
      () => createCurriculumSection(courseId, payload),
      'Section added.',
      (createdSection) => {
        if (isRecord(createdSection)) {
          setCurriculum((current) => [...current, createdSection]);
          setExpandedSections((current) => new Set([...current, createdSection.id]));
        }
        resetSectionForm();
      }
    );
  };

  const beginSectionEdit = (section) => {
    setError('');
    setNotice('');
    setShowSectionForm(true);
    setEditingSectionId(section.id);
    setSectionDraft({
      title: section.title || '',
      description: section.description || ''
    });
  };

  const removeSection = async (section) => {
    if (!window.confirm(`Delete section "${section.title}" and its lessons?`)) return;
    await performMutation(
      () => deleteCurriculumSection(courseId, section.id),
      'Section deleted.',
      () => {
        setCurriculum((current) => current.filter((item) => item.id !== section.id));
        setExpandedSections((current) => {
          const next = new Set(current);
          next.delete(section.id);
          return next;
        });
        if (editingSectionId === section.id) resetSectionForm();
        if (lessonEditor?.sectionId === section.id) setLessonEditor(null);
      }
    );
  };

  const moveSection = async (index, direction) => {
    const destination = index + direction;
    if (destination < 0 || destination >= curriculum.length) return;
    const reordered = [...curriculum];
    [reordered[index], reordered[destination]] = [reordered[destination], reordered[index]];
    await performMutation(
      () => reorderCurriculumSections(courseId, reordered.map((section) => section.id)),
      'Section order saved.',
      (savedSections) => setCurriculum(Array.isArray(savedSections) ? savedSections : reordered)
    );
  };

  const beginLessonCreate = (sectionId) => {
    setError('');
    setNotice('');
    setLessonEditor({ sectionId, lessonId: '' });
    setLessonDraft(emptyLesson);
  };

  const beginLessonEdit = (sectionId, lesson) => {
    setError('');
    setNotice('');
    setLessonEditor({ sectionId, lessonId: lesson.id });
    setLessonDraft({
      title: lesson.title || '',
      description: lesson.description || '',
      videoUrl: lesson.videoUrl || '',
      resources: Array.isArray(lesson.resources)
        ? lesson.resources.map((resource) => ({
          title: resource.title || '',
          url: resource.url || ''
        }))
        : []
    });
  };

  const resetLessonForm = () => {
    setLessonEditor(null);
    setLessonDraft(emptyLesson);
  };

  const saveLesson = async (event) => {
    event.preventDefault();
    if (!lessonEditor) return;
    const payload = {
      title: lessonDraft.title.trim(),
      description: lessonDraft.description.trim(),
      videoUrl: lessonDraft.videoUrl.trim(),
      resources: lessonDraft.resources
        .map((resource) => ({
          title: resource.title.trim(),
          url: resource.url.trim()
        }))
        .filter((resource) => resource.title || resource.url)
    };
    const { sectionId, lessonId } = lessonEditor;

    if (lessonId) {
      await performMutation(
        () => updateCurriculumLesson(courseId, sectionId, lessonId, payload),
        'Lesson changes saved.',
        (updatedLesson) => {
          setCurriculum((current) => current.map((section) => (
            section.id !== sectionId
              ? section
              : {
                ...section,
                lessons: section.lessons.map((lesson) => (
                  lesson.id === lessonId
                    ? { ...lesson, ...(isRecord(updatedLesson) ? updatedLesson : payload) }
                    : lesson
                ))
              }
          )));
          resetLessonForm();
        }
      );
      return;
    }

    await performMutation(
      () => createCurriculumLesson(courseId, sectionId, payload),
      'Lesson added.',
      (createdLesson) => {
        if (isRecord(createdLesson)) {
          setCurriculum((current) => current.map((section) => (
            section.id === sectionId
              ? { ...section, lessons: [...section.lessons, createdLesson] }
              : section
          )));
        }
        resetLessonForm();
      }
    );
  };

  const removeLesson = async (section, lesson) => {
    if (!window.confirm(`Delete lesson "${lesson.title}"?`)) return;
    await performMutation(
      () => deleteCurriculumLesson(courseId, section.id, lesson.id),
      'Lesson deleted.',
      () => {
        setCurriculum((current) => current.map((item) => (
          item.id === section.id
            ? {
              ...item,
              lessons: item.lessons.filter((currentLesson) => currentLesson.id !== lesson.id)
            }
            : item
        )));
        if (lessonEditor?.lessonId === lesson.id) resetLessonForm();
      }
    );
  };

  const moveLesson = async (section, index, direction) => {
    const destination = index + direction;
    if (destination < 0 || destination >= section.lessons.length) return;
    const reordered = [...section.lessons];
    [reordered[index], reordered[destination]] = [reordered[destination], reordered[index]];
    await performMutation(
      () => reorderCurriculumLessons(
        courseId,
        section.id,
        reordered.map((lesson) => lesson.id)
      ),
      'Lesson order saved.',
      (savedLessons) => setCurriculum((current) => current.map((item) => (
        item.id === section.id
          ? { ...item, lessons: Array.isArray(savedLessons) ? savedLessons : reordered }
          : item
      )))
    );
  };

  const updateResource = (index, field, value) => {
    setLessonDraft((current) => ({
      ...current,
      resources: current.resources.map((resource, resourceIndex) => (
        resourceIndex === index ? { ...resource, [field]: value } : resource
      ))
    }));
  };

  if (loading) {
    return (
      <section className="curriculum-editor" aria-labelledby="curriculum-heading">
        <h2 id="curriculum-heading">Course curriculum</h2>
        <p role="status">Loading curriculum…</p>
      </section>
    );
  }

  const editable = courseStatus !== 'published';

  return (
    <section className="curriculum-editor" aria-labelledby="curriculum-heading">
      <div className="curriculum-editor__header">
        <div>
          <h2 id="curriculum-heading">Course curriculum</h2>
          <p>Organise sections, lessons, videos and learning resources.</p>
        </div>
        {editable && !loadError && (
          <button
            className="curriculum-button curriculum-button--primary"
            disabled={busy}
            onClick={() => {
              setError('');
              setNotice('');
              setShowSectionForm(true);
              setEditingSectionId('');
              setSectionDraft(emptySection);
            }}
            type="button"
          >
            Add section
          </button>
        )}
      </div>

      {courseStatus === 'published' && (
        <p className="curriculum-editor__notice" role="note">
          This course is published. Close it before editing its curriculum.
        </p>
      )}
      {loadError && (
        <div className="curriculum-editor__error" role="alert">
          <p>{loadError}</p>
          <button
            className="curriculum-button"
            onClick={fetchCurriculum}
            type="button"
          >
            Retry
          </button>
        </div>
      )}
      {error && <p className="curriculum-editor__error" role="alert">{error}</p>}
      {notice && <p className="curriculum-editor__success" role="status">{notice}</p>}

      {!loadError && (
        <>
          {curriculum.length === 0 && !showSectionForm && (
            <p className="curriculum-editor__empty">
              No sections yet. Add a section to start building this curriculum.
            </p>
          )}

          {showSectionForm && editable && (
            <form className="curriculum-form" onSubmit={saveSection}>
              <h3>{editingSectionId ? 'Edit section' : 'New section'}</h3>
              <label>
                Section title
                <input
                  maxLength={160}
                  onChange={(event) => setSectionDraft((current) => ({
                    ...current,
                    title: event.target.value
                  }))}
                  required
                  value={sectionDraft.title}
                />
              </label>
              <label>
                Section description
                <textarea
                  maxLength={2000}
                  onChange={(event) => setSectionDraft((current) => ({
                    ...current,
                    description: event.target.value
                  }))}
                  rows={2}
                  value={sectionDraft.description}
                />
              </label>
              <div className="curriculum-editor__actions">
                <button className="curriculum-button curriculum-button--primary" disabled={busy} type="submit">
                  {busy ? 'Saving…' : 'Save section'}
                </button>
                <button className="curriculum-button" disabled={busy} onClick={resetSectionForm} type="button">
                  Cancel
                </button>
              </div>
            </form>
          )}

          <ol className="curriculum-sections">
            {curriculum.map((section, sectionIndex) => (
              <li className="curriculum-section" data-section-id={section.id} key={section.id}>
                <details
                  className="curriculum-section__details"
                  onToggle={(event) => {
                    const isOpen = event.currentTarget.open;
                    setExpandedSections((current) => {
                      if (current.has(section.id) === isOpen) return current;
                      const next = new Set(current);
                      if (isOpen) next.add(section.id);
                      else next.delete(section.id);
                      return next;
                    });
                  }}
                  open={expandedSections.has(section.id)}
                >
                  <summary>
                    <span className="curriculum-section__title">{section.title}</span>
                    <span className="curriculum-section__count">
                      {(section.lessons || []).length} lessons
                    </span>
                  </summary>
                  {section.description && (
                    <p className="curriculum-section__description">{section.description}</p>
                  )}
                  <div className="curriculum-editor__actions curriculum-section__actions">
                    {editable && (
                      <>
                        <button
                          className="curriculum-button"
                          disabled={busy}
                          onClick={() => beginSectionEdit(section)}
                          type="button"
                        >
                          Edit section
                        </button>
                        <button
                          className="curriculum-button curriculum-button--danger"
                          disabled={busy}
                          onClick={() => removeSection(section)}
                          type="button"
                        >
                          Delete section
                        </button>
                        <button
                          aria-label="Move section up"
                          className="curriculum-button curriculum-button--icon"
                          disabled={busy || sectionIndex === 0}
                          onClick={() => moveSection(sectionIndex, -1)}
                          type="button"
                        >
                          ↑
                        </button>
                        <button
                          aria-label="Move section down"
                          className="curriculum-button curriculum-button--icon"
                          disabled={busy || sectionIndex === curriculum.length - 1}
                          onClick={() => moveSection(sectionIndex, 1)}
                          type="button"
                        >
                          ↓
                        </button>
                      </>
                    )}
                  </div>

                  {(section.lessons || []).length > 0 ? (
                    <ol className="curriculum-lessons">
                      {section.lessons.map((lesson, lessonIndex) => (
                        <li className="curriculum-lesson" data-lesson-id={lesson.id} key={lesson.id}>
                          <div className="curriculum-lesson__heading">
                            <strong>{lesson.title}</strong>
                            <span>Lesson {lessonIndex + 1}</span>
                          </div>
                          {lesson.description && <p>{lesson.description}</p>}
                          {lesson.videoUrl && (
                            <p>
                              <a href={lesson.videoUrl} rel="noreferrer" target="_blank">
                                Open video
                              </a>
                            </p>
                          )}
                          {(lesson.resources || []).length > 0 && (
                            <ul className="curriculum-resources">
                              {lesson.resources.map((resource, resourceIndex) => (
                                <li key={`${resource.url}-${resourceIndex}`}>
                                  <a href={resource.url} rel="noreferrer" target="_blank">
                                    {resource.title}
                                  </a>
                                </li>
                              ))}
                            </ul>
                          )}
                          {editable && (
                            <div className="curriculum-editor__actions">
                              <button
                                className="curriculum-button"
                                disabled={busy}
                                onClick={() => beginLessonEdit(section.id, lesson)}
                                type="button"
                              >
                                Edit lesson
                              </button>
                              <button
                                className="curriculum-button curriculum-button--danger"
                                disabled={busy}
                                onClick={() => removeLesson(section, lesson)}
                                type="button"
                              >
                                Delete lesson
                              </button>
                              <button
                                aria-label="Move lesson up"
                                className="curriculum-button curriculum-button--icon"
                                disabled={busy || lessonIndex === 0}
                                onClick={() => moveLesson(section, lessonIndex, -1)}
                                type="button"
                              >
                                ↑
                              </button>
                              <button
                                aria-label="Move lesson down"
                                className="curriculum-button curriculum-button--icon"
                                disabled={busy || lessonIndex === section.lessons.length - 1}
                                onClick={() => moveLesson(section, lessonIndex, 1)}
                                type="button"
                              >
                                ↓
                              </button>
                            </div>
                          )}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="curriculum-editor__empty curriculum-editor__empty--nested">
                      No lessons in this section yet.
                    </p>
                  )}

                  {editable && (
                    <button
                      className="curriculum-button curriculum-button--secondary"
                      disabled={busy}
                      onClick={() => beginLessonCreate(section.id)}
                      type="button"
                    >
                      Add lesson
                    </button>
                  )}

                  {lessonEditor?.sectionId === section.id && (
                    <form className="curriculum-form curriculum-form--lesson" onSubmit={saveLesson}>
                      <h3>{lessonEditor.lessonId ? 'Edit lesson' : 'New lesson'}</h3>
                      <label>
                        Lesson title
                        <input
                          maxLength={160}
                          onChange={(event) => setLessonDraft((current) => ({
                            ...current,
                            title: event.target.value
                          }))}
                          required
                          value={lessonDraft.title}
                        />
                      </label>
                      <label>
                        Lesson description
                        <textarea
                          maxLength={2000}
                          onChange={(event) => setLessonDraft((current) => ({
                            ...current,
                            description: event.target.value
                          }))}
                          rows={3}
                          value={lessonDraft.description}
                        />
                      </label>
                      <label>
                        Video URL (HTTPS)
                        <input
                          maxLength={2048}
                          onChange={(event) => setLessonDraft((current) => ({
                            ...current,
                            videoUrl: event.target.value
                          }))}
                          placeholder="https://example.com/video"
                          type="url"
                          value={lessonDraft.videoUrl}
                        />
                      </label>

                      <fieldset className="curriculum-resources-editor">
                        <legend>Learning resources</legend>
                        {lessonDraft.resources.map((resource, index) => (
                          <div className="curriculum-resource-row" key={index}>
                            <label>
                              Resource title
                              <input
                                maxLength={160}
                                onChange={(event) => updateResource(index, 'title', event.target.value)}
                                value={resource.title}
                              />
                            </label>
                            <label>
                              Resource URL (HTTPS)
                              <input
                                maxLength={2048}
                                onChange={(event) => updateResource(index, 'url', event.target.value)}
                                placeholder="https://example.com/resource"
                                type="url"
                                value={resource.url}
                              />
                            </label>
                            <button
                              className="curriculum-button curriculum-button--danger"
                              disabled={busy}
                              onClick={() => setLessonDraft((current) => ({
                                ...current,
                                resources: current.resources.filter((_item, itemIndex) => itemIndex !== index)
                              }))}
                              type="button"
                            >
                              Remove resource
                            </button>
                          </div>
                        ))}
                        <button
                          className="curriculum-button"
                          disabled={busy || lessonDraft.resources.length >= 10}
                          onClick={() => setLessonDraft((current) => ({
                            ...current,
                            resources: [...current.resources, { title: '', url: '' }]
                          }))}
                          type="button"
                        >
                          Add resource
                        </button>
                      </fieldset>

                      <div className="curriculum-editor__actions">
                        <button className="curriculum-button curriculum-button--primary" disabled={busy} type="submit">
                          {busy ? 'Saving…' : 'Save lesson'}
                        </button>
                        <button className="curriculum-button" disabled={busy} onClick={resetLessonForm} type="button">
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </details>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
};

export default CurriculumEditor;
