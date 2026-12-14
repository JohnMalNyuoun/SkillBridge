import { createElement, useEffect, useState } from 'react';
import {
  getCourseMediaDownload,
  submitCourseAssessment
} from '../services/courseService';
import './LearningContentBlock.css';

const isSafeHttpsLink = (href) => {
  if (typeof href !== 'string') return false;
  try {
    const parsed = new URL(href);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
};

const renderTextNode = (node, key) => {
  if (!node) return null;
  const children = (Array.isArray(node.content) ? node.content : [])
    .map((child, index) => renderTextNode(child, `${key}-${index}`));
  if (node.type === 'text') {
    if (typeof node.text !== 'string') return null;
    return (Array.isArray(node.marks) ? node.marks : []).reduce((value, mark, index) => {
      if (!mark || typeof mark !== 'object') return value;
      const markTypes = {
        bold: 'strong',
        italic: 'em',
        underline: 'u',
        strike: 's',
        code: 'code',
        highlight: 'mark'
      };
      if (mark.type === 'link') {
        if (!isSafeHttpsLink(mark.attrs?.href)) return value;
        return createElement('a', {
          href: mark.attrs.href,
          key: `${key}-mark-${index}`,
          rel: 'noreferrer',
          target: '_blank'
        }, value);
      }
      return markTypes[mark.type]
        ? createElement(markTypes[mark.type], { key: `${key}-mark-${index}` }, value)
        : value;
    }, node.text);
  }
  if (node.type === 'hardBreak') return createElement('br', { key });
  if (node.type === 'horizontalRule') return createElement('hr', { key });

  const nodeTypes = {
    doc: 'div',
    paragraph: 'p',
    heading: `h${node.attrs?.level || 2}`,
    bulletList: 'ul',
    orderedList: 'ol',
    listItem: 'li',
    blockquote: 'blockquote',
    codeBlock: 'pre',
    table: 'table',
    tableRow: 'tr',
    tableHeader: 'th',
    tableCell: 'td'
  };
  const headingLevel = Number.isInteger(node.attrs?.level)
    ? Math.max(1, Math.min(6, node.attrs.level))
    : 2;
  const tag = node.type === 'heading'
    ? `h${headingLevel}`
    : (nodeTypes[node.type] || 'div');
  if (node.type === 'codeBlock') {
    return createElement(tag, { key }, createElement('code', null, children));
  }
  return createElement(tag, { key }, children);
};

const MediaContent = ({ block, courseId }) => {
  const [mediaUrl, setMediaUrl] = useState('');
  const [error, setError] = useState('');
  const { content } = block;

  useEffect(() => {
    if (!content.assetKey) return undefined;
    let active = true;
    getCourseMediaDownload(courseId, content.assetKey)
      .then((response) => {
        if (active) setMediaUrl(response?.data?.url || '');
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.message || 'Media could not be loaded.');
      });
    return () => {
      active = false;
    };
  }, [content.assetKey, courseId]);

  const source = mediaUrl || content.url;
  if (error) return <p className="learning-block__error" role="alert">{error}</p>;
  if (!source) return <p className="learning-block__empty">No media is attached to this block.</p>;

  if (block.type === 'image') {
    return (
      <figure className="learning-block__image">
        <img alt={content.altText || content.title || ''} src={source} />
        {content.caption && <figcaption>{content.caption}</figcaption>}
      </figure>
    );
  }
  if (block.type === 'video' && (content.mimeType?.startsWith('video/') || /\.(mp4|webm)(\?.*)?$/i.test(source))) {
    return (
      <video className="learning-block__video" controls preload="metadata" src={source}>
        Your browser does not support video playback.
      </video>
    );
  }
  if (block.type === 'video') {
    return <a href={source} rel="noreferrer" target="_blank">{content.title || 'Open video'}</a>;
  }
  return (
    <a href={source} rel="noreferrer" target="_blank">
      {content.downloadAllowed === false ? 'Open resource' : (content.title || content.fileName || 'Download resource')}
    </a>
  );
};

