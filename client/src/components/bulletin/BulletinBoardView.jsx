import React, { useState, useEffect, useCallback } from 'react';
import {
  MessageSquareText,
  Pin,
  Plus,
  Trash2,
  Send,
  X,
  Save,
  Megaphone,
  BookOpen,
  Calendar,
  Trophy,
  MessageCircle,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAdmin } from '../../context/AdminContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatDateTime } from '../../utils/formatters';
import ConfirmModal from '../common/ConfirmModal';

const CATEGORY_META = {
  announcement: { icon: Megaphone, style: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' },
  rules: { icon: BookOpen, style: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' },
  schedule: { icon: Calendar, style: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30' },
  result: { icon: Trophy, style: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30' },
  general: { icon: MessageCircle, style: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30' },
};

export default function BulletinBoardView() {
  const { isAdmin, openPinModal, showToast } = useAdmin();
  const { t, lang } = useLanguage();

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [newPost, setNewPost] = useState({
    title: '',
    category: 'announcement',
    content: '',
    pinned: false,
  });
  const [savingPost, setSavingPost] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState({});
  const [commenterName, setCommenterName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.getBulletinPosts();
      setPosts(list || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!newPost.title.trim() || !newPost.content.trim()) return;
    setSavingPost(true);
    try {
      const created = await api.createBulletinPost(newPost);
      setPosts((prev) => [created, ...prev].sort((a, b) => Number(b.pinned) - Number(a.pinned)));
      setNewPost({ title: '', category: 'announcement', content: '', pinned: false });
      setCreateOpen(false);
      showToast(t('save'), 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingPost(false);
    }
  };

  const handleTogglePin = async (post) => {
    try {
      const updated = await api.updateBulletinPost(post._id, { pinned: !post.pinned });
      setPosts((prev) =>
        prev
          .map((p) => (p._id === updated._id ? updated : p))
          .sort((a, b) => Number(b.pinned) - Number(a.pinned) || new Date(b.createdAt) - new Date(a.createdAt))
      );
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeletePost = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteBulletinPost(deleteTarget._id);
      setPosts((prev) => prev.filter((p) => p._id !== deleteTarget._id));
      setDeleteTarget(null);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddComment = async (e, postId) => {
    e.preventDefault();
    const content = (commentDrafts[postId] || '').trim();
    const authorName = commenterName.trim() || 'Club Member';
    if (!content) return;
    try {
      const updated = await api.addBulletinComment(postId, { authorName, content });
      setPosts((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
      setCommentDrafts((d) => ({ ...d, [postId]: '' }));
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteComment = async (postId, commentId) => {
    try {
      const updated = await api.deleteBulletinComment(postId, commentId);
      setPosts((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const visiblePosts =
    categoryFilter === 'all' ? posts : posts.filter((p) => p.category === categoryFilter);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
            <MessageSquareText className="w-7 h-7 text-amber-500" />
            <span>{t('bulletinTitle')}</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t('bulletinSubtitle')}</p>
        </div>

        <button
          onClick={() => (isAdmin ? setCreateOpen(true) : openPinModal())}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/15 transition"
        >
          <Plus className="w-4 h-4" />
          <span>{t('newPostBtn')}</span>
        </button>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {['all', 'announcement', 'rules', 'schedule', 'result', 'general'].map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
              categoryFilter === cat
                ? 'bg-amber-500 text-slate-950 border-amber-500'
                : 'bg-white dark:bg-[#151A23] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#242C3D] hover:border-amber-500/40'
            }`}
          >
            {cat === 'all' ? t('all') : t(`cat_${cat}`)}
          </button>
        ))}
      </div>

      {/* Posts Feed */}
      {loading ? (
        <div className="py-16 text-center text-slate-500">{t('loading')}</div>
      ) : visiblePosts.length === 0 ? (
        <div className="rounded-3xl p-12 text-center bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
            <MessageSquareText className="w-7 h-7" />
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {t('bulletinEmpty')}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {visiblePosts.map((post) => {
            const meta = CATEGORY_META[post.category] || CATEGORY_META.general;
            const CatIcon = meta.icon;
            return (
              <article
                key={post._id}
                className={`rounded-2xl bg-white dark:bg-[#151A23] border shadow-sm overflow-hidden ${
                  post.pinned
                    ? 'border-amber-500/50 shadow-amber-500/5'
                    : 'border-slate-200 dark:border-[#242C3D]'
                }`}
              >
                <div className="p-5 sm:p-6 space-y-3">
                  {/* Meta Row */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${meta.style}`}
                      >
                        <CatIcon className="w-3.5 h-3.5" />
                        <span>{t(`cat_${post.category}`)}</span>
                      </span>
                      {post.pinned && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300">
                          <Pin className="w-3 h-3" />
                          <span>{t('pinnedBadge')}</span>
                        </span>
                      )}
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {post.author} · {formatDateTime(post.createdAt, lang)}
                      </span>
                    </div>

                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleTogglePin(post)}
                          title={post.pinned ? t('unpinPost') : t('pinPost')}
                          className={`p-1.5 rounded-lg transition ${
                            post.pinned
                              ? 'text-amber-500 bg-amber-500/15'
                              : 'text-slate-400 hover:text-amber-500 hover:bg-amber-500/10'
                          }`}
                        >
                          <Pin className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(post)}
                          title={t('delete')}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                    {post.title}
                  </h2>

                  <div className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                    {post.content}
                  </div>
                </div>

                {/* Comments Section */}
                <div className="px-5 sm:px-6 py-4 bg-slate-50 dark:bg-[#0E121A] border-t border-slate-200 dark:border-[#242C3D] space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('commentsTitle', { count: (post.comments || []).length })}
                  </div>

                  {(post.comments || []).length > 0 && (
                    <div className="space-y-2">
                      {post.comments.map((c) => (
                        <div
                          key={c._id}
                          className="flex items-start justify-between gap-2 p-3 rounded-xl bg-white dark:bg-[#151A23] border border-slate-200/80 dark:border-[#242C3D]"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {c.authorName}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                {formatDateTime(c.createdAt, lang)}
                              </span>
                            </div>
                            <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">
                              {c.content}
                            </p>
                          </div>
                          {isAdmin && (
                            <button
                              onClick={() => handleDeleteComment(post._id, c._id)}
                              className="p-1 text-slate-400 hover:text-rose-500 shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Add Comment Form (Public) */}
                  <form
                    onSubmit={(e) => handleAddComment(e, post._id)}
                    className="flex flex-col sm:flex-row gap-2 pt-1"
                  >
                    <input
                      value={commenterName}
                      onChange={(e) => setCommenterName(e.target.value)}
                      placeholder={t('commentNamePlaceholder')}
                      className="sm:w-40 px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#151A23] border border-slate-300 dark:border-[#242C3D] text-slate-900 dark:text-white"
                    />
                    <input
                      value={commentDrafts[post._id] || ''}
                      onChange={(e) =>
                        setCommentDrafts((d) => ({ ...d, [post._id]: e.target.value }))
                      }
                      placeholder={t('commentContentPlaceholder')}
                      className="flex-1 px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#151A23] border border-slate-300 dark:border-[#242C3D] text-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{t('sendComment')}</span>
                    </button>
                  </form>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* New Post Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#151A23] border border-slate-200 dark:border-[#242C3D] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#242C3D]">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {t('newPostBtn')}
              </h3>
              <button onClick={() => setCreateOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreatePost} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                  {t('postTitleLabel')} *
                </label>
                <input
                  required
                  value={newPost.title}
                  onChange={(e) => setNewPost((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                    {t('postCategoryLabel')}
                  </label>
                  <select
                    value={newPost.category}
                    onChange={(e) => setNewPost((p) => ({ ...p, category: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D]"
                  >
                    <option value="announcement">{t('cat_announcement')}</option>
                    <option value="rules">{t('cat_rules')}</option>
                    <option value="schedule">{t('cat_schedule')}</option>
                    <option value="result">{t('cat_result')}</option>
                    <option value="general">{t('cat_general')}</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0E14] border border-slate-200 dark:border-[#242C3D] cursor-pointer text-xs font-bold">
                  <input
                    type="checkbox"
                    checked={newPost.pinned}
                    onChange={(e) => setNewPost((p) => ({ ...p, pinned: e.target.checked }))}
                    className="accent-amber-500"
                  />
                  <span>{t('pinPost')}</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                  {t('postContentLabel')} *
                </label>
                <textarea
                  required
                  rows={5}
                  value={newPost.content}
                  onChange={(e) => setNewPost((p) => ({ ...p, content: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-[#0B0E14] border border-slate-300 dark:border-[#242C3D]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#1B2230]"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={savingPost}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingPost ? t('loading') : t('save')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={t('delete')}
        message={t('deletePostConfirm')}
        onConfirm={handleDeletePost}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
