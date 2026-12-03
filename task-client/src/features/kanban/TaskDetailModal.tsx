import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import type { Task, Comment, Activity, Attachment, TaskStatus, TaskPriority, IssueType } from '../../types';
import { api } from '../../api/apiClient';
import { SubtasksSection } from './SubtasksSection';
import { useProject } from '../../context/ProjectContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  MessageSquare,
  History,
  Paperclip,
  Trash2,
  Send,
  Upload,
  FileText,
  MoreHorizontal,
  Save,
  Copy,
  Archive,
  Download,
  Clock,
  Share2,
  AlertTriangle,
  Eye,
  CornerUpLeft,
  AtSign,
  X,
  ExternalLink,
  Smile,
  Calendar,
  Image as ImageIcon,
  ChevronDown,
  ChevronRight,
  Check,
  User as UserIcon,
} from 'lucide-react';
import { IssueTypeBadge, PriorityBadge } from '../../components/ui/Badge';

interface TaskDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: Task | null;
  onTaskUpdated: (updatedTask: Task) => void;
  onTaskDeleted: (taskId: string) => void;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  isOpen,
  onClose,
  task,
  onTaskUpdated,
  onTaskDeleted,
}) => {
  const { activeProject } = useProject();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'comments' | 'attachments' | 'worklogs' | 'activities'>('comments');
  const [comments, setComments] = useState<Comment[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // File Preview Modal Lightbox
  const [previewImage, setPreviewImage] = useState<{ url: string; filename: string } | null>(null);

  // File Table Filter
  const [fileFilter, setFileFilter] = useState<'ALL' | 'IMAGE' | 'DOC' | 'OTHER'>('ALL');

  // Collapsible Tracking Card
  const [isTrackingExpanded, setIsTrackingExpanded] = useState(true);

  // Helper resolusi URL file dinamis
  const getFileUrl = (url: string) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8001/api/v1').replace(/\/api\/v1\/?$/, '');
    return `${baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
  };

  // Comment Interactive Features
  const [replyingTo, setReplyingTo] = useState<{ commentId: string; userName: string; textPreview: string } | null>(null);
  const [inlineReplyText, setInlineReplyText] = useState('');
  const [isSubmittingInlineReply, setIsSubmittingInlineReply] = useState(false);
  const [commentAttachment, setCommentAttachment] = useState<File | null>(null);
  const [isTagMenuOpen, setIsTagMenuOpen] = useState(false);
  const [activeReactionPickerCommentId, setActiveReactionPickerCommentId] = useState<string | null>(null);
  const commentInputRef = useRef<HTMLInputElement>(null);
  const commentFileInputRef = useRef<HTMLInputElement>(null);

  // 3-dots Menu & Action Modals State
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isLogWorkOpen, setIsLogWorkOpen] = useState(false);
  const [timeSpent, setTimeSpent] = useState('');
  const [workLogNote, setWorkLogNote] = useState('');
  const [isSubmittingWorkLog, setIsSubmittingWorkLog] = useState(false);

  // Custom Dropdowns State
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const [isAssigneeDropdownOpen, setIsAssigneeDropdownOpen] = useState(false);
  const statusDropdownRef = useRef<HTMLDivElement>(null);
  const assigneeDropdownRef = useRef<HTMLDivElement>(null);

  // Editable states (disimpan saat klik 'Simpan Perubahan')
  const [title, setTitle] = useState(task?.title || '');
  const [description, setDescription] = useState(task?.description || '');
  const [status, setStatus] = useState<TaskStatus>(task?.status || 'TODO');
  const [priority, setPriority] = useState<TaskPriority>(task?.priority || 'MEDIUM');
  const [issueType, setIssueType] = useState<IssueType>(task?.issueType || 'TASK');
  const [storyPoints, setStoryPoints] = useState<number | undefined>(task?.storyPoints);
  const [assigneeId, setAssigneeId] = useState<string>(task?.assigneeId?._id || '');
  const [startDate, setStartDate] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>('');

  // Close popovers on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
      if (statusDropdownRef.current && !statusDropdownRef.current.contains(event.target as Node)) {
        setIsStatusDropdownOpen(false);
      }
      if (assigneeDropdownRef.current && !assigneeDropdownRef.current.contains(event.target as Node)) {
        setIsAssigneeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description || '');
      setStatus(task.status);
      setPriority(task.priority);
      setIssueType(task.issueType);
      setStoryPoints(task.storyPoints);
      setAssigneeId(task.assigneeId?._id || '');
      setStartDate(task.startDate ? task.startDate.split('T')[0] : '');
      setDueDate(task.dueDate ? task.dueDate.split('T')[0] : '');
      fetchComments();
      fetchActivities();
      fetchAttachments();
    }
  }, [task]);

  const fetchComments = async () => {
    if (!task) return;
    try {
      const res = await api.get<Comment[]>(`/tasks/${task._id}/comments`);
      if (res.success && res.data) setComments(res.data);
    } catch {
      // ignore
    }
  };

  const fetchActivities = async () => {
    if (!task) return;
    try {
      const res = await api.get<Activity[]>(`/tasks/${task._id}/activities`);
      if (res.success && res.data) setActivities(res.data);
    } catch {
      // ignore
    }
  };

  const fetchAttachments = async () => {
    if (!task) return;
    try {
      const res = await api.get<Attachment[]>(`/tasks/${task._id}/attachments`);
      if (res.success && res.data) setAttachments(res.data);
    } catch {
      // ignore
    }
  };

  // Helper durasi work log (1d = 24h, 1h = 60m, 1w = 7d)
  const parseDurationToMinutes = (str: string): number => {
    let minutes = 0;
    const weeks = str.match(/(\d+)\s*w/i);
    const days = str.match(/(\d+)\s*d/i);
    const hours = str.match(/(\d+)\s*h/i);
    const mins = str.match(/(\d+)\s*m/i);
    if (weeks) minutes += parseInt(weeks[1], 10) * 7 * 24 * 60;
    if (days) minutes += parseInt(days[1], 10) * 24 * 60;
    if (hours) minutes += parseInt(hours[1], 10) * 60;
    if (mins) minutes += parseInt(mins[1], 10);
    return minutes;
  };

  const formatMinutes = (totalMinutes: number): string => {
    if (totalMinutes <= 0) return '0m';
    const days = Math.floor(totalMinutes / (24 * 60));
    const remainingAfterDays = totalMinutes % (24 * 60);
    const hours = Math.floor(remainingAfterDays / 60);
    const mins = remainingAfterDays % 60;

    const parts: string[] = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (mins > 0) parts.push(`${mins}m`);

    return parts.length > 0 ? parts.join(' ') : '0m';
  };

  // Pisahkan komentar murni (tanpa work log)
  const pureComments = comments.filter((c) => !c.content.includes('[Work Log]'));

  // Mapping ID ke Comment untuk pohon thread
  const commentMap = new Map<string, Comment>();
  pureComments.forEach((c) => commentMap.set(c._id, c));

  // Helper mencari root comment id
  const getRootCommentId = (comment: Comment): string => {
    let curr = comment;
    const visited = new Set<string>();
    while (curr.replyTo?.commentId && commentMap.has(curr.replyTo.commentId) && !visited.has(curr._id)) {
      visited.add(curr._id);
      curr = commentMap.get(curr.replyTo.commentId)!;
    }
    return curr._id;
  };

  // Kelompokkan komentar ke root dan replies bersarang
  const rootComments: Comment[] = [];
  const repliesMap = new Map<string, Comment[]>();

  pureComments.forEach((c) => {
    const rootId = getRootCommentId(c);
    if (c._id === rootId) {
      rootComments.push(c);
    } else {
      if (!repliesMap.has(rootId)) {
        repliesMap.set(rootId, []);
      }
      repliesMap.get(rootId)!.push(c);
    }
  });

  // Urutkan root comments DESC (terbaru di atas)
  rootComments.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Urutkan replies dalam thread ASC (kronologis balasan di bawah induknya)
  repliesMap.forEach((replies) => {
    replies.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  });

  // Work log dipisah khusus dan di-sort DESC
  const workLogs = comments
    .filter((c) => c.content.includes('[Work Log]'))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((c) => {
      const lines = c.content.split('\n');
      const firstLine = lines[0] || '';
      const timeMatch = firstLine.replace(/.*\[Work Log\]\s*/i, '').trim();
      const noteLines = lines.slice(1).join('\n').replace(/^>\s*/gm, '').trim();
      return {
        _id: c._id,
        user: c.userId,
        timeSpent: timeMatch || 'N/A',
        note: noteLines,
        createdAt: c.createdAt,
        minutes: parseDurationToMinutes(timeMatch),
      };
    });

  const totalLoggedMinutes = workLogs.reduce((acc, curr) => acc + curr.minutes, 0);

  // Status configuration options
  const STATUS_OPTIONS: { value: TaskStatus; label: string; bg: string; color: string; border: string }[] = [
    { value: 'TODO', label: 'TO DO', bg: '#F1F5F9', color: '#475569', border: '#CBD5E1' },
    { value: 'IN_PROGRESS', label: 'IN PROGRESS', bg: '#EFF6FF', color: '#1D4ED8', border: '#BFDBFE' },
    { value: 'DONE', label: 'DONE', bg: '#ECFDF5', color: '#047857', border: '#A7F3D0' },
  ];
  const currentStatusConfig = STATUS_OPTIONS.find((s) => s.value === status) || STATUS_OPTIONS[0];

  // Current assignee entity
  const currentAssignee = activeProject?.leadId?._id === assigneeId
    ? activeProject.leadId
    : activeProject?.members.find((m) => m._id === assigneeId) || (task?.assigneeId?._id === assigneeId ? task.assigneeId : null);

  const handleToggleReaction = async (commentId: string, emoji: string) => {
    if (!task) return;
    try {
      const res = await api.post<Comment>(`/tasks/${task._id}/comments/${commentId}/reactions`, { emoji });
      if (res.success && res.data) {
        setComments((prev) => prev.map((c) => (c._id === commentId ? res.data : c)));
      }
    } catch (err: any) {
      showToast(err.message || 'Gagal memperbarui reaksi', 'error');
    } finally {
      setActiveReactionPickerCommentId(null);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || (!newComment.trim() && !commentAttachment)) return;

    setIsSubmittingComment(true);
    try {
      let uploadedAttachmentData: any = undefined;

      if (commentAttachment) {
        const formData = new FormData();
        formData.append('file', commentAttachment);
        const uploadRes = await api.post<Attachment>(`/tasks/${task._id}/attachments`, formData);
        if (uploadRes.success && uploadRes.data) {
          uploadedAttachmentData = {
            filename: uploadRes.data.filename,
            url: uploadRes.data.url,
            fileSize: uploadRes.data.fileSize,
            fileType: uploadRes.data.fileType,
          };
          setAttachments((prev) => [uploadRes.data, ...prev]);
        }
      }

      const payload: any = {
        content: newComment.trim() || (commentAttachment ? `Mengunggah lampiran: ${commentAttachment.name}` : ''),
        replyTo: replyingTo || undefined,
        attachments: uploadedAttachmentData ? [uploadedAttachmentData] : undefined,
      };

      const res = await api.post<Comment>(`/tasks/${task._id}/comments`, payload);
      if (res.success && res.data) {
        setComments((prev) => [...prev, res.data]);
        setNewComment('');
        setReplyingTo(null);
        setCommentAttachment(null);
        if (commentFileInputRef.current) commentFileInputRef.current.value = '';
        showToast('Komentar berhasil dikirim!', 'success');
        fetchActivities();
      }
    } catch (err: any) {
      showToast(err.message || 'Gagal menambahkan komentar', 'error');
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleInlineReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !replyingTo || !inlineReplyText.trim()) return;

    setIsSubmittingInlineReply(true);
    try {
      const payload: any = {
        content: inlineReplyText.trim(),
        replyTo: replyingTo,
      };

      const res = await api.post<Comment>(`/tasks/${task._id}/comments`, payload);
      if (res.success && res.data) {
        setComments((prev) => [...prev, res.data]);
        setInlineReplyText('');
        setReplyingTo(null);
        showToast('Balasan berhasil dikirim!', 'success');
        fetchActivities();
      }
    } catch (err: any) {
      showToast(err.message || 'Gagal mengirim balasan', 'error');
    } finally {
      setIsSubmittingInlineReply(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await api.delete(`/comments/${commentId}`);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
      showToast('Komentar dihapus', 'info');
    } catch (err: any) {
      showToast(err.message || 'Gagal menghapus komentar', 'error');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!task || !e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];

    const formData = new FormData();
    formData.append('file', file);

    setIsUploading(true);
    try {
      const res = await api.post<Attachment>(`/tasks/${task._id}/attachments`, formData);
      if (res.success && res.data) {
        setAttachments((prev) => [res.data, ...prev]);
        showToast(`File ${file.name} berhasil diunggah!`, 'success');
        fetchActivities();
      }
    } catch (err: any) {
      showToast(err.message || 'Gagal mengunggah file', 'error');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleDeleteAttachment = async (attachmentId: string) => {
    try {
      await api.delete(`/attachments/${attachmentId}`);
      setAttachments((prev) => prev.filter((a) => a._id !== attachmentId));
      showToast('File lampiran dihapus', 'info');
    } catch (err: any) {
      showToast(err.message || 'Gagal menghapus lampiran', 'error');
    }
  };

  const handleSaveAllChanges = async () => {
    if (!task) return;
    if (!title.trim()) {
      showToast('Judul task tidak boleh kosong', 'warning');
      return;
    }

    setIsSaving(true);
    try {
      const payload: any = {
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        issueType,
        storyPoints: storyPoints !== undefined ? storyPoints : null,
        assigneeId: assigneeId || null,
        startDate: startDate || null,
        dueDate: dueDate || null,
      };

      const res = await api.patch<Task>(`/tasks/${task._id}`, payload);
      if (res.success && res.data) {
        onTaskUpdated(res.data);
        showToast('Semua perubahan task berhasil disimpan!', 'success');
      }
    } catch (err: any) {
      showToast(err.message || 'Gagal menyimpan perubahan task', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!task) return;
    if (deleteConfirmText.trim().toLowerCase() !== 'delete task') {
      showToast('Ketik "Delete Task" persis untuk mengonfirmasi penghapusan', 'warning');
      return;
    }

    setIsDeleting(true);
    try {
      await api.delete(`/tasks/${task._id}`);
      showToast('Task berhasil dihapus permanen', 'success');
      setIsDeleteModalOpen(false);
      onTaskDeleted(task._id);
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Gagal menghapus task', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleLogWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !timeSpent.trim()) {
      showToast('Masukkan durasi waktu pengerjaan (misal: 2h 30m)', 'warning');
      return;
    }

    setIsSubmittingWorkLog(true);
    try {
      await api.post<Comment>(`/tasks/${task._id}/comments`, {
        content: `⏱️ **[Work Log]** ${timeSpent.trim()}${workLogNote.trim() ? `\n> ${workLogNote.trim()}` : ''}`,
      });
      showToast(`Work log (${timeSpent.trim()}) berhasil dicatat!`, 'success');
      fetchComments();
      fetchActivities();
      setIsLogWorkOpen(false);
      setTimeSpent('');
      setWorkLogNote('');
    } catch (err: any) {
      showToast(err.message || 'Gagal mencatat work log', 'error');
    } finally {
      setIsSubmittingWorkLog(false);
    }
  };

  const handleCloneTask = async () => {
    if (!task || !activeProject) return;
    try {
      const clonePayload = {
        projectId: activeProject._id,
        title: `[CLONE] ${task.title}`,
        description: task.description || '',
        status: 'TODO' as TaskStatus,
        priority: task.priority,
        issueType: task.issueType,
        storyPoints: task.storyPoints,
        assigneeId: assigneeId || undefined,
      };
      const res = await api.post<Task>('/tasks', clonePayload);
      if (res.success && res.data) {
        showToast(`Task berhasil diduplikasi: "${res.data.title}"`, 'success');
        setIsMenuOpen(false);
        onTaskUpdated(res.data);
      }
    } catch (err: any) {
      showToast(err.message || 'Gagal menduplikasi task', 'error');
    }
  };

  const handleArchiveTask = async () => {
    if (!task) return;
    try {
      const res = await api.patch<Task>(`/tasks/${task._id}`, { status: 'DONE' });
      if (res.success && res.data) {
        setStatus('DONE');
        onTaskUpdated(res.data);
        showToast(`Task "${task.title}" berhasil diarsipkan ke status DONE`, 'success');
        setIsMenuOpen(false);
      }
    } catch (err: any) {
      showToast(err.message || 'Gagal mengarsipkan task', 'error');
    }
  };

  const handleExportTask = () => {
    if (!task) return;
    const exportData = {
      id: task._id,
      projectKey: activeProject?.key || 'TASK',
      title: task.title,
      description: task.description || '',
      status: task.status,
      priority: task.priority,
      issueType: task.issueType,
      storyPoints: task.storyPoints,
      reporter: task.reporterId?.name,
      assignee: task.assigneeId?.name,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      commentsCount: comments.length,
      attachmentsCount: attachments.length,
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject?.key || 'TASK'}-${task._id.slice(-4).toUpperCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Task berhasil diexport ke file JSON', 'success');
    setIsMenuOpen(false);
  };

  const handleCopyLink = () => {
    if (!task) return;
    const textToCopy = `${activeProject?.key || 'TASK'}-${task._id.slice(-4).toUpperCase()}: ${task.title}`;
    navigator.clipboard.writeText(textToCopy);
    showToast('Key & judul task berhasil disalin ke clipboard!', 'info');
    setIsMenuOpen(false);
  };

  if (!task) return null;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={`${activeProject?.key || 'TASK'}-${task._id.slice(-4).toUpperCase()}`}
        subtitle="Detail Task Issue & Kolaborasi Tim"
        maxWidth="1040px"
        headerActions={
          <div ref={menuRef} style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              style={{
                background: isMenuOpen ? 'var(--bg-surface-hover)' : 'transparent',
                border: '1px solid var(--border-default)',
                cursor: 'pointer',
                color: 'var(--text-subtle)',
                padding: '5px 8px',
                borderRadius: 'var(--radius-sm)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                fontSize: '12px',
                fontWeight: 600,
              }}
              title="Opsi Lainnya"
            >
              <MoreHorizontal size={16} />
            </button>

            {isMenuOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  right: 0,
                  marginTop: '6px',
                  width: '200px',
                  backgroundColor: '#FFFFFF',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: 'var(--shadow-lg)',
                  border: '1px solid var(--border-default)',
                  padding: '6px',
                  zIndex: 1000,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    setIsLogWorkOpen(true);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 10px',
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '13px',
                    color: 'var(--text-heading)',
                    textAlign: 'left',
                    width: '100%',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <Clock size={15} color="var(--color-primary)" />
                  <span>Log Work</span>
                </button>

                <button
                  type="button"
                  onClick={handleCloneTask}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 10px',
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '13px',
                    color: 'var(--text-heading)',
                    textAlign: 'left',
                    width: '100%',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <Copy size={15} color="var(--color-info)" />
                  <span>Clone Task</span>
                </button>

                <button
                  type="button"
                  onClick={handleArchiveTask}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 10px',
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '13px',
                    color: 'var(--text-heading)',
                    textAlign: 'left',
                    width: '100%',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <Archive size={15} color="#8777D9" />
                  <span>Archive (Done)</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportTask}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 10px',
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '13px',
                    color: 'var(--text-heading)',
                    textAlign: 'left',
                    width: '100%',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <Download size={15} color="var(--color-success)" />
                  <span>Export JSON</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 10px',
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '13px',
                    color: 'var(--text-heading)',
                    textAlign: 'left',
                    width: '100%',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <Share2 size={15} color="var(--text-subtle)" />
                  <span>Salin Key & Judul</span>
                </button>

                <div style={{ height: '1px', backgroundColor: 'var(--border-subtle)', margin: '4px 0' }} />

                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    setDeleteConfirmText('');
                    setIsDeleteModalOpen(true);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 10px',
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '13px',
                    color: 'var(--color-danger)',
                    fontWeight: 600,
                    textAlign: 'left',
                    width: '100%',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--color-danger-light)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <Trash2 size={15} color="var(--color-danger)" />
                  <span>Hapus Task...</span>
                </button>
              </div>
            )}
          </div>
        }
        footer={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
                Issue:
              </span>
              <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-primary)', backgroundColor: 'var(--color-primary-light)', padding: '2px 6px', borderRadius: '4px' }}>
                {activeProject?.key || 'TASK'}-{task._id.slice(-4).toUpperCase()}
              </span>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>

              <Button
                type="button"
                variant="primary"
                size="sm"
                isLoading={isSaving}
                leftIcon={<Save size={14} />}
                onClick={handleSaveAllChanges}
              >
                Simpan Perubahan
              </Button>
            </div>
          </div>
        }
      >
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.75fr) minmax(0, 1fr)', gap: '28px' }}>
        {/* Left Column: Title, Description, Tabs (Comments, Activities, Attachments) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Title input */}
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{
              fontSize: '18px',
              fontWeight: 700,
              color: 'var(--text-heading)',
              border: '1px solid transparent',
              borderRadius: 'var(--radius-sm)',
              padding: '6px 8px',
              width: '100%',
              outline: 'none',
            }}
            onFocus={(e) => (e.currentTarget.style.border = '1px solid var(--border-focus)')}
            onBlur={(e) => (e.currentTarget.style.border = '1px solid transparent')}
          />

          {/* Description */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-subtle)', textTransform: 'uppercase' }}>
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tambahkan deskripsi detail untuk task ini..."
              rows={4}
              style={{
                width: '100%',
                padding: '8px 10px',
                backgroundColor: '#FAFBFC',
                border: '1px solid var(--border-default)',
                borderRadius: 'var(--radius-sm)',
                fontSize: '13px',
                color: 'var(--text-heading)',
                outline: 'none',
                resize: 'vertical',
              }}
              onFocus={(e) => (e.currentTarget.style.backgroundColor = '#FFFFFF')}
            />
          </div>

          {/* SECTION: File Preview Table di Bawah Deskripsi */}
          <div
            style={{
              padding: '12px 14px',
              backgroundColor: '#F8FAFC',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>
                  File Terlampir
                </span>
              </div>

              {/* Filter Tipe File (Nama Saja Tanpa Count) */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                {(['ALL', 'IMAGE', 'DOC', 'OTHER'] as const).map((filter) => {
                  const isActive = fileFilter === filter;
                  const label =
                    filter === 'ALL'
                      ? 'Semua'
                      : filter === 'IMAGE'
                      ? 'Gambar'
                      : filter === 'DOC'
                      ? 'Dokumen'
                      : 'Lainnya';

                  return (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setFileFilter(filter)}
                      style={{
                        padding: '3px 10px',
                        fontSize: '11px',
                        fontWeight: 600,
                        borderRadius: '12px',
                        border: 'none',
                        cursor: 'pointer',
                        backgroundColor: isActive ? 'var(--color-primary)' : '#EDF2F7',
                        color: isActive ? '#FFFFFF' : 'var(--text-subtle)',
                        transition: 'var(--transition-fast)',
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tabel File */}
            {(() => {
              const isImg = (att: Attachment) =>
                att.fileType.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/i.test(att.filename);
              const isDc = (att: Attachment) =>
                att.fileType.includes('pdf') ||
                att.fileType.includes('document') ||
                att.fileType.includes('word') ||
                att.fileType.includes('text') ||
                /\.(pdf|docx?|txt|xlsx?|pptx?)$/i.test(att.filename);

              const filtered = attachments.filter((att) => {
                if (fileFilter === 'IMAGE') return isImg(att);
                if (fileFilter === 'DOC') return isDc(att);
                if (fileFilter === 'OTHER') return !isImg(att) && !isDc(att);
                return true;
              });

              if (filtered.length === 0) {
                return (
                  <div
                    style={{
                      padding: '14px',
                      textAlign: 'center',
                      fontSize: '12px',
                      color: 'var(--text-muted)',
                      backgroundColor: '#FFFFFF',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px dashed var(--border-default)',
                    }}
                  >
                    Belum ada file dalam kategori ini. Unggah file melalui tab Lampiran atau saat mengirim komentar.
                  </div>
                );
              }

              return (
                <div style={{ width: '100%', overflow: 'hidden', backgroundColor: '#FFFFFF', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                  <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                    <colgroup>
                      <col style={{ width: '42%' }} />
                      <col style={{ width: '13%' }} />
                      <col style={{ width: '15%' }} />
                      <col style={{ width: '18%' }} />
                      <col style={{ width: '12%' }} />
                    </colgroup>
                    <thead>
                      <tr style={{ backgroundColor: '#F1F5F9', borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-subtle)', fontWeight: 600 }}>
                        <th style={{ padding: '8px 10px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>File</th>
                        <th style={{ padding: '8px 10px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Tipe</th>
                        <th style={{ padding: '8px 10px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Ukuran</th>
                        <th style={{ padding: '8px 10px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Pengunggah</th>
                        <th style={{ padding: '8px 10px', textAlign: 'right' }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((att) => {
                        const isImage = isImg(att);
                        const fileUrl = getFileUrl(att.url);

                        return (
                          <tr
                            key={att._id}
                            style={{ borderBottom: '1px solid var(--border-subtle)', transition: 'background-color 0.15s' }}
                            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#F8FAFC')}
                            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                          >
                            <td style={{ padding: '8px 10px', overflow: 'hidden' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, width: '100%' }}>
                                {isImage ? (
                                  <div
                                    onClick={() => setPreviewImage({ url: fileUrl, filename: att.filename })}
                                    style={{
                                      width: '28px',
                                      height: '28px',
                                      borderRadius: '4px',
                                      overflow: 'hidden',
                                      cursor: 'pointer',
                                      flexShrink: 0,
                                      border: '1px solid var(--border-default)',
                                      backgroundColor: '#F1F5F9',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                    }}
                                    title="Klik untuk pratinjau gambar"
                                  >
                                    <img
                                      src={fileUrl}
                                      alt={att.filename}
                                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                    />
                                  </div>
                                ) : (
                                  <div
                                    style={{
                                      width: '28px',
                                      height: '28px',
                                      borderRadius: '4px',
                                      backgroundColor: '#F1F5F9',
                                      border: '1px solid var(--border-default)',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      flexShrink: 0,
                                    }}
                                  >
                                    <FileText size={15} color="var(--color-primary)" />
                                  </div>
                                )}
                                <span
                                  onClick={() => {
                                    if (isImage) {
                                      setPreviewImage({ url: fileUrl, filename: att.filename });
                                    } else {
                                      window.open(fileUrl, '_blank');
                                    }
                                  }}
                                  style={{
                                    fontWeight: 600,
                                    color: 'var(--color-primary)',
                                    cursor: 'pointer',
                                    textDecoration: 'none',
                                    minWidth: 0,
                                    flex: 1,
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap',
                                    display: 'block',
                                  }}
                                  title={`Klik untuk melihat ${att.filename}`}
                                >
                                  {att.filename}
                                </span>
                              </div>
                            </td>
                            <td style={{ padding: '8px 10px', overflow: 'hidden' }}>
                              <span
                                style={{
                                  fontSize: '10px',
                                  fontWeight: 700,
                                  backgroundColor: isImage ? '#E3FCEF' : '#DEEBFF',
                                  color: isImage ? '#006644' : '#0747A6',
                                  padding: '2px 6px',
                                  borderRadius: '4px',
                                  textTransform: 'uppercase',
                                  display: 'inline-block',
                                }}
                              >
                                {att.filename.split('.').pop() || 'FILE'}
                              </span>
                            </td>
                            <td style={{ padding: '8px 10px', color: 'var(--text-subtle)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {(att.fileSize / 1024).toFixed(1)} KB
                            </td>
                            <td style={{ padding: '8px 10px', overflow: 'hidden' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, width: '100%' }}>
                                <Avatar name={att.uploadedBy?.name} avatarUrl={att.uploadedBy?.avatar} size={18} />
                                <span style={{ fontSize: '11px', color: 'var(--text-body)', minWidth: 0, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={att.uploadedBy?.name || 'User'}>
                                  {att.uploadedBy?.name || 'User'}
                                </span>
                              </div>
                            </td>
                            <td style={{ padding: '8px 10px', textAlign: 'right', overflow: 'hidden' }}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px' }}>
                                <a
                                  href={fileUrl}
                                  download={att.filename}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{
                                    color: 'var(--text-subtle)',
                                    padding: '3px',
                                    display: 'flex',
                                    alignItems: 'center',
                                  }}
                                  title="Unduh File"
                                >
                                  <Download size={14} />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAttachment(att._id)}
                                  style={{
                                    background: 'transparent',
                                    border: 'none',
                                    cursor: 'pointer',
                                    color: 'var(--color-danger)',
                                    padding: '3px',
                                  }}
                                  title="Hapus Lampiran"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>

          {/* Child Issues / Subtasks */}
          {activeProject && (
            <SubtasksSection projectId={activeProject._id} parentTaskId={task._id} />
          )}

          {/* Activity Tabs Bar (4 TABS) */}
          <div style={{ marginTop: '4px', borderBottom: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', gap: '16px' }}>
              <button
                type="button"
                onClick={() => setActiveTab('comments')}
                style={{
                  padding: '8px 4px',
                  background: 'transparent',
                  border: 'none',
                  borderBottom: activeTab === 'comments' ? '2px solid var(--color-primary)' : '2px solid transparent',
                  color: activeTab === 'comments' ? 'var(--color-primary)' : 'var(--text-subtle)',
                  fontWeight: 600,
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <MessageSquare size={10} />
                Komentar
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('attachments')}
                style={{
                  padding: '8px 4px',
                  background: 'transparent',
                  border: 'none',
                  borderBottom: activeTab === 'attachments' ? '2px solid var(--color-primary)' : '2px solid transparent',
                  color: activeTab === 'attachments' ? 'var(--color-primary)' : 'var(--text-subtle)',
                  fontWeight: 600,
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Paperclip size={10} />
                Lampiran
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('worklogs')}
                style={{
                  padding: '8px 4px',
                  background: 'transparent',
                  border: 'none',
                  borderBottom: activeTab === 'worklogs' ? '2px solid var(--color-primary)' : '2px solid transparent',
                  color: activeTab === 'worklogs' ? 'var(--color-primary)' : 'var(--text-subtle)',
                  fontWeight: 600,
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Clock size={10} />
                Work Log
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('activities')}
                style={{
                  padding: '8px 4px',
                  background: 'transparent',
                  border: 'none',
                  borderBottom: activeTab === 'activities' ? '2px solid var(--color-primary)' : '2px solid transparent',
                  color: activeTab === 'activities' ? 'var(--color-primary)' : 'var(--text-subtle)',
                  fontWeight: 600,
                  fontSize: '13px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <History size={10} />
                Audit Trail
              </button>
            </div>
          </div>

          {/* Tab Content */}
          <div style={{ minHeight: '160px' }}>
            {/* COMMENTS TAB (DENGAN REACT, REPLY, TAG USER, & UPLOAD FILE) */}
            {activeTab === 'comments' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {/* Form Kirim Komentar (Integrated Field Toolbar) */}
                <form onSubmit={handleAddComment} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      backgroundColor: '#FFFFFF',
                      border: '1px solid var(--border-default)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '4px 8px',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                    }}
                  >
                    <input
                      ref={commentInputRef}
                      placeholder="Tulis komentar, ketik @ untuk mention member..."
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      style={{
                        flex: 1,
                        border: 'none',
                        outline: 'none',
                        fontSize: '13px',
                        padding: '6px 4px',
                        backgroundColor: 'transparent',
                        color: 'var(--text-heading)',
                      }}
                    />

                    {/* Tombol Tag Member Menu di dalam input */}
                    <div style={{ position: 'relative' }}>
                      <button
                        type="button"
                        onClick={() => setIsTagMenuOpen((prev) => !prev)}
                        style={{
                          background: isTagMenuOpen ? 'var(--bg-surface-hover)' : 'transparent',
                          border: 'none',
                          borderRadius: '4px',
                          padding: '6px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          color: isTagMenuOpen ? 'var(--color-primary)' : 'var(--text-subtle)',
                        }}
                        title="Tag / Mention Anggota Tim"
                      >
                        <AtSign size={15} />
                      </button>

                      {isTagMenuOpen && (
                        <div
                          style={{
                            position: 'absolute',
                            bottom: '100%',
                            right: 0,
                            marginBottom: '6px',
                            backgroundColor: '#FFFFFF',
                            borderRadius: 'var(--radius-sm)',
                            boxShadow: 'var(--shadow-lg)',
                            border: '1px solid var(--border-default)',
                            width: '180px',
                            maxHeight: '200px',
                            overflowY: 'auto',
                            zIndex: 100,
                            padding: '4px',
                          }}
                        >
                          <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-subtle)', padding: '4px 6px' }}>
                            PILIH MEMBER
                          </div>
                          {activeProject?.leadId && (
                            <div
                              onClick={() => {
                                setNewComment((prev) => `${prev} @${activeProject.leadId.name} `);
                                setIsTagMenuOpen(false);
                                commentInputRef.current?.focus();
                              }}
                              style={{
                                padding: '6px 8px',
                                fontSize: '12px',
                                cursor: 'pointer',
                                borderRadius: '4px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                              }}
                              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)')}
                              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                            >
                              <Avatar name={activeProject.leadId.name} avatarUrl={activeProject.leadId.avatar} size={18} />
                              <span>{activeProject.leadId.name} (Lead)</span>
                            </div>
                          )}
                          {activeProject?.members.map((m) => (
                            <div
                              key={m._id}
                              onClick={() => {
                                setNewComment((prev) => `${prev} @${m.name} `);
                                setIsTagMenuOpen(false);
                                commentInputRef.current?.focus();
                              }}
                              style={{
                                padding: '6px 8px',
                                fontSize: '12px',
                                cursor: 'pointer',
                                borderRadius: '4px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                              }}
                              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)')}
                              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                            >
                              <Avatar name={m.name} avatarUrl={m.avatar} size={18} />
                              <span>{m.name}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Tombol Attach File di dalam input */}
                    <input
                      type="file"
                      ref={commentFileInputRef}
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          setCommentAttachment(e.target.files[0]);
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => commentFileInputRef.current?.click()}
                      style={{
                        background: commentAttachment ? 'var(--color-primary-light)' : 'transparent',
                        border: 'none',
                        borderRadius: '4px',
                        padding: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        color: commentAttachment ? 'var(--color-primary)' : 'var(--text-subtle)',
                      }}
                      title="Sematkan file / gambar ke komentar"
                    >
                      <Paperclip size={15} />
                    </button>

                    {/* Tombol Kirim: CUKUP ICON SAJA */}
                    <button
                      type="submit"
                      disabled={isSubmittingComment || (!newComment.trim() && !commentAttachment)}
                      style={{
                        background: (!newComment.trim() && !commentAttachment) ? '#F1F5F9' : 'var(--color-primary)',
                        color: (!newComment.trim() && !commentAttachment) ? 'var(--text-muted)' : '#FFFFFF',
                        border: 'none',
                        borderRadius: '4px',
                        width: '28px',
                        height: '28px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: (!newComment.trim() && !commentAttachment) ? 'not-allowed' : 'pointer',
                        transition: 'var(--transition-fast)',
                        flexShrink: 0,
                      }}
                      title="Kirim komentar"
                    >
                      <Send size={13} />
                    </button>
                  </div>

                  {/* Badge File Terpilih di Komentar */}
                  {commentAttachment && (
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '4px 8px',
                        backgroundColor: '#EBF8FF',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '11px',
                        color: 'var(--color-primary)',
                        maxWidth: '100%',
                        boxSizing: 'border-box',
                      }}
                    >
                      <FileText size={13} style={{ flexShrink: 0 }} />
                      <span
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          maxWidth: '260px',
                        }}
                        title={commentAttachment.name}
                      >
                        {commentAttachment.name}
                      </span>
                      <span style={{ color: 'var(--text-subtle)', fontSize: '10px', flexShrink: 0 }}>
                        ({(commentAttachment.size / 1024).toFixed(1)} KB)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCommentAttachment(null);
                          if (commentFileInputRef.current) commentFileInputRef.current.value = '';
                        }}
                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--color-danger)', flexShrink: 0, padding: '2px', display: 'flex' }}
                        title="Batal pilih file"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  )}
                </form>

                {/* List Komentar (Threaded: Induk & Balasan Bersarang) */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {rootComments.length === 0 ? (
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', padding: '12px 0' }}>
                      Belum ada komentar pada task ini.
                    </div>
                  ) : (
                    rootComments.map((rootComment) => {
                      const replies = repliesMap.get(rootComment._id) || [];

                      const renderCommentCard = (comment: Comment, isReply = false) => {
                        const isOwner = comment.userId?._id === user?._id || user?.role === 'ADMIN';

                        return (
                          <div
                            key={comment._id}
                            style={{
                              padding: '10px 12px',
                              backgroundColor: isReply ? '#F8FAFC' : '#FFFFFF',
                              borderRadius: 'var(--radius-sm)',
                              border: '1px solid var(--border-subtle)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '6px',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <Avatar name={comment.userId?.name} avatarUrl={comment.userId?.avatar} size={isReply ? 20 : 22} />
                                <span style={{ fontWeight: 600, fontSize: '12px', color: 'var(--text-heading)' }}>
                                  {comment.userId?.name || 'User'}
                                </span>
                                <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                                  {new Date(comment.createdAt).toLocaleDateString()} {new Date(comment.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                {isOwner && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteComment(comment._id)}
                                    style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-subtle)', padding: '2px' }}
                                    title="Hapus komentar"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Info Balasan Jika Merupakan Reply */}
                            {comment.replyTo && isReply && (
                              <div
                                style={{
                                  padding: '3px 8px',
                                  backgroundColor: '#EEF2F6',
                                  borderRadius: '4px',
                                  borderLeft: '2px solid var(--color-primary)',
                                  fontSize: '11px',
                                  color: 'var(--text-subtle)',
                                  width: 'fit-content',
                                }}
                              >
                                Membalas <strong>@{comment.replyTo.userName}</strong>
                              </div>
                            )}

                            {/* Isi Teks Komentar */}
                            <div style={{ fontSize: '13px', color: 'var(--text-body)', lineHeight: 1.5, wordBreak: 'break-word' }}>
                              {comment.content.split(/(@[A-Za-z0-9_.\s]+)/g).map((part, idx) => {
                                if (part.startsWith('@')) {
                                  return (
                                    <span
                                      key={idx}
                                      style={{
                                        backgroundColor: '#DEEBFF',
                                        color: '#0747A6',
                                        fontWeight: 600,
                                        padding: '1px 5px',
                                        borderRadius: '4px',
                                        marginRight: '2px',
                                        fontSize: '12px',
                                      }}
                                    >
                                      {part}
                                    </span>
                                  );
                                }
                                return part;
                              })}
                            </div>

                            {/* Lampiran di Dalam Komentar */}
                            {comment.attachments && comment.attachments.length > 0 && (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
                                {comment.attachments.map((att, idx) => {
                                  const isImg = att.fileType.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/i.test(att.filename);
                                  const attUrl = getFileUrl(att.url);

                                  return (
                                    <div
                                      key={idx}
                                      onClick={() => {
                                        if (isImg) {
                                          setPreviewImage({ url: attUrl, filename: att.filename });
                                        } else {
                                          window.open(attUrl, '_blank');
                                        }
                                      }}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        padding: '4px 8px',
                                        backgroundColor: '#FFFFFF',
                                        border: '1px solid var(--border-default)',
                                        borderRadius: '4px',
                                        fontSize: '11px',
                                        cursor: 'pointer',
                                        color: 'var(--color-primary)',
                                        fontWeight: 600,
                                        maxWidth: '100%',
                                        boxSizing: 'border-box',
                                      }}
                                      title={`Klik untuk melihat ${att.filename}`}
                                    >
                                      {isImg ? <ImageIcon size={13} style={{ flexShrink: 0 }} /> : <FileText size={13} style={{ flexShrink: 0 }} />}
                                      <span
                                        style={{
                                          maxWidth: '200px',
                                          overflow: 'hidden',
                                          textOverflow: 'ellipsis',
                                          whiteSpace: 'nowrap',
                                          display: 'inline-block',
                                        }}
                                      >
                                        {att.filename}
                                      </span>
                                      <span style={{ fontSize: '10px', color: 'var(--text-muted)', flexShrink: 0 }}>
                                        ({(att.fileSize / 1024).toFixed(0)} KB)
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* Bottom Action Bar Komentar (Reactions & Reply) */}
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '2px' }}>
                              {/* Emoji Reactions Chips */}
                              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px' }}>
                                {comment.reactions?.map((rx) => {
                                  const hasReacted = rx.users.some(
                                    (u: any) => (u._id || u).toString() === user?._id
                                  );

                                  return (
                                    <button
                                      key={rx.emoji}
                                      type="button"
                                      onClick={() => handleToggleReaction(comment._id, rx.emoji)}
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        padding: '2px 6px',
                                        borderRadius: '12px',
                                        border: hasReacted ? '1px solid var(--color-primary)' : '1px solid var(--border-default)',
                                        backgroundColor: hasReacted ? 'var(--color-primary-light)' : '#FFFFFF',
                                        cursor: 'pointer',
                                        fontSize: '11px',
                                      }}
                                      title={`${rx.users.length} orang bereaksi`}
                                    >
                                      <span>{rx.emoji}</span>
                                      <span style={{ fontWeight: 600, color: hasReacted ? 'var(--color-primary)' : 'var(--text-subtle)' }}>
                                        {rx.users.length}
                                      </span>
                                    </button>
                                  );
                                })}

                                {/* Tombol Tambah Reaksi Popover */}
                                <div style={{ position: 'relative' }}>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActiveReactionPickerCommentId((prev) =>
                                        prev === comment._id ? null : comment._id
                                      )
                                    }
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '2px',
                                      background: 'transparent',
                                      border: 'none',
                                      cursor: 'pointer',
                                      color: 'var(--text-subtle)',
                                      padding: '2px 4px',
                                      borderRadius: '4px',
                                      fontSize: '11px',
                                    }}
                                    title="Beri Reaksi"
                                  >
                                    <Smile size={14} />
                                  </button>

                                  {activeReactionPickerCommentId === comment._id && (
                                    <div
                                      style={{
                                        position: 'absolute',
                                        bottom: '100%',
                                        left: 0,
                                        marginBottom: '4px',
                                        backgroundColor: '#FFFFFF',
                                        borderRadius: '20px',
                                        boxShadow: 'var(--shadow-lg)',
                                        border: '1px solid var(--border-default)',
                                        display: 'flex',
                                        gap: '4px',
                                        padding: '4px 8px',
                                        zIndex: 100,
                                      }}
                                    >
                                      {['👍', '❤️', '🎉', '🚀', '👀'].map((emoji) => (
                                        <button
                                          key={emoji}
                                          type="button"
                                          onClick={() => handleToggleReaction(comment._id, emoji)}
                                          style={{
                                            background: 'transparent',
                                            border: 'none',
                                            cursor: 'pointer',
                                            fontSize: '15px',
                                            padding: '2px 4px',
                                            borderRadius: '4px',
                                          }}
                                          onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.25)')}
                                          onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
                                        >
                                          {emoji}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Tombol Balas (Reply - Hanya Icon Saja) */}
                              <button
                                type="button"
                                onClick={() => {
                                  if (replyingTo?.commentId === comment._id) {
                                    setReplyingTo(null);
                                    setInlineReplyText('');
                                  } else {
                                    setReplyingTo({
                                      commentId: comment._id,
                                      userName: comment.userId?.name || 'User',
                                      textPreview: comment.content.slice(0, 50),
                                    });
                                    setInlineReplyText('');
                                  }
                                }}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  background: replyingTo?.commentId === comment._id ? 'var(--color-primary-light)' : 'transparent',
                                  border: 'none',
                                  cursor: 'pointer',
                                  color: replyingTo?.commentId === comment._id ? 'var(--color-primary)' : 'var(--text-subtle)',
                                  padding: '4px',
                                  borderRadius: '4px',
                                  transition: 'var(--transition-fast)',
                                }}
                                title="Balas komentar ini"
                              >
                                <CornerUpLeft size={13} />
                              </button>
                            </div>

                            {/* Kolom Balasan Inline Tepat di Bawah Komentar yang Di-Reply */}
                            {replyingTo?.commentId === comment._id && (
                              <form
                                onSubmit={handleInlineReplySubmit}
                                style={{
                                  marginTop: '6px',
                                  paddingTop: '8px',
                                  borderTop: '1px dashed var(--border-default)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '6px',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-subtle)' }}>
                                  <span>
                                    Membalas <strong>@{replyingTo.userName}</strong>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReplyingTo(null);
                                      setInlineReplyText('');
                                    }}
                                    style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '2px' }}
                                    title="Batal balas"
                                  >
                                    <X size={12} />
                                  </button>
                                </div>
                                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                  <input
                                    type="text"
                                    autoFocus
                                    placeholder={`Tulis balasan untuk @${replyingTo.userName}...`}
                                    value={inlineReplyText}
                                    onChange={(e) => setInlineReplyText(e.target.value)}
                                    style={{
                                      flex: 1,
                                      padding: '6px 10px',
                                      borderRadius: 'var(--radius-sm)',
                                      border: '1px solid var(--border-default)',
                                      fontSize: '12px',
                                      outline: 'none',
                                      backgroundColor: '#FFFFFF',
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Escape') {
                                        setReplyingTo(null);
                                        setInlineReplyText('');
                                      }
                                    }}
                                  />
                                  <button
                                    type="submit"
                                    disabled={!inlineReplyText.trim() || isSubmittingInlineReply}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      backgroundColor: !inlineReplyText.trim() ? '#F1F5F9' : 'var(--color-primary)',
                                      color: !inlineReplyText.trim() ? 'var(--text-muted)' : '#FFFFFF',
                                      border: 'none',
                                      borderRadius: '4px',
                                      width: '28px',
                                      height: '28px',
                                      cursor: !inlineReplyText.trim() ? 'not-allowed' : 'pointer',
                                      flexShrink: 0,
                                    }}
                                    title="Kirim balasan"
                                  >
                                    <Send size={12} />
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        );
                      };

                      return (
                        <div key={rootComment._id} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {renderCommentCard(rootComment, false)}

                          {/* Balasan-balasan tetap berada bersarang di bawah komentar induknya */}
                          {replies.length > 0 && (
                            <div
                              style={{
                                marginLeft: '20px',
                                paddingLeft: '10px',
                                borderLeft: '2px solid var(--border-subtle)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '6px',
                              }}
                            >
                              {replies.map((reply) => renderCommentCard(reply, true))}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* ATTACHMENTS TAB (DENGAN DISPLAY PREVIEW GAMBAR & TAB BARU UNTUK DOKUMEN) */}
            {activeTab === 'attachments' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    padding: '14px',
                    border: '2px dashed var(--border-default)',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: '#FAFBFC',
                    cursor: isUploading ? 'not-allowed' : 'pointer',
                    fontSize: '13px',
                    fontWeight: 600,
                    color: 'var(--color-primary)',
                  }}
                >
                  <Upload size={16} />
                  <span>{isUploading ? 'Sedang Mengunggah...' : 'Pilih File untuk Diunggah (Maks 5MB)'}</span>
                  <input
                    type="file"
                    style={{ display: 'none' }}
                    onChange={handleFileUpload}
                    disabled={isUploading}
                  />
                </label>

                {attachments.length === 0 ? (
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', padding: '12px 0' }}>
                    Belum ada lampiran file.
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '10px' }}>
                    {attachments.map((att) => {
                      const isImg = att.fileType.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg)$/i.test(att.filename);
                      const fileUrl = getFileUrl(att.url);

                      return (
                        <div
                          key={att._id}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            backgroundColor: '#FFFFFF',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: 'var(--radius-sm)',
                            overflow: 'hidden',
                            boxShadow: 'var(--shadow-sm)',
                          }}
                        >
                          {/* Visual Display Preview */}
                          {isImg ? (
                            <div
                              onClick={() => setPreviewImage({ url: fileUrl, filename: att.filename })}
                              style={{
                                height: '110px',
                                backgroundColor: '#F1F5F9',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                position: 'relative',
                                overflow: 'hidden',
                              }}
                              title="Klik untuk membuka pratinjau gambar penuh"
                            >
                              <img
                                src={fileUrl}
                                alt={att.filename}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                              <div
                                style={{
                                  position: 'absolute',
                                  inset: 0,
                                  backgroundColor: 'rgba(0,0,0,0.2)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  opacity: 0,
                                  transition: 'opacity 0.2s',
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
                                onMouseLeave={(e) => (e.currentTarget.style.opacity = '0')}
                              >
                                <span style={{ backgroundColor: 'rgba(0,0,0,0.7)', color: '#FFFFFF', padding: '4px 8px', borderRadius: '4px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  <Eye size={12} /> Pratinjau
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div
                              onClick={() => window.open(fileUrl, '_blank')}
                              style={{
                                height: '80px',
                                backgroundColor: '#F8FAFC',
                                cursor: 'pointer',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '4px',
                              }}
                              title="Klik untuk membuka file di tab baru"
                            >
                              <FileText size={28} color="var(--color-primary)" />
                              <span style={{ fontSize: '10px', color: 'var(--color-primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '2px' }}>
                                Buka di Tab Baru <ExternalLink size={10} />
                              </span>
                            </div>
                          )}

                          {/* Info & Action Buttons */}
                          <div style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <span
                              style={{
                                fontSize: '12px',
                                fontWeight: 600,
                                color: 'var(--text-heading)',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                              title={att.filename}
                            >
                              {att.filename}
                            </span>
                            <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                              {(att.fileSize / 1024).toFixed(1)} KB • {att.uploadedBy?.name || 'User'}
                            </span>

                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '4px', paddingTop: '4px', borderTop: '1px solid var(--border-subtle)' }}>
                              <a
                                href={fileUrl}
                                download={att.filename}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  fontSize: '11px',
                                  color: 'var(--color-primary)',
                                  textDecoration: 'none',
                                  fontWeight: 600,
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                }}
                              >
                                <Download size={12} /> Unduh
                              </a>
                              <button
                                type="button"
                                onClick={() => handleDeleteAttachment(att._id)}
                                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--color-danger)' }}
                                title="Hapus file"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* WORK LOGS TAB */}
            {activeTab === 'worklogs' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    backgroundColor: '#F8FAFC',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Clock size={16} color="var(--color-primary)" />
                      <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-heading)' }}>
                        Total Waktu Kerja: {formatMinutes(totalLoggedMinutes)}
                      </span>
                    </div>
                    {/* Work Log fokus pada total waktu pengerjaan tercatat */}
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<Clock size={13} />}
                    onClick={() => setIsLogWorkOpen(true)}
                  >
                    + Catat Work Log
                  </Button>
                </div>

                {workLogs.length === 0 ? (
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', padding: '14px 0', textAlign: 'center' }}>
                    Belum ada waktu pengerjaan yang dicatat. Klik tombol <strong>+ Catat Work Log</strong> untuk mencatat waktu kerja.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {workLogs.map((wl) => (
                      <div
                        key={wl._id}
                        style={{
                          padding: '10px 12px',
                          backgroundColor: '#FAFBFC',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          alignItems: 'flex-start',
                          justifyContent: 'space-between',
                          gap: '10px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                          <Avatar name={wl.user?.name} avatarUrl={wl.user?.avatar} size={24} />
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ fontWeight: 600, fontSize: '12px', color: 'var(--text-heading)' }}>
                                {wl.user?.name || 'User'}
                              </span>
                              <span
                                style={{
                                  padding: '2px 8px',
                                  backgroundColor: 'var(--color-primary-light)',
                                  color: 'var(--color-primary)',
                                  borderRadius: '12px',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                }}
                              >
                                <Clock size={11} /> {wl.timeSpent}
                              </span>
                            </div>
                            {wl.note && (
                              <div style={{ fontSize: '12px', color: 'var(--text-body)', marginTop: '4px' }}>
                                {wl.note}
                              </div>
                            )}
                          </div>
                        </div>
                        <span style={{ fontSize: '10px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {new Date(wl.createdAt).toLocaleDateString()} {new Date(wl.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ACTIVITIES TAB */}
            {activeTab === 'activities' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {activities.length === 0 ? (
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', padding: '12px 0' }}>
                    Belum ada riwayat aktivitas.
                  </div>
                ) : (
                  activities.map((act) => (
                    <div
                      key={act._id}
                      style={{
                        fontSize: '12px',
                        padding: '6px 8px',
                        borderLeft: '2px solid var(--color-primary)',
                        backgroundColor: '#FAFBFC',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <strong>{act.userId?.name || 'System'}</strong> {act.details}
                      </div>
                      <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                        {new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Metadata Panel */}
        <div
          style={{
            borderLeft: '1px solid var(--border-subtle)',
            paddingLeft: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          {/* SECTION: Details Task & Tracking di Atas STATUS (Collapsible) */}
          <div
            style={{
              padding: '12px',
              backgroundColor: '#F8FAFC',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: isTrackingExpanded ? '12px' : '0',
              transition: 'all 0.2s ease',
            }}
          >
            {/* Header Card dengan Toggle Collapse/Expand */}
            <div
              onClick={() => setIsTrackingExpanded((prev) => !prev)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                userSelect: 'none',
              }}
              title={isTrackingExpanded ? 'Klik untuk menciutkan (collapse)' : 'Klik untuk membentangkan (expand)'}
            >
              <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-subtle)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Tracking & Detail Task
              </span>
              <span style={{ color: 'var(--text-subtle)', display: 'flex', alignItems: 'center' }}>
                {isTrackingExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
              </span>
            </div>

            {isTrackingExpanded && (
              <>
                {/* Time Tracking Progress */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                    <span style={{ color: 'var(--text-subtle)' }}>Waktu Tercatat:</span>
                    <strong style={{ color: 'var(--text-heading)' }}>{formatMinutes(totalLoggedMinutes)}</strong>
                  </div>

                  {/* Visual Progress Bar Task (%) */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginTop: '2px' }}>
                    <span style={{ color: 'var(--text-subtle)' }}>Progress Task:</span>
                    <strong style={{ color: (storyPoints ?? (status === 'DONE' ? 100 : 0)) === 100 ? 'var(--color-success)' : 'var(--color-primary)' }}>
                      {storyPoints !== undefined ? storyPoints : (status === 'DONE' ? 100 : status === 'IN_PROGRESS' ? 50 : 0)}%
                    </strong>
                  </div>

                  <div
                    style={{
                      height: '7px',
                      width: '100%',
                      backgroundColor: '#E2E8F0',
                      borderRadius: '4px',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${Math.min(100, Math.max(0, storyPoints !== undefined ? storyPoints : (status === 'DONE' ? 100 : status === 'IN_PROGRESS' ? 50 : 0)))}%`,
                        backgroundColor: (storyPoints ?? (status === 'DONE' ? 100 : 0)) === 100 ? 'var(--color-success)' : 'var(--color-primary)',
                        borderRadius: '4px',
                        transition: 'width 0.3s ease',
                      }}
                    />
                  </div>
                </div>

                <div style={{ height: '1px', backgroundColor: 'var(--border-subtle)' }} />

                {/* Assignee Card di Tracking */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-subtle)', textTransform: 'uppercase' }}>
                    Assigned To
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 8px', backgroundColor: '#FFFFFF', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                    {currentAssignee ? (
                      <>
                        <Avatar name={currentAssignee.name} avatarUrl={currentAssignee.avatar} size={24} />
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-heading)' }}>
                            {currentAssignee.name}
                          </span>
                          <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                            {currentAssignee.email}
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div style={{ width: '24px', height: '24px', borderRadius: '50%', backgroundColor: '#E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B' }}>
                          <UserIcon size={13} />
                        </div>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          Belum Ditugaskan (Unassigned)
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Start Date & Due Date Fields */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-subtle)', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Calendar size={11} /> Start Date
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      style={{
                        height: '28px',
                        padding: '0 6px',
                        backgroundColor: '#FFFFFF',
                        border: '1px solid var(--border-default)',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '11px',
                        outline: 'none',
                        color: 'var(--text-body)',
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-subtle)', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Calendar size={11} /> Due Date
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      style={{
                        height: '28px',
                        padding: '0 6px',
                        backgroundColor: '#FFFFFF',
                        border: '1px solid var(--border-default)',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '11px',
                        outline: 'none',
                        color: dueDate && new Date(dueDate) < new Date() ? 'var(--color-danger)' : 'var(--text-body)',
                      }}
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Custom Status Dropdown */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-subtle)', textTransform: 'uppercase' }}>
              Status
            </label>
            <div ref={statusDropdownRef} style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => setIsStatusDropdownOpen((prev) => !prev)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '7px 10px',
                  backgroundColor: currentStatusConfig.bg,
                  border: `1px solid ${currentStatusConfig.border}`,
                  borderRadius: 'var(--radius-sm)',
                  cursor: 'pointer',
                  color: currentStatusConfig.color,
                  fontWeight: 700,
                  fontSize: '12px',
                  transition: 'var(--transition-fast)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: currentStatusConfig.color }} />
                  <span>{currentStatusConfig.label}</span>
                </div>
                <ChevronDown size={14} color={currentStatusConfig.color} />
              </button>

              {isStatusDropdownOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    right: 0,
                    marginTop: '4px',
                    backgroundColor: '#FFFFFF',
                    borderRadius: 'var(--radius-sm)',
                    boxShadow: 'var(--shadow-lg)',
                    border: '1px solid var(--border-default)',
                    zIndex: 500,
                    padding: '4px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px',
                  }}
                >
                  {STATUS_OPTIONS.map((opt) => {
                    const isSelected = status === opt.value;
                    return (
                      <div
                        key={opt.value}
                        onClick={() => {
                          setStatus(opt.value);
                          setIsStatusDropdownOpen(false);
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '6px 8px',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          backgroundColor: isSelected ? opt.bg : 'transparent',
                        }}
                        onMouseEnter={(e) => {
                          if (!isSelected) e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
                        }}
                        onMouseLeave={(e) => {
                          if (!isSelected) e.currentTarget.style.backgroundColor = 'transparent';
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: opt.color }} />
                          <span style={{ fontSize: '12px', fontWeight: 600, color: opt.color }}>
                            {opt.label}
                          </span>
                        </div>
                        {isSelected && <Check size={14} color={opt.color} />}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Custom Assignee Dropdown */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-subtle)', textTransform: 'uppercase' }}>
              Assignee
            </label>
            <div ref={assigneeDropdownRef} style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => setIsAssigneeDropdownOpen((prev) => !prev)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '6px 10px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid var(--border-default)',
                  borderRadius: 'var(--radius-sm)',
                  cursor: 'pointer',
                  transition: 'var(--transition-fast)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {currentAssignee ? (
                    <>
                      <Avatar name={currentAssignee.name} avatarUrl={currentAssignee.avatar} size={22} />
                      <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-heading)' }}>
                        {currentAssignee.name}
                      </span>
                    </>
                  ) : (
                    <>
                      <div style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: '#E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B' }}>
                        <UserIcon size={12} />
                      </div>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        Belum Ditugaskan (Unassigned)
                      </span>
                    </>
                  )}
                </div>
                <ChevronDown size={14} color="var(--text-subtle)" />
              </button>

              {isAssigneeDropdownOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    right: 0,
                    marginTop: '4px',
                    backgroundColor: '#FFFFFF',
                    borderRadius: 'var(--radius-sm)',
                    boxShadow: 'var(--shadow-lg)',
                    border: '1px solid var(--border-default)',
                    zIndex: 500,
                    maxHeight: '220px',
                    overflowY: 'auto',
                    padding: '4px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px',
                  }}
                >
                  {/* Opsi Unassigned */}
                  <div
                    onClick={() => {
                      setAssigneeId('');
                      setIsAssigneeDropdownOpen(false);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '6px 8px',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      backgroundColor: !assigneeId ? 'var(--bg-surface-hover)' : 'transparent',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)')}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = !assigneeId ? 'var(--bg-surface-hover)' : 'transparent')}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ width: '20px', height: '20px', borderRadius: '50%', backgroundColor: '#E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B' }}>
                        <UserIcon size={11} />
                      </div>
                      <span style={{ fontSize: '12px', color: 'var(--text-body)' }}>Unassigned</span>
                    </div>
                    {!assigneeId && <Check size={14} color="var(--color-primary)" />}
                  </div>

                  {/* Lead */}
                  {activeProject?.leadId && (
                    <div
                      onClick={() => {
                        setAssigneeId(activeProject.leadId._id);
                        setIsAssigneeDropdownOpen(false);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '6px 8px',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        backgroundColor: assigneeId === activeProject.leadId._id ? 'var(--bg-surface-hover)' : 'transparent',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = assigneeId === activeProject.leadId._id ? 'var(--bg-surface-hover)' : 'transparent')}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Avatar name={activeProject.leadId.name} avatarUrl={activeProject.leadId.avatar} size={20} />
                        <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-heading)' }}>
                          {activeProject.leadId.name} <span style={{ fontSize: '10px', color: 'var(--color-primary)', fontWeight: 700 }}>(Lead)</span>
                        </span>
                      </div>
                      {assigneeId === activeProject.leadId._id && <Check size={14} color="var(--color-primary)" />}
                    </div>
                  )}

                  {/* Members */}
                  {activeProject?.members.map((member) => (
                    <div
                      key={member._id}
                      onClick={() => {
                        setAssigneeId(member._id);
                        setIsAssigneeDropdownOpen(false);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '6px 8px',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        backgroundColor: assigneeId === member._id ? 'var(--bg-surface-hover)' : 'transparent',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = assigneeId === member._id ? 'var(--bg-surface-hover)' : 'transparent')}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Avatar name={member.name} avatarUrl={member.avatar} size={20} />
                        <span style={{ fontSize: '12px', color: 'var(--text-heading)' }}>
                          {member.name}
                        </span>
                      </div>
                      {assigneeId === member._id && <Check size={14} color="var(--color-primary)" />}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Priority */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-subtle)', textTransform: 'uppercase' }}>
              Priority
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
              {(['HIGHEST', 'HIGH', 'MEDIUM', 'LOW'] as TaskPriority[]).map((prio) => {
                const isSelected = priority === prio;
                return (
                  <button
                    key={prio}
                    type="button"
                    onClick={() => setPriority(prio)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '6px 4px',
                      borderRadius: 'var(--radius-sm)',
                      border: isSelected ? '2px solid var(--color-primary)' : '1px solid var(--border-default)',
                      backgroundColor: isSelected ? 'var(--color-primary-light)' : '#FAFBFC',
                      cursor: 'pointer',
                      transition: 'var(--transition-fast)',
                    }}
                  >
                    <PriorityBadge priority={prio} showLabel size={12} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Issue Type (3 Pilihan: Task, Story, Bug) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-subtle)', textTransform: 'uppercase' }}>
              Issue Type
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
              {(['TASK', 'STORY', 'BUG'] as IssueType[]).map((type) => {
                const isSelected = issueType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setIssueType(type)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '4px',
                      padding: '7px 4px',
                      borderRadius: 'var(--radius-sm)',
                      border: isSelected ? '2px solid var(--color-primary)' : '1px solid var(--border-default)',
                      backgroundColor: isSelected ? 'var(--color-primary-light)' : '#FAFBFC',
                      cursor: 'pointer',
                      transition: 'var(--transition-fast)',
                    }}
                  >
                    <IssueTypeBadge issueType={type} showLabel size={12} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Progress Pengerjaan (%) - Menggantikan Story Points */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-subtle)', textTransform: 'uppercase' }}>
                Progress Pengerjaan
              </label>
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 700,
                  color: (storyPoints ?? (status === 'DONE' ? 100 : 0)) === 100 ? 'var(--color-success)' : 'var(--color-primary)',
                }}
              >
                {storyPoints !== undefined ? storyPoints : (status === 'DONE' ? 100 : status === 'IN_PROGRESS' ? 50 : 0)}%
              </span>
            </div>

            {/* Slider Range */}
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={storyPoints !== undefined ? storyPoints : (status === 'DONE' ? 100 : status === 'IN_PROGRESS' ? 50 : 0)}
              onChange={(e) => setStoryPoints(Number(e.target.value))}
              style={{
                width: '100%',
                accentColor: 'var(--color-primary)',
                cursor: 'pointer',
              }}
            />

            {/* Quick Preset Buttons */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '4px' }}>
              {[0, 25, 50, 75, 100].map((pct) => {
                const currentPct = storyPoints !== undefined ? storyPoints : (status === 'DONE' ? 100 : status === 'IN_PROGRESS' ? 50 : 0);
                const isSelected = currentPct === pct;
                return (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setStoryPoints(pct)}
                    style={{
                      padding: '4px 0',
                      fontSize: '11px',
                      fontWeight: 600,
                      borderRadius: 'var(--radius-sm)',
                      border: isSelected ? '1px solid var(--color-primary)' : '1px solid var(--border-default)',
                      backgroundColor: isSelected ? 'var(--color-primary-light)' : '#FAFBFC',
                      color: isSelected ? 'var(--color-primary)' : 'var(--text-subtle)',
                      cursor: 'pointer',
                      transition: 'var(--transition-fast)',
                    }}
                  >
                    {pct}%
                  </button>
                );
              })}
            </div>
            <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
              Tingkat penyelesaian tugas (0% - 100%)
            </span>
          </div>

          {/* Reporter */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-subtle)', textTransform: 'uppercase' }}>
              Reporter
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Avatar name={task.reporterId?.name} avatarUrl={task.reporterId?.avatar} size={24} />
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-heading)' }}>
                {task.reporterId?.name || 'User'}
              </span>
            </div>
          </div>

          {/* Delete Task Button */}
          <div style={{ marginTop: 'auto', paddingTop: '16px', borderTop: '1px solid var(--border-subtle)' }}>
            <Button
              type="button"
              variant="danger"
              size="sm"
              isLoading={isDeleting}
              leftIcon={<Trash2 size={13} />}
              onClick={() => {
                setDeleteConfirmText('');
                setIsDeleteModalOpen(true);
              }}
              style={{ width: '100%' }}
            >
              Hapus Issue Task
            </Button>
          </div>
        </div>
      </div>
    </Modal>

      {/* Modal Konfirmasi Hapus Permanen dengan Ketik "Delete Task" */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          if (!isDeleting) {
            setIsDeleteModalOpen(false);
            setDeleteConfirmText('');
          }
        }}
        title="Konfirmasi Penghapusan Task"
        subtitle="Tindakan destruktif ini tidak dapat dibatalkan"
        maxWidth="460px"
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', width: '100%' }}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isDeleting}
              onClick={() => {
                setIsDeleteModalOpen(false);
                setDeleteConfirmText('');
              }}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              isLoading={isDeleting}
              disabled={deleteConfirmText.trim().toLowerCase() !== 'delete task'}
              leftIcon={<Trash2 size={13} />}
              onClick={handleConfirmDelete}
            >
              Hapus Permanen
            </Button>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13px', color: 'var(--text-body)' }}>
          <div
            style={{
              padding: '10px 12px',
              backgroundColor: 'var(--color-danger-light)',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid #FFBDAD',
              color: '#BF2600',
              lineHeight: 1.4,
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px',
            }}
          >
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong>Peringatan:</strong> Task <strong>{task.title}</strong> beserta seluruh riwayat aktivitas, komentar, dan lampiran terkait akan dihapus secara permanen dari server.
            </div>
          </div>

          <p style={{ margin: 0 }}>
            Untuk melanjutkan, ketik <strong style={{ color: 'var(--color-danger)' }}>Delete Task</strong> di bawah ini:
          </p>

          <input
            type="text"
            placeholder="Ketik 'Delete Task'"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            disabled={isDeleting}
            autoFocus
            style={{
              padding: '8px 12px',
              border: '1px solid var(--border-default)',
              borderRadius: 'var(--radius-sm)',
              fontSize: '13px',
              outline: 'none',
              width: '100%',
              backgroundColor: '#FAFBFC',
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && deleteConfirmText.trim().toLowerCase() === 'delete task' && !isDeleting) {
                e.preventDefault();
                handleConfirmDelete();
              }
            }}
          />
        </div>
      </Modal>

      {/* Modal Log Work */}
      <Modal
        isOpen={isLogWorkOpen}
        onClose={() => {
          if (!isSubmittingWorkLog) {
            setIsLogWorkOpen(false);
            setTimeSpent('');
            setWorkLogNote('');
          }
        }}
        title="Log Work (Pencatatan Waktu)"
        subtitle={`Catat progres pengerjaan pada ${activeProject?.key || 'TASK'}-${task._id.slice(-4).toUpperCase()}`}
        maxWidth="480px"
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', width: '100%' }}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isSubmittingWorkLog}
              onClick={() => {
                setIsLogWorkOpen(false);
                setTimeSpent('');
                setWorkLogNote('');
              }}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={isSubmittingWorkLog}
              disabled={!timeSpent.trim()}
              leftIcon={<Clock size={13} />}
              onClick={handleLogWork}
            >
              Simpan Work Log
            </Button>
          </div>
        }
      >
        <form onSubmit={handleLogWork} style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13px' }}>
          <div>
            <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-heading)', marginBottom: '6px' }}>
              Waktu Dihabiskan <span style={{ color: 'var(--color-danger)' }}>*</span>
            </label>
            <input
              type="text"
              placeholder="Contoh: 2h 30m, 45m, 1d 2h"
              value={timeSpent}
              onChange={(e) => setTimeSpent(e.target.value)}
              disabled={isSubmittingWorkLog}
              autoFocus
              style={{
                padding: '8px 12px',
                border: '1px solid var(--border-default)',
                borderRadius: 'var(--radius-sm)',
                fontSize: '13px',
                outline: 'none',
                width: '100%',
                backgroundColor: '#FAFBFC',
              }}
            />
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
              Gunakan format seperti: 2w, 4d, 6h, 45m (w = minggu, d = hari, h = jam, m = menit)
            </span>
          </div>

          <div>
            <label style={{ display: 'block', fontWeight: 600, color: 'var(--text-heading)', marginBottom: '6px' }}>
              Keterangan / Catatan Aktivitas
            </label>
            <textarea
              rows={3}
              placeholder="Deskripsikan secara singkat pekerjaan yang dilakukan..."
              value={workLogNote}
              onChange={(e) => setWorkLogNote(e.target.value)}
              disabled={isSubmittingWorkLog}
              style={{
                padding: '8px 12px',
                border: '1px solid var(--border-default)',
                borderRadius: 'var(--radius-sm)',
                fontSize: '13px',
                outline: 'none',
                width: '100%',
                resize: 'vertical',
                backgroundColor: '#FAFBFC',
                fontFamily: 'inherit',
              }}
            />
          </div>
        </form>
      </Modal>

      {/* Modal Lightbox Preview Gambar Resolusi Penuh */}
      {previewImage && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.85)',
            zIndex: 2000,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            backdropFilter: 'blur(4px)',
          }}
          onClick={() => setPreviewImage(null)}
        >
          <div
            style={{
              maxWidth: '90vw',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Lightbox */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%',
                color: '#FFFFFF',
                padding: '0 4px',
              }}
            >
              <span
                style={{
                  fontSize: '14px',
                  fontWeight: 600,
                  maxWidth: '70%',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {previewImage.filename}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <a
                  href={previewImage.url}
                  download={previewImage.filename}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.2)',
                    color: '#FFFFFF',
                    borderRadius: 'var(--radius-sm)',
                    padding: '6px 12px',
                    fontSize: '12px',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    textDecoration: 'none',
                  }}
                  title="Unduh Gambar"
                >
                  <Download size={14} /> Unduh
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewImage(null)}
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.2)',
                    border: 'none',
                    borderRadius: 'var(--radius-sm)',
                    color: '#FFFFFF',
                    padding: '6px 10px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  title="Tutup Pratinjau (Klik di luar gambar)"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Gambar Besar */}
            <div
              style={{
                borderRadius: 'var(--radius-md)',
                overflow: 'hidden',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
                backgroundColor: '#0F172A',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <img
                src={previewImage.url}
                alt={previewImage.filename}
                style={{
                  maxWidth: '85vw',
                  maxHeight: '80vh',
                  objectFit: 'contain',
                  display: 'block',
                }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
