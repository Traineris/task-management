import React, { useState, useEffect, useCallback } from 'react';
import { Plus, CheckCircle2, Circle, Clock, Trash2, GitBranch } from 'lucide-react';
import type { Task, TaskStatus } from '../../types';
import { api } from '../../api/apiClient';
import { useToast } from '../../context/ToastContext';

interface SubtasksSectionProps {
  projectId: string;
  parentTaskId: string;
}

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  TODO: 'IN_PROGRESS',
  IN_PROGRESS: 'DONE',
  DONE: 'TODO',
};

const STATUS_BADGE: Record<TaskStatus, { label: string; color: string; bg: string }> = {
  TODO: { label: 'To Do', color: '#475569', bg: '#F1F5F9' },
  IN_PROGRESS: { label: 'In Progress', color: '#1D4ED8', bg: '#DBEAFE' },
  DONE: { label: 'Done', color: '#15803D', bg: '#DCFCE7' },
};

export const SubtasksSection: React.FC<SubtasksSectionProps> = ({ projectId, parentTaskId }) => {
  const { showToast } = useToast();
  const [subtasks, setSubtasks] = useState<Task[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchSubtasks = useCallback(async () => {
    try {
      const res = await api.get<Task[]>(`/tasks?projectId=${projectId}`);
      if (res.success && res.data) {
        const children = res.data.filter((t) => {
          const pid = typeof t.parentTaskId === 'object' && t.parentTaskId !== null
            ? t.parentTaskId._id
            : t.parentTaskId;
          return pid === parentTaskId;
        });
        setSubtasks(children);
      }
    } catch {
      // ignore background fetch error
    }
  }, [projectId, parentTaskId]);

  useEffect(() => {
    fetchSubtasks();
  }, [fetchSubtasks]);

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (trimmed.length < 2) {
      showToast('Judul subtask minimal 2 karakter', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.post<Task>('/tasks', {
        projectId,
        parentTaskId,
        title: trimmed,
        issueType: 'TASK',
        status: 'TODO',
      });
      if (res.success && res.data) {
        setSubtasks((prev) => [...prev, res.data!]);
        setNewTitle('');
        setIsAdding(false);
        showToast('Subtask berhasil ditambahkan', 'success');
      }
    } catch (err: any) {
      showToast(err.message || 'Gagal membuat subtask', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (sub: Task) => {
    const nextStatus = NEXT_STATUS[sub.status];
    setSubtasks((prev) => prev.map((s) => (s._id === sub._id ? { ...s, status: nextStatus } : s)));
    try {
      await api.patch(`/tasks/${sub._id}`, { status: nextStatus });
    } catch (err: any) {
      setSubtasks((prev) => prev.map((s) => (s._id === sub._id ? { ...s, status: sub.status } : s)));
      showToast(err.message || 'Gagal memperbarui status subtask', 'error');
    }
  };

  const handleDeleteSubtask = async (subId: string) => {
    try {
      await api.delete(`/tasks/${subId}`);
      setSubtasks((prev) => prev.filter((s) => s._id !== subId));
      showToast('Subtask dihapus', 'success');
    } catch (err: any) {
      showToast(err.message || 'Gagal menghapus subtask', 'error');
    }
  };

  const doneCount = subtasks.filter((s) => s.status === 'DONE').length;
  const progress = subtasks.length > 0 ? Math.round((doneCount / subtasks.length) * 100) : 0;

  return (
    <div style={{ marginBottom: '16px', padding: '12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', backgroundColor: '#FAFBFC' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: subtasks.length > 0 || isAdding ? '10px' : '0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <GitBranch size={14} color="var(--text-subtle)" />
          <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-heading)' }}>
            Child Issues / Subtasks
          </span>
          {subtasks.length > 0 && (
            <span style={{ fontSize: '11px', color: 'var(--text-subtle)', fontWeight: 600 }}>
              ({doneCount}/{subtasks.length} selesai · {progress}%)
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setIsAdding((prev) => !prev)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '4px 8px',
            fontSize: '12px',
            fontWeight: 600,
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-default)',
            backgroundColor: '#FFFFFF',
            color: 'var(--text-body)',
            cursor: 'pointer',
          }}
        >
          <Plus size={12} /> Tambah Subtask
        </button>
      </div>

      {subtasks.length > 0 && (
        <div style={{ height: '4px', borderRadius: '999px', backgroundColor: '#E2E8F0', overflow: 'hidden', marginBottom: '10px' }}>
          <div style={{ width: `${progress}%`, height: '100%', backgroundColor: '#16A34A', transition: 'width 0.2s ease' }} />
        </div>
      )}

      {subtasks.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: isAdding ? '10px' : '0' }}>
          {subtasks.map((sub) => {
            const badge = STATUS_BADGE[sub.status];
            return (
              <div
                key={sub._id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  padding: '6px 8px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(sub)}
                    title="Klik untuk ubah status"
                    style={{ background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', padding: 0, color: badge.color }}
                  >
                    {sub.status === 'DONE' ? <CheckCircle2 size={15} /> : sub.status === 'IN_PROGRESS' ? <Clock size={15} /> : <Circle size={15} />}
                  </button>
                  <span
                    style={{
                      fontSize: '12.5px',
                      color: sub.status === 'DONE' ? 'var(--text-muted)' : 'var(--text-body)',
                      textDecoration: sub.status === 'DONE' ? 'line-through' : 'none',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {sub.title}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(sub)}
                    style={{
                      fontSize: '10.5px',
                      fontWeight: 600,
                      padding: '2px 6px',
                      borderRadius: '4px',
                      border: 'none',
                      backgroundColor: badge.bg,
                      color: badge.color,
                      cursor: 'pointer',
                    }}
                  >
                    {badge.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSubtask(sub._id)}
                    title="Hapus Subtask"
                    style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '2px', display: 'flex' }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isAdding && (
        <form onSubmit={handleAddSubtask} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="Judul subtask..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            autoFocus
            style={{
              flex: 1,
              height: '32px',
              padding: '0 10px',
              fontSize: '12.5px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-default)',
              backgroundColor: '#FFFFFF',
              outline: 'none',
            }}
          />
          <button
            type="submit"
            disabled={isSubmitting}
            style={{
              height: '32px',
              padding: '0 12px',
              fontSize: '12px',
              fontWeight: 600,
              borderRadius: 'var(--radius-sm)',
              border: 'none',
              backgroundColor: 'var(--color-primary)',
              color: '#FFFFFF',
              cursor: isSubmitting ? 'not-allowed' : 'pointer',
            }}
          >
            {isSubmitting ? 'Menyimpan...' : 'Simpan'}
          </button>
        </form>
      )}
    </div>
  );
};
