import React, { useState, useRef, useMemo } from 'react';
import {
  ArrowLeft,
  Upload,
  Link2,
  Trash2,
  Eye,
  Edit3,
  BookOpen,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { BlogCategory, BlogPost, BlogStatus } from '../../types/portal';
import { BLOG_CATEGORIES } from '../../types/portal';
import { adToBs, getTodayNepalAd } from '../../lib/bsDate';
import { processBlogCoverFile, slugifyBlogImageId } from '../../lib/imageProcessor';
import { createPostAdmin, updatePostAdmin, uploadBlogCoverAdmin } from '../../lib/firebase';
import { BlogArticleBody, calculateReadingTimeMinutes } from '../../lib/blogRenderer';

function generatePostSlug(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || `article-${Math.floor(1000 + Math.random() * 9000)}`
  );
}

export function BlogFormPanel({
  editingPost,
  user,
  onSaved,
  onCancel,
}: {
  editingPost: BlogPost | null;
  user: User;
  onSaved: (message: string) => void;
  onCancel: () => void;
}) {
  const isEditing = Boolean(editingPost);
  const todayAd = getTodayNepalAd();

  const [title, setTitle] = useState(editingPost?.title || '');
  const [slug, setSlug] = useState(editingPost?.slug || '');
  const [slugTouched, setSlugTouched] = useState(isEditing);
  const [category, setCategory] = useState<BlogCategory>(
    editingPost?.category || 'Career Advice'
  );
  const [authorName, setAuthorName] = useState(editingPost?.authorName || 'JobsGhar Team');
  const [publishedAt, setPublishedAt] = useState(editingPost?.publishedAt || todayAd);
  const [status, setStatus] = useState<BlogStatus>(editingPost?.status || 'draft');
  const [excerpt, setExcerpt] = useState(editingPost?.excerpt || '');
  const [coverImageUrl, setCoverImageUrl] = useState(editingPost?.coverImageUrl || '');
  const [coverMode, setCoverMode] = useState<'upload' | 'link'>(
    editingPost?.coverImageUrl && editingPost.coverImageUrl.startsWith('http') ? 'link' : 'upload'
  );
  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverInfo, setCoverInfo] = useState('');

  const [body, setBody] = useState(editingPost?.body || '');
  const [bodyMode, setBodyMode] = useState<'edit' | 'preview'>('edit');
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);

  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const publishedBs = useMemo(() => (publishedAt ? adToBs(publishedAt) : null), [publishedAt]);
  const readingMin = useMemo(() => calculateReadingTimeMinutes(body), [body]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!isEditing && !slugTouched) {
      setSlug(val.trim() ? generatePostSlug(val) : '');
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrors([]);
    setCoverInfo('');
    setUploadingCover(true);
    try {
      const processed = await processBlogCoverFile(file, { maxInputBytes: 5 * 1024 * 1024 });
      const imageId = slugifyBlogImageId(title || slug || 'blog-cover');
      const record = await uploadBlogCoverAdmin(
        {
          imageId,
          title: title.trim() || 'Blog cover image',
          contentType: processed.contentType,
          dataBase64: processed.base64,
          sizeBytes: processed.sizeBytes,
        },
        user
      );
      setCoverImageUrl(record.url);
      setCoverInfo(
        `Uploaded 1200px WebP cover (${Math.round((processed.sizeBytes / 1024) * 10) / 10} KB)`
      );
    } catch (err) {
      setErrors([
        err instanceof Error
          ? err.message
          : 'Could not upload cover image. Please try another file.',
      ]);
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  const insertBodySnippet = (
    snippetType: 'h2' | 'h3' | 'bold' | 'bullet' | 'numbered' | 'link' | 'paragraph'
  ) => {
    const el = bodyRef.current;
    if (!el) return;
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const selected = body.slice(start, end);
    const before = body.slice(0, start);
    const after = body.slice(end);
    const needLeadingNewline = start > 0 && !before.endsWith('\n') ? '\n' : '';

    let insertText = '';
    let cursorOffset = 0;

    if (snippetType === 'h2') {
      const heading = selected.trim() || 'Section Heading';
      insertText = `${needLeadingNewline}## ${heading}\n`;
      cursorOffset = insertText.length;
    } else if (snippetType === 'h3') {
      const heading = selected.trim() || 'Subheading';
      insertText = `${needLeadingNewline}### ${heading}\n`;
      cursorOffset = insertText.length;
    } else if (snippetType === 'bold') {
      const text = selected || 'bold text';
      insertText = `**${text}**`;
      cursorOffset = selected ? insertText.length : 2;
    } else if (snippetType === 'bullet') {
      if (selected.trim()) {
        insertText = `${needLeadingNewline}${selected
          .split(/\r?\n/)
          .map((l) => (l.trim() ? `- ${l.trim()}` : ''))
          .filter(Boolean)
          .join('\n')}\n`;
      } else {
        insertText = `${needLeadingNewline}- `;
      }
      cursorOffset = insertText.length;
    } else if (snippetType === 'numbered') {
      if (selected.trim()) {
        insertText = `${needLeadingNewline}${selected
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .map((l, idx) => `${idx + 1}. ${l}`)
          .join('\n')}\n`;
      } else {
        insertText = `${needLeadingNewline}1. `;
      }
      cursorOffset = insertText.length;
    } else if (snippetType === 'link') {
      const label = selected.trim() || 'link text';
      insertText = `[${label}](https://jobsghar.com)`;
      cursorOffset = insertText.length;
    } else {
      insertText = `${needLeadingNewline}${selected || 'Write your paragraph here...'}\n\n`;
      cursorOffset = insertText.length;
    }

    const updated = `${before}${insertText}${after}`;
    setBody(updated);
    setBodyMode('edit');

    requestAnimationFrame(() => {
      el.focus();
      const pos = start + cursorOffset;
      el.setSelectionRange(pos, pos);
    });
  };

  const validate = (): string[] => {
    const errs: string[] = [];
    if (title.trim().length < 5 || title.trim().length > 160) {
      errs.push('Please enter an article title (5 to 160 characters).');
    }
    const cleanSlug = (slug || generatePostSlug(title))
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (cleanSlug.length < 3 || cleanSlug.length > 160 || !/^[a-z0-9-]+$/.test(cleanSlug)) {
      errs.push('URL slug must be 3 to 160 characters using only lowercase letters, numbers, and hyphens.');
    }
    if (excerpt.trim().length < 20 || excerpt.trim().length > 400) {
      errs.push('Please write an excerpt summary between 20 and 400 characters.');
    }
    if (authorName.trim().length < 2 || authorName.trim().length > 80) {
      errs.push('Author name must be between 2 and 80 characters.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(publishedAt)) {
      errs.push('Please select a valid published date.');
    }
    if (coverImageUrl.trim()) {
      const c = coverImageUrl.trim();
      const validLocal = /^\/img\/[a-zA-Z0-9_-]+$/.test(c);
      const validHttps = /^https:\/\/.+$/.test(c);
      if ((!validLocal && !validHttps) || c.length > 500) {
        errs.push('Cover image must be an uploaded /img/... image or an https:// URL (max 500 chars).');
      }
    }
    const cleanBody = body.trim();
    if (cleanBody.length < 50 || cleanBody.length > 30000) {
      errs.push('Article body must be between 50 and 30,000 characters.');
    }
    return errs;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validate();
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors([]);
    setSaving(true);

    const finalSlug = (slug || generatePostSlug(title))
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const postPayload: BlogPost = {
      id: editingPost?.id || finalSlug,
      slug: editingPost?.slug || finalSlug,
      title: title.trim(),
      excerpt: excerpt.trim(),
      category,
      coverImageUrl: coverImageUrl.trim() || undefined,
      body: body.trim(),
      status,
      publishedAt,
      authorName: authorName.trim() || 'JobsGhar Team',
    };

    try {
      if (isEditing) {
        await updatePostAdmin(postPayload);
        onSaved(`Updated blog article "${postPayload.title}".`);
      } else {
        await createPostAdmin(postPayload, user);
        onSaved(
          postPayload.status === 'published'
            ? `Published blog article "${postPayload.title}".`
            : `Saved draft "${postPayload.title}".`
        );
      }
    } catch (err) {
      setErrors([
        err instanceof Error
          ? `Could not save article: ${err.message}`
          : 'Could not save article. Please check your entries and try again.',
      ]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-primary-line">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary-dark cursor-pointer self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Blog articles</span>
        </button>
        <h2 className="font-heading text-xl font-bold text-primary-dark">
          {isEditing ? 'Edit Blog Article' : 'New Blog Article'}
        </h2>
      </div>

      {errors.length > 0 && (
        <div role="alert" className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-1.5">
          <p className="text-sm font-semibold text-rose-900">Please fix the following:</p>
          <ul className="list-disc pl-5 text-xs sm:text-sm text-rose-800 space-y-1">
            {errors.map((err, idx) => (
              <li key={idx}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="blog-title" className="block text-sm font-medium text-[#1F2A37]">
            Article Title <span className="text-rose-600">*</span>
          </label>
          <input
            id="blog-title"
            type="text"
            maxLength={160}
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="e.g., How to Write a CV in Nepal"
            className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="blog-slug" className="block text-sm font-medium text-[#1F2A37]">
            URL Slug {isEditing ? '(locked for existing URLs)' : '(auto-generated)'}
          </label>
          <div className="flex items-center rounded-xl bg-primary-soft border border-primary-line overflow-hidden focus-within:border-primary-hover focus-within:bg-white">
            <span className="px-3 py-2.5 text-xs text-muted bg-[#F2F7FD] border-r border-primary-line shrink-0">
              /blog/
            </span>
            <input
              id="blog-slug"
              type="text"
              disabled={isEditing}
              maxLength={160}
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'));
              }}
              placeholder="how-to-write-a-cv-in-nepal"
              className="w-full px-3 py-2.5 bg-transparent text-sm text-[#1F2A37] focus:outline-none disabled:opacity-65"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="blog-category" className="block text-sm font-medium text-[#1F2A37]">
            Category <span className="text-rose-600">*</span>
          </label>
          <select
            id="blog-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as BlogCategory)}
            className="w-full px-3 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
          >
            {BLOG_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="blog-author" className="block text-sm font-medium text-[#1F2A37]">
            Author Name <span className="text-rose-600">*</span>
          </label>
          <input
            id="blog-author"
            type="text"
            maxLength={80}
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="JobsGhar Team"
            className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="blog-date" className="block text-sm font-medium text-[#1F2A37]">
            Publish Date (AD) <span className="text-rose-600">*</span>
          </label>
          <input
            id="blog-date"
            type="date"
            value={publishedAt}
            onChange={(e) => setPublishedAt(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
          />
          {publishedBs && (
            <p className="text-xs font-medium text-primary tabular-nums">
              BS: {publishedBs.formattedEn}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="blog-status" className="block text-sm font-medium text-[#1F2A37]">
            Status
          </label>
          <select
            id="blog-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as BlogStatus)}
            className="w-full px-3 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
          >
            <option value="draft">draft (hidden from public)</option>
            <option value="published">published (live on /blog)</option>
          </select>
        </div>
      </div>

      {/* Excerpt */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="blog-excerpt" className="block text-sm font-medium text-[#1F2A37]">
            Short Excerpt / Meta Summary <span className="text-rose-600">*</span>
          </label>
          <span className="text-xs text-muted tabular-nums">{excerpt.length} / 400</span>
        </div>
        <textarea
          id="blog-excerpt"
          rows={3}
          maxLength={400}
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          placeholder="Write a clear 1–2 sentence summary shown on blog cards and search snippets..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-primary-soft border border-primary-line text-sm focus:outline-none focus:border-primary-hover focus:bg-white"
        />
      </div>

      {/* Cover Image Uploader */}
      <div className="rounded-2xl border border-primary-line bg-primary-soft p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            {coverImageUrl ? (
              <img
                src={coverImageUrl}
                alt="Cover preview"
                className="w-24 h-14 rounded-xl object-cover border border-primary-line bg-white shrink-0"
              />
            ) : (
              <div className="w-24 h-14 rounded-xl border border-dashed border-primary-line bg-white flex items-center justify-center text-muted shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
            )}
            <div>
              <p className="text-sm font-semibold text-[#1F2A37]">Cover Image (Optional)</p>
              <p className="text-xs text-muted">
                Upload PNG/JPG/WebP (resized automatically to 1200px wide WebP under 150 KB) or
                paste an https:// URL.
              </p>
            </div>
          </div>

          {coverImageUrl && (
            <button
              type="button"
              onClick={() => {
                setCoverImageUrl('');
                setCoverInfo('');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-primary-line text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer self-start sm:self-center shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove cover
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCoverMode('upload')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
              coverMode === 'upload'
                ? 'bg-primary-dark text-white'
                : 'bg-white border border-primary-line text-[#1F2A37]'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Cover Image
          </button>
          <button
            type="button"
            onClick={() => setCoverMode('link')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
              coverMode === 'link'
                ? 'bg-primary-dark text-white'
                : 'bg-white border border-primary-line text-[#1F2A37]'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            Paste Image URL
          </button>
        </div>

        {coverMode === 'upload' ? (
          <div className="space-y-2">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-primary-line hover:border-primary-hover text-sm font-medium text-primary-dark cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>{uploadingCover ? 'Optimizing & uploading...' : 'Choose PNG, JPG, or WebP'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={uploadingCover}
                onChange={handleCoverUpload}
                className="sr-only"
              />
            </label>
            {coverInfo && <p className="text-xs text-emerald-700 font-medium">{coverInfo}</p>}
          </div>
        ) : (
          <div className="space-y-1.5">
            <label htmlFor="blog-cover-url" className="block text-xs font-medium text-muted">
              Cover Image URL (https://... or /img/...)
            </label>
            <input
              id="blog-cover-url"
              type="text"
              maxLength={500}
              value={coverImageUrl}
              onChange={(e) => setCoverImageUrl(e.target.value)}
              placeholder="https://example.com/cover.webp"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-primary-line text-sm focus:outline-none focus:border-primary-hover"
            />
          </div>
        )}
      </div>

      {/* Article Body Editor with Live Preview */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="blog-body" className="block text-sm font-medium text-[#1F2A37]">
            Article Body <span className="text-rose-600">*</span>
          </label>
          <div className="flex items-center gap-3 text-xs text-muted tabular-nums">
            <span>{readingMin} min read</span>
            <span>{body.length.toLocaleString()} / 30,000</span>
          </div>
        </div>

        <div className="rounded-2xl border border-primary-line bg-primary-soft overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#F2F7FD] border-b border-primary-line">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => insertBodySnippet('h2')}
                className="px-2.5 py-1 rounded-lg bg-white border border-primary-line hover:border-primary-hover text-xs font-semibold text-primary-dark cursor-pointer"
              >
                H2 ##
              </button>
              <button
                type="button"
                onClick={() => insertBodySnippet('h3')}
                className="px-2.5 py-1 rounded-lg bg-white border border-primary-line hover:border-primary-hover text-xs font-semibold text-primary-dark cursor-pointer"
              >
                H3 ###
              </button>
              <button
                type="button"
                onClick={() => insertBodySnippet('bold')}
                className="px-2.5 py-1 rounded-lg bg-white border border-primary-line hover:border-primary-hover text-xs font-bold text-[#1F2A37] cursor-pointer"
              >
                Bold
              </button>
              <button
                type="button"
                onClick={() => insertBodySnippet('bullet')}
                className="px-2.5 py-1 rounded-lg bg-white border border-primary-line hover:border-primary-hover text-xs font-medium text-[#1F2A37] cursor-pointer"
              >
                • Bullet
              </button>
              <button
                type="button"
                onClick={() => insertBodySnippet('numbered')}
                className="px-2.5 py-1 rounded-lg bg-white border border-primary-line hover:border-primary-hover text-xs font-medium text-[#1F2A37] cursor-pointer"
              >
                1. Numbered
              </button>
              <button
                type="button"
                onClick={() => insertBodySnippet('link')}
                className="px-2.5 py-1 rounded-lg bg-white border border-primary-line hover:border-primary-hover text-xs font-medium text-primary-dark cursor-pointer"
              >
                Link
              </button>
              <button
                type="button"
                onClick={() => insertBodySnippet('paragraph')}
                className="px-2.5 py-1 rounded-lg bg-white border border-primary-line hover:border-primary-hover text-xs font-medium text-muted cursor-pointer"
              >
                Paragraph
              </button>
            </div>

            <div className="inline-flex rounded-xl bg-white border border-primary-line p-0.5">
              <button
                type="button"
                onClick={() => setBodyMode('edit')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  bodyMode === 'edit' ? 'bg-primary-dark text-white' : 'text-muted'
                }`}
              >
                <Edit3 className="w-3 h-3" /> Edit
              </button>
              <button
                type="button"
                onClick={() => setBodyMode('preview')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  bodyMode === 'preview' ? 'bg-primary-dark text-white' : 'text-muted'
                }`}
              >
                <Eye className="w-3 h-3" /> Preview
              </button>
            </div>
          </div>

          {bodyMode === 'edit' ? (
            <textarea
              ref={bodyRef}
              id="blog-body"
              rows={16}
              maxLength={30000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your article using ## Headings, ### Subheadings, **bold text**, - bullets, 1. numbered lists, and [link text](https://...)..."
              className="w-full px-4 py-3.5 bg-white text-sm text-[#1F2A37] leading-relaxed focus:outline-none"
            />
          ) : (
            <div className="bg-white p-5 sm:p-7 min-h-[320px] max-h-[560px] overflow-y-auto">
              {body.trim() ? (
                <BlogArticleBody body={body} />
              ) : (
                <p className="text-sm text-muted">Nothing written yet to preview.</p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-primary-line">
        <button
          type="button"
          onClick={onCancel}
          className="px-5 py-2.5 rounded-xl bg-primary-soft hover:bg-primary-tint text-sm font-semibold text-[#1F2A37] cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving || uploadingCover}
          className="px-6 py-2.5 rounded-xl bg-primary-dark hover:bg-[#163B6B] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
        >
          {saving
            ? 'Saving...'
            : isEditing
              ? 'Save Article Changes'
              : status === 'published'
                ? 'Publish Article'
                : 'Save Draft'}
        </button>
      </div>
    </form>
  );
}
