import { useCallback, useEffect, useState } from 'react';
import {
  createCurriculumLesson,
  createCurriculumSection,
  deleteCurriculumLesson,
  deleteCurriculumSection,
  getCourseCurriculum,
  reorderCurriculumLessons,
  reorderCurriculumSections,
  deleteCourseMedia,
  updateCurriculumLesson,
  updateCurriculumSection,
  uploadCourseMedia
} from '../services/courseService';
import RichTextEditor from './RichTextEditor';
import './CurriculumEditor.css';

const emptySection = { title: '', description: '' };
const emptyLesson = {
  title: '',
  description: '',
  videoUrl: '',
  resources: [],
  contentBlocks: []
};

const createContentBlock = (type) => {
  const contentByType = {
    text: { document: { type: 'doc', content: [{ type: 'paragraph' }] } },
    video: { title: '', description: '', transcript: '', url: '' },
    document: { title: '', description: '', url: '', downloadAllowed: true },
    image: { title: '', altText: '', caption: '', url: '' },
    downloadable_resource: { title: '', description: '', url: '', downloadAllowed: true },
    external_resource: { title: '', description: '', url: '' },
    assessment: {
      kind: 'quiz',
      title: '',
      instructions: '',
      questions: [{
        type: 'multiple_choice',
        prompt: '',
        options: ['', ''],
        correctAnswer: ''
      }]
    }
  };
  return { type, version: 1, content: contentByType[type] };
};

const getErrorMessage = (err) => (
  err?.response?.data?.message || err?.message || 'Curriculum could not be updated.'
);

const isRecord = (value) => value && typeof value === 'object' && !Array.isArray(value);

const getLessonAssetKeys = (lesson) => new Set((lesson?.contentBlocks || [])
  .map((block) => block.content?.assetKey)
  .filter(Boolean));

const getCurriculumAssetKeys = (sections, keepLesson = () => true) => new Set(
  sections.flatMap((section) => (section.lessons || [])
    .filter((lesson) => keepLesson(lesson, section))
    .flatMap((lesson) => [...getLessonAssetKeys(lesson)]))
);