const AssessmentContent = ({ block, courseId, lessonId, submission, onSubmitted }) => {
  const [answers, setAnswers] = useState({});
  const [writtenAnswer, setWrittenAnswer] = useState('');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const updateAnswer = (questionId, answer) => {
    setAnswers((current) => ({ ...current, [questionId]: answer }));
  };

  const saveDraft = async () => {
    setBusy(true);
    setError('');
    try {
      await submitCourseAssessment(
        courseId,
        lessonId,
        block.id,
        [],
        { writtenAnswer, comment, submit: false }
      );
    } catch (err) {
      setError(err?.response?.data?.message || 'Submission draft could not be saved.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!window.confirm('Submit this assessment now? You may not be able to edit it afterward.')) return;
    setBusy(true);
    setError('');
    try {
      const response = await submitCourseAssessment(
        courseId,
        lessonId,
        block.id,
        (block.content.kind === 'assignment' ? [] : block.content.questions).map((question) => ({
          questionId: question.id,
          answer: answers[question.id] || ''
        })),
        { writtenAnswer, comment, submit: true }
      );
      onSubmitted({
        ...response.data,
        lessonId,
        blockId: block.id
      });
    } catch (err) {
      setError(err?.response?.data?.message || 'Assessment submission could not be saved.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="learning-block__assessment">
      <h3>{block.content.title || 'Assessment'}</h3>
      {block.content.instructions && <p>{block.content.instructions}</p>}
      {block.content.kind === 'assignment' && (
        <dl className="learning-assignment-details">
          <div><dt>Maximum marks</dt><dd>{block.content.maxMarks || 100}</dd></div>
          {block.content.dueDate && (
            <div><dt>Due date</dt><dd>{new Date(block.content.dueDate).toLocaleString()}</dd></div>
          )}
          {block.content.allowedFormats?.length > 0 && (
            <div><dt>Accepted formats</dt><dd>{block.content.allowedFormats.join(', ')}</dd></div>
          )}
        </dl>
      )}
      {submission ? (
        <p className="learning-block__submission" role="status">
          Submission {submission.status === 'submitted' ? 'Submitted' : submission.status}
          {submission.score !== null && submission.score !== undefined ? ` - Score: ${submission.score}%` : ''}
          {submission.feedback ? ` - ${submission.feedback}` : ''}
        </p>
      ) : (
        <form onSubmit={handleSubmit}>
          {block.content.kind === 'assignment' && (
            <>
              <label>
                Written answer
                <textarea
                  maxLength={50000}
                  onChange={(event) => setWrittenAnswer(event.target.value)}
                    required
                  rows={8}
                  value={writtenAnswer}
                />
              </label>
              <label>
                Student comment
                <textarea
                  maxLength={10000}
                  onChange={(event) => setComment(event.target.value)}
                  rows={3}
                  value={comment}
                />
              </label>
            </>
          )}
          {(block.content.kind === 'assignment' ? [] : (block.content.questions || [])).map((question, index) => (
            <fieldset className="learning-block__question" key={question.id}>
              <legend>{index + 1}. {question.prompt}</legend>
              {question.type === 'multiple_choice' && (question.options || []).map((option, optionIndex) => (
                <label key={`${question.id}-${optionIndex}`}>
                  <input
                    checked={answers[question.id] === option}
                    name={question.id}
                    onChange={() => updateAnswer(question.id, option)}
                    required
                    type="radio"
                    value={option}
                  />
                  {option}
                </label>
              ))}
              {question.type === 'multiple_select' && (question.options || []).map((option, optionIndex) => (
                <label key={`${question.id}-${optionIndex}`}>
                  <input
                    checked={(answers[question.id] || []).includes(option)}
                    name={question.id}
                    onChange={(event) => {
                      const current = Array.isArray(answers[question.id]) ? answers[question.id] : [];
                      updateAnswer(
                        question.id,
                        event.target.checked
                          ? [...current, option]
                          : current.filter((item) => item !== option)
                      );
                    }}
                    type="checkbox"
                    value={option}
                  />
                  {option}
                </label>
              ))}
              {question.type === 'true_false' && ['true', 'false'].map((answer) => (
                <label key={answer}>
                  <input
                    checked={answers[question.id] === answer}
                    name={question.id}
                    onChange={() => updateAnswer(question.id, answer)}
                    required
                    type="radio"
                    value={answer}
                  />
                  {answer === 'true' ? 'True' : 'False'}
                </label>
              ))}
              {['short_answer', 'fill_blank', 'practical_assignment'].includes(question.type) && (
                <textarea
                  maxLength={10000}
                  onChange={(event) => updateAnswer(question.id, event.target.value)}
                  required
                  rows={4}
                  value={answers[question.id] || ''}
                />
              )}
            </fieldset>
          ))}
          {error && <p className="learning-block__error" role="alert">{error}</p>}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {block.content.kind === 'assignment' && (
              <button
                className="learning-button learning-button--secondary"
                disabled={busy}
                onClick={saveDraft}
                type="button"
              >
                {busy ? 'Saving...' : 'Save draft'}
              </button>
            )}
            <button className="learning-button" disabled={busy} type="submit">
              {busy ? 'Submitting...' : 'Submit assessment'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};

const LearningContentBlock = ({ block, courseId, lessonId, submissions, onSubmitted }) => {
  const content = block.content || {};
  const submission = (submissions || []).find((item) => (
    item.lessonId === lessonId && item.blockId === block.id
  ));

  return (
    <article className="learning-block">
      {block.type === 'text' && (
        <div className="learning-block__text">
          {content.document?.content?.map((node, index) => renderTextNode(node, `${block.id}-${index}`))}
        </div>
      )}
      {['video', 'document', 'image', 'downloadable_resource'].includes(block.type) && (
        <>
          {content.title && <h3>{content.title}</h3>}
          {content.description && <p>{content.description}</p>}
          <MediaContent block={block} courseId={courseId} />
        </>
      )}
      {block.type === 'external_resource' && (
        <>
          <h3>{content.title || 'External resource'}</h3>
          {content.description && <p>{content.description}</p>}
          {content.url && <a href={content.url} rel="noreferrer" target="_blank">Open resource</a>}
        </>
      )}
      {block.type === 'assessment' && (
        <AssessmentContent
          block={block}
          courseId={courseId}
          lessonId={lessonId}
          onSubmitted={onSubmitted}
          submission={submission}
        />
      )}
    </article>
  );
};

export default LearningContentBlock;
