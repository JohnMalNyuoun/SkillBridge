import { useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Underline from '@tiptap/extension-underline';
import Highlight from '@tiptap/extension-highlight';
import { Table } from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableHeader from '@tiptap/extension-table-header';
import TableCell from '@tiptap/extension-table-cell';

const RichTextEditor = ({ content, onChange, disabled = false }) => {
  const [linkError, setLinkError] = useState('');
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: false, underline: false }),
      Link.configure({ openOnClick: false, autolink: false }),
      Underline,
      Highlight,
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell
    ],
    content: content || { type: 'doc', content: [{ type: 'paragraph' }] },
    editable: !disabled,
    onUpdate: ({ editor: currentEditor }) => onChange(currentEditor.getJSON())
  });

  if (!editor) return null;

  const applyLink = () => {
    const hasSelectedText = !editor.state.selection.empty;
    const enteredUrl = window.prompt('Enter an HTTPS link');
    if (!enteredUrl) return;
    try {
      const value = enteredUrl.trim();
      const candidate = /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`;
      const parsedUrl = new URL(candidate);
      if (
        parsedUrl.protocol !== 'https:'
        || !parsedUrl.hostname
        || parsedUrl.username
        || parsedUrl.password
      ) {
        setLinkError('Links must use HTTPS and cannot include credentials.');
        return;
      }
      setLinkError('');
      const href = parsedUrl.toString();
      const chain = editor.chain().focus();
      if (hasSelectedText) {
        chain.setLink({ href }).run();
      } else {
        chain.insertContent({
          type: 'text',
          text: href,
          marks: [{ type: 'link', attrs: { href } }]
        }).run();
      }
    } catch {
      setLinkError('Enter a valid HTTPS link.');
    }
  };

  const controls = [
    ['Bold', () => editor.chain().focus().toggleBold().run(), editor.isActive('bold')],
    ['Italic', () => editor.chain().focus().toggleItalic().run(), editor.isActive('italic')],
    ['Underline', () => editor.chain().focus().toggleUnderline().run(), editor.isActive('underline')],
    ['Highlight', () => editor.chain().focus().toggleHighlight().run(), editor.isActive('highlight')],
    ['Heading', () => editor.chain().focus().toggleHeading({ level: 2 }).run(), editor.isActive('heading', { level: 2 })],
    ['Bulleted list', () => editor.chain().focus().toggleBulletList().run(), editor.isActive('bulletList')],
    ['Numbered list', () => editor.chain().focus().toggleOrderedList().run(), editor.isActive('orderedList')],
    ['Quote', () => editor.chain().focus().toggleBlockquote().run(), editor.isActive('blockquote')],
    ['Link', applyLink, editor.isActive('link')],
    ['Table', () => editor.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: true }).run(), false]
  ];

  return (
    <div className="curriculum-rich-text">
      <div className="curriculum-rich-text__toolbar" aria-label="Text formatting">
        {controls.map(([label, action, active]) => (
          <button
            aria-pressed={active}
            className={active ? 'curriculum-rich-text__tool curriculum-rich-text__tool--active' : 'curriculum-rich-text__tool'}
            disabled={disabled}
            key={label}
            onClick={action}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      {linkError && <p className="curriculum-rich-text__error" role="alert">{linkError}</p>}
      <EditorContent className="curriculum-rich-text__content" editor={editor} />
    </div>
  );
};

export default RichTextEditor;