const deleteUnreferencedMedia = async (courseId, assetKeys) => {
  const results = await Promise.allSettled(
    [...assetKeys].map((assetKey) => deleteCourseMedia(courseId, assetKey))
  );
  const failures = results.filter((result) => result.status === 'rejected');
  if (failures.length === 0) return null;
  const details = failures[0].reason?.response?.data?.message
    || failures[0].reason?.message
    || 'Retry the media cleanup later.';
  return `${failures.length} removed media asset(s) could not be deleted from storage: ${details}`;
};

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
  const [mediaBusyIndex, setMediaBusyIndex] = useState(-1);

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
      const onSuccessNotice = onSuccess
        ? await onSuccess(response?.data)
        : null;
      setNotice(typeof onSuccessNotice === 'string' ? onSuccessNotice : successMessage);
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
    const removedAssets = getLessonAssetKeys({
      contentBlocks: section.lessons.flatMap((lesson) => lesson.contentBlocks || [])
    });
    const retainedAssets = getCurriculumAssetKeys(
      curriculum,
      (lesson, currentSection) => currentSection.id !== section.id
    );
    await performMutation(
      () => deleteCurriculumSection(courseId, section.id),
      'Section deleted.',
      async () => {
        setCurriculum((current) => current.filter((item) => item.id !== section.id));
        setExpandedSections((current) => {
          const next = new Set(current);
          next.delete(section.id);
          return next;
        });
        if (editingSectionId === section.id) resetSectionForm();
        if (lessonEditor?.sectionId === section.id) setLessonEditor(null);
        const orphanedAssets = [...removedAssets].filter((assetKey) => !retainedAssets.has(assetKey));
        const cleanupWarning = await deleteUnreferencedMedia(courseId, orphanedAssets);
        return cleanupWarning ? `Section deleted, but ${cleanupWarning}` : null;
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
        : [],
      contentBlocks: Array.isArray(lesson.contentBlocks)
        ? lesson.contentBlocks.map((block) => ({
          ...block,
          content: { ...block.content }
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
        .filter((resource) => resource.title || resource.url),
      contentBlocks: lessonDraft.contentBlocks.map((block, order) => ({
        ...block,
        order,
        version: 1
      }))
    };
    const { sectionId, lessonId } = lessonEditor;

    if (lessonId) {
      const currentLesson = curriculum
        .find((section) => section.id === sectionId)
        ?.lessons.find((lesson) => lesson.id === lessonId);
      const previousAssets = getLessonAssetKeys(currentLesson);
      const nextAssets = new Set(payload.contentBlocks
        .map((block) => block.content?.assetKey)
        .filter(Boolean));
      const retainedAssets = getCurriculumAssetKeys(
        curriculum,
        (lesson, section) => section.id !== sectionId || lesson.id !== lessonId
      );
      await performMutation(
        () => updateCurriculumLesson(courseId, sectionId, lessonId, payload),
        'Lesson changes saved.',
        async (updatedLesson) => {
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
          const removedAssets = [...previousAssets].filter(
            (assetKey) => !nextAssets.has(assetKey) && !retainedAssets.has(assetKey)
          );
          const cleanupWarning = await deleteUnreferencedMedia(courseId, removedAssets);
          return cleanupWarning ? `Lesson saved, but ${cleanupWarning}` : null;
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
    const removedAssets = getLessonAssetKeys(lesson);
    const retainedAssets = getCurriculumAssetKeys(
      curriculum,
      (currentLesson, currentSection) => (
        currentSection.id !== section.id || currentLesson.id !== lesson.id
      )
    );
    await performMutation(
      () => deleteCurriculumLesson(courseId, section.id, lesson.id),
      'Lesson deleted.',
      async () => {
        setCurriculum((current) => current.map((item) => (
          item.id === section.id
            ? {
              ...item,
              lessons: item.lessons.filter((currentLesson) => currentLesson.id !== lesson.id)
            }
            : item
        )));
        if (lessonEditor?.lessonId === lesson.id) resetLessonForm();
        const orphanedAssets = [...removedAssets].filter((assetKey) => !retainedAssets.has(assetKey));
        const cleanupWarning = await deleteUnreferencedMedia(courseId, orphanedAssets);
        return cleanupWarning ? `Lesson deleted, but ${cleanupWarning}` : null;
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

  const updateContentBlock = (index, updater) => {
    setLessonDraft((current) => ({
      ...current,
      contentBlocks: current.contentBlocks.map((block, blockIndex) => (
        blockIndex === index
          ? { ...block, content: updater(block.content) }
          : block
      ))
    }));
  };

  const uploadBlockMedia = async (index, file) => {
    if (!file) return;
    setMediaBusyIndex(index);
    setError('');
    try {
      const asset = await uploadCourseMedia(courseId, file);
      updateContentBlock(index, (content) => ({
        ...content,
        assetKey: asset.assetKey,
        fileName: asset.fileName,
        mimeType: asset.mimeType,
        sizeBytes: asset.sizeBytes
      }));
      setNotice('Media uploaded and ready to save with this lesson.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setMediaBusyIndex(-1);
    }
  };

  const updateAssessmentQuestion = (blockIndex, questionIndex, field, value) => {
    updateContentBlock(blockIndex, (content) => ({
      ...content,
      questions: (content.questions || []).map((question, currentIndex) => (
        currentIndex === questionIndex
          ? { ...question, [field]: value }
          : question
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
                          Move up
                        </button>
                        <button
                          aria-label="Move section down"
                          className="curriculum-button curriculum-button--icon"
                          disabled={busy || sectionIndex === curriculum.length - 1}
                          onClick={() => moveSection(sectionIndex, 1)}
                          type="button"
                        >
                          Move down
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
                          {(lesson.contentBlocks || []).length > 0 && (
                            <p className="curriculum-section__description">
                              {lesson.contentBlocks.length} structured learning block(s)
                            </p>
                          )}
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
                                Move up
                              </button>
                              <button
                                aria-label="Move lesson down"
                                className="curriculum-button curriculum-button--icon"
                                disabled={busy || lessonIndex === section.lessons.length - 1}
                                onClick={() => moveLesson(section, lessonIndex, 1)}
                                type="button"
                              >
                                Move down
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

                      <fieldset className="curriculum-resources-editor">
                        <legend>Structured lesson content</legend>
                        <div className="curriculum-editor__actions">
                          {[
                            ['text', 'Add rich text'],
                            ['video', 'Add video'],
                            ['document', 'Add document'],
                            ['image', 'Add image'],
                            ['downloadable_resource', 'Add download'],
                            ['external_resource', 'Add external resource'],
                            ['assessment', 'Add assessment']
                          ].map(([type, label]) => (
                            <button
                              className="curriculum-button"
                              disabled={busy}
                              key={type}
                              onClick={() => setLessonDraft((current) => ({
                                ...current,
                                contentBlocks: [...current.contentBlocks, createContentBlock(type)]
                              }))}
                              type="button"
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        {lessonDraft.contentBlocks.map((block, index) => {
                          const content = block.content || {};
                          const isAssessment = block.type === 'assessment';
                          const isText = block.type === 'text';
                          const hasUpload = ['video', 'document', 'image', 'downloadable_resource']
                            .includes(block.type);
                          const fileAccept = block.type === 'video'
                            ? 'video/mp4,video/webm'
                            : (block.type === 'image'
                              ? 'image/jpeg,image/png,image/webp'
                              : 'application/pdf');
                          const label = block.type.replaceAll('_', ' ');

                          return (
                            <fieldset className="curriculum-content-block" key={block.id || `${block.type}-${index}`}>
                              <legend>{label}</legend>
                              <div className="curriculum-editor__actions">
                                <button
                                  aria-label={`Move ${label} block up`}
                                  className="curriculum-button"
                                  disabled={busy || index === 0}
                                  onClick={() => setLessonDraft((current) => {
                                    const next = [...current.contentBlocks];
                                    [next[index - 1], next[index]] = [next[index], next[index - 1]];
                                    return { ...current, contentBlocks: next };
                                  })}
                                  type="button"
                                >
                                  Move up
                                </button>
                                <button
                                  aria-label={`Move ${label} block down`}
                                  className="curriculum-button"
                                  disabled={busy || index === lessonDraft.contentBlocks.length - 1}
                                  onClick={() => setLessonDraft((current) => {
                                    const next = [...current.contentBlocks];
                                    [next[index], next[index + 1]] = [next[index + 1], next[index]];
                                    return { ...current, contentBlocks: next };
                                  })}
                                  type="button"
                                >
                                  Move down
                                </button>
                                <button
                                  className="curriculum-button curriculum-button--danger"
                                  disabled={busy}
                                  onClick={() => setLessonDraft((current) => ({
                                    ...current,
                                    contentBlocks: current.contentBlocks.filter((_item, currentIndex) => currentIndex !== index)
                                  }))}
                                  type="button"
                                >
                                  Remove block
                                </button>
                              </div>

                              {!isText && (
                                <label>
                                  {isAssessment ? 'Assessment title' : 'Block title'}
                                  <input
                                    maxLength={160}
                                    onChange={(event) => updateContentBlock(index, (current) => ({
                                      ...current,
                                      title: event.target.value
                                    }))}
                                    value={content.title || ''}
                                  />
                                </label>
                              )}

                              {isText && (
                                <label>
                                  Written content
                                  <RichTextEditor
                                    content={content.document}
                                    onChange={(document) => updateContentBlock(index, (current) => ({
                                      ...current,
                                      document
                                    }))}
                                  />
                                </label>
                              )}

                              {!isText && (
                                <>
                                  {block.type !== 'assessment' && (
                                    <label>
                                      Description
                                      <textarea
                                        maxLength={5000}
                                        onChange={(event) => updateContentBlock(index, (current) => ({
                                          ...current,
                                          description: event.target.value
                                        }))}
                                        rows={2}
                                        value={content.description || ''}
                                      />
                                    </label>
                                  )}
                                  {block.type === 'image' && (
                                    <>
                                      <label>
                                        Alternative text
                                        <input
                                          maxLength={500}
                                          onChange={(event) => updateContentBlock(index, (current) => ({
                                            ...current,
                                            altText: event.target.value
                                          }))}
                                          value={content.altText || ''}
                                        />
                                      </label>
                                      <label>
                                        Caption
                                        <input
                                          maxLength={1000}
                                          onChange={(event) => updateContentBlock(index, (current) => ({
                                            ...current,
                                            caption: event.target.value
                                          }))}
                                          value={content.caption || ''}
                                        />
                                      </label>
                                    </>
                                  )}
                                  {block.type === 'video' && (
                                    <label>
                                      Transcript
                                      <textarea
                                        maxLength={50000}
                                        onChange={(event) => updateContentBlock(index, (current) => ({
                                          ...current,
                                          transcript: event.target.value
                                        }))}
                                        rows={3}
                                        value={content.transcript || ''}
                                      />
                                    </label>
                                  )}
                                  {block.type === 'assessment' ? (
                                    <>
                                      <label>
                                        Assessment type
                                        <select
                                          onChange={(event) => updateContentBlock(index, (current) => ({
                                            ...current,
                                            kind: event.target.value
                                          }))}
                                          value={content.kind || 'quiz'}
                                        >
                                          <option value="quiz">Quiz</option>
                                          <option value="assignment">Assignment</option>
                                        </select>
                                      </label>
                                      <label>
                                        Instructions
                                        <textarea
                                          maxLength={20000}
                                          onChange={(event) => updateContentBlock(index, (current) => ({
                                            ...current,
                                            instructions: event.target.value
                                          }))}
                                          rows={3}
                                          value={content.instructions || ''}
                                        />
                                      </label>
                                      {(content.questions || []).map((question, questionIndex) => (
                                        <div className="curriculum-assessment-question" key={question.id || questionIndex}>
                                          <label>
                                            Question
                                            <textarea
                                              maxLength={4000}
                                              onChange={(event) => updateAssessmentQuestion(
                                                index,
                                                questionIndex,
                                                'prompt',
                                                event.target.value
                                              )}
                                              required
                                              rows={2}
                                              value={question.prompt || ''}
                                            />
                                          </label>
                                          <label>
                                            Response type
                                            <select
                                              onChange={(event) => updateAssessmentQuestion(
                                                index,
                                                questionIndex,
                                                'type',
                                                event.target.value
                                              )}
                                              value={question.type}
                                            >
                                              <option value="multiple_choice">Multiple choice</option>
                                              <option value="true_false">True or false</option>
                                              <option value="short_answer">Short answer</option>
                                              <option value="practical_assignment">Practical assignment</option>
                                            </select>
                                          </label>
                                          {question.type === 'multiple_choice' && (
                                            <div className="curriculum-assessment-options">
                                              <span>Answer options</span>
                                              {(question.options || []).map((option, optionIndex) => (
                                                <div className="curriculum-editor__actions" key={optionIndex}>
                                                  <input
                                                    aria-label={`Option ${optionIndex + 1}`}
                                                    maxLength={1000}
                                                    onChange={(event) => {
                                                      const options = [...(question.options || [])];
                                                      options[optionIndex] = event.target.value;
                                                      updateAssessmentQuestion(index, questionIndex, 'options', options);
                                                    }}
                                                    value={option}
                                                  />
                                                  <button
                                                    className="curriculum-button"
                                                    disabled={(question.options || []).length <= 2}
                                                    onClick={() => {
                                                      const options = question.options.filter((_item, itemIndex) => itemIndex !== optionIndex);
                                                      updateAssessmentQuestion(index, questionIndex, 'options', options);
                                                    }}
                                                    type="button"
                                                  >
                                                    Remove option
                                                  </button>
                                                </div>
                                              ))}
                                              <button
                                                className="curriculum-button"
                                                disabled={(question.options || []).length >= 100}
                                                onClick={() => updateAssessmentQuestion(
                                                  index,
                                                  questionIndex,
                                                  'options',
                                                  [...(question.options || []), '']
                                                )}
                                                type="button"
                                              >
                                                Add option
                                              </button>
                                              <label>
                                                Correct answer
                                                <select
                                                  onChange={(event) => updateAssessmentQuestion(
                                                    index,
                                                    questionIndex,
                                                    'correctAnswer',
                                                    event.target.value
                                                  )}
                                                  value={question.correctAnswer || ''}
                                                >
                                                  <option value="">Select correct answer</option>
                                                  {(question.options || []).map((option, optionIndex) => (
                                                    <option key={optionIndex} value={option}>{option || `Option ${optionIndex + 1}`}</option>
                                                  ))}
                                                </select>
                                              </label>
                                            </div>
                                          )}
                                          {question.type === 'true_false' && (
                                            <label>
                                              Correct answer
                                              <select
                                                onChange={(event) => updateAssessmentQuestion(
                                                  index,
                                                  questionIndex,
                                                  'correctAnswer',
                                                  event.target.value
                                                )}
                                                value={question.correctAnswer || ''}
                                              >
                                                <option value="">Select correct answer</option>
                                                <option value="true">True</option>
                                                <option value="false">False</option>
                                              </select>
                                            </label>
                                          )}
                                          {question.type === 'short_answer' && (
                                            <label>
                                              Expected answer (optional)
                                              <input
                                                maxLength={1000}
                                                onChange={(event) => updateAssessmentQuestion(
                                                  index,
                                                  questionIndex,
                                                  'correctAnswer',
                                                  event.target.value
                                                )}
                                                value={question.correctAnswer || ''}
                                              />
                                            </label>
                                          )}
                                          <button
                                            className="curriculum-button curriculum-button--danger"
                                            onClick={() => updateContentBlock(index, (current) => ({
                                              ...current,
                                              questions: current.questions.filter((_item, currentIndex) => currentIndex !== questionIndex)
                                            }))}
                                            type="button"
                                          >
                                            Remove question
                                          </button>
                                        </div>
                                      ))}
                                      <button
                                        className="curriculum-button"
                                        onClick={() => updateContentBlock(index, (current) => ({
                                          ...current,
                                          questions: [...(current.questions || []), {
                                            type: 'multiple_choice',
                                            prompt: '',
                                            options: ['', ''],
                                            correctAnswer: ''
                                          }]
                                        }))}
                                        type="button"
                                      >
                                        Add question
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <label>
                                        External HTTPS URL (optional)
                                        <input
                                          maxLength={2048}
                                          onChange={(event) => updateContentBlock(index, (current) => ({
                                            ...current,
                                            url: event.target.value
                                          }))}
                                          placeholder="https://example.com/resource"
                                          type="url"
                                          value={content.url || ''}
                                        />
                                      </label>
                                      {hasUpload && (
                                        <label>
                                          Upload file
                                          <input
                                            accept={fileAccept}
                                            disabled={busy || mediaBusyIndex === index}
                                            onChange={(event) => uploadBlockMedia(index, event.target.files?.[0])}
                                            type="file"
                                          />
                                        </label>
                                      )}
                                      {content.assetKey && (
                                        <p className="curriculum-editor__notice" role="status">
                                          Uploaded: {content.fileName} ({Math.ceil(content.sizeBytes / 1024)} KB)
                                        </p>
                                      )}
                                    </>
                                  )}
                                </>
                              )}
                            </fieldset>
                          );
                        })}
                      </fieldset>

                      <div className="curriculum-editor__actions">
                        <button className="curriculum-button curriculum-button--primary" disabled={busy || mediaBusyIndex >= 0} type="submit">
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
