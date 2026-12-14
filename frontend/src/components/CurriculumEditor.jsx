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
  moveCurriculumItem,
  updateCurriculumLesson,
  updateCurriculumSection,
  uploadCourseMedia
} from '../services/courseService';
import RichTextEditor from './RichTextEditor';
import './CurriculumEditor.css';

const emptySection = { title: '', description: '' };
const emptyLesson = {
  itemType: 'lesson',
  title: '',
  description: '',
  videoUrl: '',
  resources: [],
  contentBlocks: []
};

const curriculumItemLabels = {
  lesson: { label: 'Lesson', icon: '📖' },
  assignment: { label: 'Assignment', icon: '📝' },
  quiz: { label: 'Quiz', icon: '❓' },
  reading: { label: 'Reading material', icon: '📚' },
  video: { label: 'Video', icon: '▶' },
  resource: { label: 'Resource / document', icon: '📄' }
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
      description: '',
      learningObjectives: [],
      assignmentType: 'written',
      maxMarks: 100,
      passingMarks: 50,
      dueDate: '',
      attempts: 1,
      timeLimitMinutes: 60,
      lateSubmissionPolicy: 'not_allowed',
      allowedFormats: ['written_answer', 'pdf'],
      gradingMethod: 'manual',
      deliveryMode: 'online',
      audienceScope: 'course',
      rubric: [],
      questions: [{
        type: 'multiple_choice',
        prompt: 'Question 1',
        options: ['Option 1', 'Option 2'],
        correctAnswer: 'Option 1'
      }]
    }
  };
  if (type === 'assignment') {
    return {
      type: 'assessment',
      version: 1,
      content: {
        kind: 'assignment',
        title: '',
        instructions: '',
        description: '',
        learningObjectives: [],
        assignmentType: 'written',
        maxMarks: 100,
        passingMarks: 50,
        dueDate: '',
        attempts: 1,
        lateSubmissionPolicy: 'not_allowed',
        allowedFormats: ['written_answer', 'pdf'],
        gradingMethod: 'manual',
        deliveryMode: 'online',
        audienceScope: 'course',
        rubric: [],
        questions: [{
          type: 'practical_assignment',
          prompt: 'Assignment response',
          options: []
        }]
      }
    };
  }
  if (type === 'quiz') {
    return {
      ...createContentBlock('assessment'),
      content: { ...contentByType.assessment, kind: 'quiz' }
    };
  }
  if (type === 'reading') return { ...createContentBlock('text'), content: { ...contentByType.text, title: 'Reading material' } };
  if (type === 'resource') return createContentBlock('document');
  if (type === 'video') return createContentBlock('video');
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
  const [saveStatus, setSaveStatus] = useState('Saved');
  const [showSectionForm, setShowSectionForm] = useState(false);
  const [editingSectionId, setEditingSectionId] = useState('');
  const [sectionDraft, setSectionDraft] = useState(emptySection);
  const [lessonEditor, setLessonEditor] = useState(null);
  const [lessonDraft, setLessonDraft] = useState(emptyLesson);
  const [mediaBusyIndex, setMediaBusyIndex] = useState(-1);
  const [addContentForSection, setAddContentForSection] = useState('');
  const [addContentType, setAddContentType] = useState('lesson');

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
    setSaveStatus('Saving...');
    setError('');
    setNotice('');
    try {
      const response = await operation();
      const onSuccessNotice = onSuccess
        ? await onSuccess(response?.data)
        : null;
      setNotice(typeof onSuccessNotice === 'string' ? onSuccessNotice : successMessage);
      setSaveStatus('Saved');
    } catch (err) {
      setError(getErrorMessage(err));
      setSaveStatus('Save failed');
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

  const beginLessonCreate = (sectionId, itemType = 'lesson') => {
    setError('');
    setNotice('');
    setLessonEditor({ sectionId, lessonId: '' });
    setLessonDraft({
      ...emptyLesson,
      itemType,
      contentBlocks: ['assignment', 'quiz', 'reading', 'video', 'resource'].includes(itemType)
        ? [createContentBlock(itemType)]
        : []
    });
    setAddContentForSection('');
  };

  const beginLessonEdit = (sectionId, lesson) => {
    setError('');
    setNotice('');
    setLessonEditor({ sectionId, lessonId: lesson.id });
    setLessonDraft({
      itemType: lesson.itemType || 'lesson',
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
      itemType: lessonDraft.itemType || 'lesson',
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
        version: 1,
        ...(block.type === 'assessment' && block.content?.kind === 'assignment'
          ? {
            content: {
              ...block.content,
              title: lessonDraft.title.trim(),
              instructions: block.content.instructions?.trim() || lessonDraft.description.trim()
            }
          }
          : {})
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
    if (!window.confirm(`Delete "${lesson.title}" from this module?`)) return;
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

  const duplicateLesson = async (section, lesson) => {
    const duplicate = {
      itemType: lesson.itemType || 'lesson',
      title: `${lesson.title} (copy)`.slice(0, 160),
      description: lesson.description || '',
      videoUrl: lesson.videoUrl || '',
      resources: (lesson.resources || []).map((resource) => ({ ...resource })),
      contentBlocks: (lesson.contentBlocks || []).map((block) => ({
        ...block,
        id: undefined,
        content: Array.isArray(block.content?.questions)
          ? {
            ...block.content,
            questions: block.content.questions.map((question) => ({ ...question, id: undefined }))
          }
          : { ...block.content }
      }))
    };
    await performMutation(
      () => createCurriculumLesson(courseId, section.id, duplicate),
      'Curriculum item duplicated.',
      (createdItem) => {
        if (isRecord(createdItem)) {
          setCurriculum((current) => current.map((item) => (
            item.id === section.id
              ? { ...item, lessons: [...item.lessons, createdItem] }
              : item
          )));
        }
      }
    );
  };

  const moveItemToSection = async (item, destinationId) => {
    const destination = curriculum.find((section) => section.id === destinationId);
    if (!destination) return;
    await performMutation(
      () => moveCurriculumItem(courseId, item.id, destinationId, destination.lessons.length),
      'Curriculum item moved.',
      () => setCurriculum((current) => {
        const source = current.find((section) => section.lessons.some((lesson) => lesson.id === item.id));
        if (!source) return current;
        const moved = source.lessons.find((lesson) => lesson.id === item.id);
        return current.map((section) => {
          if (section.id === source.id) {
            return { ...section, lessons: section.lessons.filter((lesson) => lesson.id !== item.id).map((lesson, order) => ({ ...lesson, order })) };
          }
          if (section.id === destinationId) {
            return { ...section, lessons: [...section.lessons, moved].map((lesson, order) => ({ ...lesson, order })) };
          }
          return section;
        });
      })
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
      <section
        aria-busy="true"
        aria-labelledby="curriculum-heading"
        className="curriculum-editor curriculum-editor--loading"
      >
        <div className="curriculum-editor__header">
          <div className="curriculum-skeleton__intro">
            <h2 id="curriculum-heading">Course curriculum</h2>
            <span className="curriculum-skeleton__shape curriculum-skeleton__shape--description" />
            <span className="curriculum-skeleton__shape curriculum-skeleton__shape--status" />
          </div>
          <span className="curriculum-skeleton__shape curriculum-skeleton__shape--header-button" />
        </div>
        <p className="curriculum-skeleton__status" role="status">Loading course content…</p>
        <div aria-hidden="true" className="curriculum-skeleton__sections">
          {[3, 2].map((lessonCount, sectionIndex) => (
            <div className="curriculum-skeleton__section" key={sectionIndex}>
              <div className="curriculum-skeleton__section-heading">
                <span className="curriculum-skeleton__shape curriculum-skeleton__shape--section-title" />
                <span className="curriculum-skeleton__shape curriculum-skeleton__shape--count" />
              </div>
              <div className="curriculum-skeleton__actions">
                <span className="curriculum-skeleton__shape curriculum-skeleton__shape--button" />
                <span className="curriculum-skeleton__shape curriculum-skeleton__shape--button" />
                <span className="curriculum-skeleton__shape curriculum-skeleton__shape--icon-button" />
              </div>
              <div className="curriculum-skeleton__lessons">
                {Array.from({ length: lessonCount }, (_value, lessonIndex) => (
                  <div className="curriculum-skeleton__lesson" key={lessonIndex}>
                    <span className="curriculum-skeleton__shape curriculum-skeleton__shape--icon" />
                    <span
                      className={`curriculum-skeleton__shape curriculum-skeleton__shape--lesson-title curriculum-skeleton__shape--lesson-title-${lessonIndex + 1}`}
                    />
                    <span className="curriculum-skeleton__shape curriculum-skeleton__shape--item-type" />
                  </div>
                ))}
              </div>
              <span className="curriculum-skeleton__shape curriculum-skeleton__shape--add-content" />
            </div>
          ))}
        </div>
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
          <p role="status" style={{ marginTop: '4px', fontWeight: 700 }}>
            {saveStatus}
          </p>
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
                      {(section.lessons || []).length} content item(s)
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
                            <strong>
                              <span aria-hidden="true">{curriculumItemLabels[lesson.itemType || 'lesson']?.icon || '📖'}</span>
                              {' '}{lesson.title}
                            </strong>
                            <span>{curriculumItemLabels[lesson.itemType || 'lesson']?.label || 'Lesson'} · {lessonIndex + 1}</span>
                          </div>
                          {lesson.description && <p>{lesson.description}</p>}
                          {(lesson.contentBlocks || [])
                            .filter((block) => block.type === 'assessment')
                            .map((block) => (
                              <p className="curriculum-section__description" key={block.id}>
                                {block.content.kind === 'assignment' ? 'Assignment' : 'Quiz'}
                                {' · Maximum marks: '}{block.content.maxMarks || 100}
                                {block.content.allowedFormats?.length
                                  ? ` · Submission: ${block.content.allowedFormats.join(', ')}`
                                  : ''}
                                {block.content.dueDate
                                  ? ` · Due ${new Date(block.content.dueDate).toLocaleString()}`
                                  : ''}
                              </p>
                            ))}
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
                          <details className="curriculum-item-preview">
                            <summary>Preview item</summary>
                            <strong>{lesson.title}</strong>
                            {lesson.description && <p>{lesson.description}</p>}
                            {(lesson.contentBlocks || []).map((block) => (
                              <div key={block.id}>
                                {block.type === 'text' && (
                                  <p>{block.content.title || 'Reading content'}</p>
                                )}
                                {block.type === 'assessment' && (
                                  <p>
                                    {block.content.instructions || 'No assignment instructions added yet.'}
                                    {block.content.maxMarks ? ` · ${block.content.maxMarks} marks` : ''}
                                  </p>
                                )}
                                {['video', 'document', 'external_resource', 'downloadable_resource'].includes(block.type)
                                  && <p>{block.content.title || block.type.replaceAll('_', ' ')}</p>}
                              </div>
                            ))}
                          </details>
                          {editable && (
                            <div className="curriculum-editor__actions">
                              <button
                                className="curriculum-button"
                                disabled={busy}
                                onClick={() => beginLessonEdit(section.id, lesson)}
                                type="button"
                              >
                                Edit {curriculumItemLabels[lesson.itemType || 'lesson']?.label.toLowerCase() || 'lesson'}
                              </button>
                              <button
                                className="curriculum-button"
                                disabled={busy}
                                onClick={() => duplicateLesson(section, lesson)}
                                type="button"
                              >
                                Duplicate
                              </button>
                              <button
                                className="curriculum-button curriculum-button--danger"
                                disabled={busy}
                                onClick={() => removeLesson(section, lesson)}
                                type="button"
                              >
                                Delete item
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
                              {curriculum.length > 1 && (
                                <label>
                                  Move to module
                                  <select
                                    defaultValue=""
                                    disabled={busy}
                                    key={`${lesson.id}-${curriculum.length}`}
                                    onChange={(event) => {
                                      if (event.target.value) void moveItemToSection(lesson, event.target.value);
                                    }}
                                  >
                                    <option value="">Select module</option>
                                    {curriculum
                                      .filter((target) => target.id !== section.id)
                                      .map((target) => (
                                        <option key={target.id} value={target.id}>{target.title}</option>
                                      ))}
                                  </select>
                                </label>
                              )}
                            </div>
                          )}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="curriculum-editor__empty curriculum-editor__empty--nested">
                      No content items in this module yet.
                    </p>
                  )}

                  {editable && (
                    <div className="curriculum-editor__actions">
                      <button
                        className="curriculum-button curriculum-button--secondary"
                        disabled={busy}
                        onClick={() => {
                          setAddContentForSection((current) => current === section.id ? '' : section.id);
                          setAddContentType('lesson');
                        }}
                        type="button"
                      >
                        + Add Content
                      </button>
                      {addContentForSection === section.id && (
                        <>
                          <select
                            aria-label={`Content type for ${section.title}`}
                            onChange={(event) => {
                              setAddContentType(event.target.value);
                              beginLessonCreate(section.id, event.target.value);
                            }}
                            value={addContentType}
                          >
                            <option value="lesson">Lesson</option>
                            <option value="assignment">Assignment</option>
                            <option value="quiz">Quiz</option>
                            <option value="reading">Reading Material</option>
                            <option value="video">Video</option>
                            <option value="resource">Resource / Document</option>
                          </select>
                        </>
                      )}
                    </div>
                  )}

                  {lessonEditor?.sectionId === section.id && (
                    <form className="curriculum-form curriculum-form--lesson" onSubmit={saveLesson}>
                      <h3>
                        {lessonEditor.lessonId ? 'Edit' : 'New'}
                        {' '}{curriculumItemLabels[lessonDraft.itemType || 'lesson']?.label || 'Lesson'}
                      </h3>
                      <label>
                        {curriculumItemLabels[lessonDraft.itemType || 'lesson']?.label || 'Lesson'} title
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
                        {lessonDraft.itemType === 'assignment' ? 'Description' : 'Content description'}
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
                                      {content.kind === 'assignment' && (
                                        <>
                                          <label>
                                            Description
                                            <textarea
                                              maxLength={5000}
                                              onChange={(event) => updateContentBlock(index, (current) => ({
                                                ...current,
                                                description: event.target.value
                                              }))}
                                              rows={3}
                                              value={content.description || ''}
                                            />
                                          </label>
                                          <label>
                                            Learning objectives (one per line)
                                            <textarea
                                              maxLength={5000}
                                              onChange={(event) => updateContentBlock(index, (current) => ({
                                                ...current,
                                                learningObjectives: event.target.value
                                                  .split('\n')
                                                  .map((objective) => objective.trim())
                                                  .filter(Boolean)
                                              }))}
                                              rows={3}
                                              value={(content.learningObjectives || []).join('\n')}
                                            />
                                          </label>
                                        </>
                                      )}
                                      {content.kind === 'assignment' && (
                                        <>
                                          <label>
                                            Assignment type
                                            <select
                                              onChange={(event) => updateContentBlock(index, (current) => ({
                                                ...current,
                                                assignmentType: event.target.value
                                              }))}
                                              value={content.assignmentType || 'written'}
                                            >
                                              <option value="written">Written assignment</option>
                                              <option value="essay">Essay</option>
                                              <option value="research">Research</option>
                                              <option value="practical">Practical project</option>
                                              <option value="file">File-based submission</option>
                                              <option value="case_study">Case study</option>
                                              <option value="group">Group assignment</option>
                                              <option value="presentation">Presentation</option>
                                              <option value="fieldwork">Fieldwork</option>
                                              <option value="physical">Physical classroom assessment</option>
                                            </select>
                                          </label>
                                          <div className="curriculum-editor__actions">
                                            <label>
                                              Maximum marks
                                              <input
                                                min="1"
                                                max="100000"
                                                onChange={(event) => updateContentBlock(index, (current) => ({
                                                  ...current,
                                                  maxMarks: Number(event.target.value)
                                                }))}
                                                type="number"
                                                value={content.maxMarks ?? 100}
                                              />
                                            </label>
                                            <label>
                                              Passing marks
                                              <input
                                                min="0"
                                                max={content.maxMarks ?? 100}
                                                onChange={(event) => updateContentBlock(index, (current) => ({
                                                  ...current,
                                                  passingMarks: Number(event.target.value)
                                                }))}
                                                type="number"
                                                value={content.passingMarks ?? 50}
                                              />
                                            </label>
                                            <label>
                                              Submission deadline
                                              <input
                                                onChange={(event) => updateContentBlock(index, (current) => ({
                                                  ...current,
                                                  dueDate: event.target.value
                                                }))}
                                                type="datetime-local"
                                                value={content.dueDate || ''}
                                              />
                                            </label>
                                            <label>
                                              Attempts
                                              <input
                                                min="1"
                                                max="20"
                                                onChange={(event) => updateContentBlock(index, (current) => ({
                                                  ...current,
                                                  attempts: Number(event.target.value)
                                                }))}
                                                type="number"
                                                value={content.attempts ?? 1}
                                              />
                                            </label>
                                          </div>
                                          <label>
                                            Allowed submissions
                                            <select
                                              multiple
                                              onChange={(event) => updateContentBlock(index, (current) => ({
                                                ...current,
                                                allowedFormats: Array.from(event.target.selectedOptions, (option) => option.value)
                                              }))}
                                              value={content.allowedFormats || ['written_answer', 'pdf']}
                                            >
                                              <option value="written_answer">Written answer</option>
                                              <option value="pdf">PDF</option>
                                              <option value="doc">Word document</option>
                                              <option value="ppt">PowerPoint</option>
                                              <option value="image">Image</option>
                                              <option value="video">Video</option>
                                            </select>
                                          </label>
                                          <label>
                                            Late submission policy
                                            <select
                                              onChange={(event) => updateContentBlock(index, (current) => ({
                                                ...current,
                                                lateSubmissionPolicy: event.target.value
                                              }))}
                                              value={content.lateSubmissionPolicy || 'not_allowed'}
                                            >
                                              <option value="not_allowed">Not allowed</option>
                                              <option value="allowed_no_penalty">Allowed without penalty</option>
                                              <option value="allowed_with_penalty">Allowed with penalty</option>
                                            </select>
                                          </label>
                                          <label>
                                            Grading method
                                            <select
                                              onChange={(event) => updateContentBlock(index, (current) => ({
                                                ...current,
                                                gradingMethod: event.target.value
                                              }))}
                                              value={content.gradingMethod || 'manual'}
                                            >
                                              <option value="manual">Instructor grading</option>
                                              <option value="automatic">Automatic</option>
                                              <option value="mixed">Automatic and instructor review</option>
                                            </select>
                                          </label>
                                          <label>
                                            Delivery mode
                                            <select
                                              onChange={(event) => updateContentBlock(index, (current) => ({
                                                ...current,
                                                deliveryMode: event.target.value
                                              }))}
                                              value={content.deliveryMode || 'online'}
                                            >
                                              <option value="online">Online</option>
                                              <option value="in_person">Physical</option>
                                              <option value="hybrid">Hybrid</option>
                                            </select>
                                          </label>
                                          <label>
                                            Applies to
                                            <select
                                              onChange={(event) => updateContentBlock(index, (current) => ({
                                                ...current,
                                                audienceScope: event.target.value,
                                                ...(event.target.value === 'course' ? { cohortId: '', classId: '' } : {})
                                              }))}
                                              value={content.audienceScope || 'course'}
                                            >
                                              <option value="course">All course learners</option>
                                              <option value="cohort">Specific cohort</option>
                                              <option value="class">Specific class</option>
                                            </select>
                                          </label>
                                          {content.audienceScope && content.audienceScope !== 'course' && (
                                            <label>
                                              {content.audienceScope === 'cohort' ? 'Cohort ID' : 'Class ID'}
                                              <input
                                                maxLength={64}
                                                onChange={(event) => updateContentBlock(index, (current) => ({
                                                  ...current,
                                                  [content.audienceScope === 'cohort' ? 'cohortId' : 'classId']: event.target.value
                                                }))}
                                                value={content.audienceScope === 'cohort' ? (content.cohortId || '') : (content.classId || '')}
                                              />
                                            </label>
                                          )}
                                          <label>
                                            Assigned instructor ID (optional)
                                            <input
                                              maxLength={64}
                                              onChange={(event) => updateContentBlock(index, (current) => ({
                                                ...current,
                                                assignedInstructor: event.target.value
                                              }))}
                                              value={content.assignedInstructor || ''}
                                            />
                                          </label>
                                          <label>
                                            Grading rubric
                                            <textarea
                                              maxLength={10000}
                                              onChange={(event) => updateContentBlock(index, (current) => ({
                                                ...current,
                                                rubric: event.target.value
                                                  .split('\n')
                                                  .map((line) => line.trim())
                                                  .filter(Boolean)
                                                  .map((line) => {
                                                    const [title, maximumMarks] = line.split('|');
                                                    return {
                                                      title: (title || 'Criterion').trim(),
                                                      maximumMarks: Number(maximumMarks) || 0
                                                    };
                                                  })
                                              }))}
                                              placeholder={'Understanding the problem | 25\nResearch and evidence | 25'}
                                              rows={4}
                                              value={(content.rubric || [])
                                                .map((criterion) => `${criterion.title || ''}|${criterion.maximumMarks || 0}`)
                                                .join('\n')}
                                            />
                                          </label>
                                        </>
                                      )}
                                      {(content.questions || [])
                                        .filter(() => content.kind !== 'assignment')
                                        .map((question, questionIndex) => (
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
                                              <option value="multiple_select">Multiple select</option>
                                              <option value="true_false">True or false</option>
                                              <option value="short_answer">Short answer</option>
                                              <option value="fill_blank">Fill in the blank</option>
                                              <option value="practical_assignment">Practical assignment</option>
                                            </select>
                                          </label>
                                          {['multiple_choice', 'multiple_select'].includes(question.type) && (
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
                                      {content.kind !== 'assignment' && <button
                                        className="curriculum-button"
                                        onClick={() => updateContentBlock(index, (current) => ({
                                          ...current,
                                          questions: [...(current.questions || []), {
                                            type: 'multiple_choice',
                                            prompt: `Question ${(current.questions || []).length + 1}`,
                                            options: ['Option 1', 'Option 2'],
                                            correctAnswer: 'Option 1'
                                          }]
                                        }))}
                                        type="button"
                                      >
                                        Add question
                                      </button>}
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
