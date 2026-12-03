import React, { useState, useEffect, useCallback } from 'react';
import type { Sprint, Task } from '../../types';
import { api } from '../../api/apiClient';
import { useProject } from '../../context/ProjectContext';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/ui/Button';
import { IssueTypeBadge, PriorityBadge, StatusBadge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { SprintPlanningModal } from './SprintPlanningModal';
import { TaskDetailModal } from '../kanban/TaskDetailModal';
import { CreateTaskModal } from '../kanban/CreateTaskModal';
import {
  Play,
  CheckCircle,
  Plus,
  Trash2,
  ChevronDown,
  GripVertical,
} from 'lucide-react';

export const BacklogView: React.FC = () => {
  const { activeProject } = useProject();
  const { showToast } = useToast();

  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isSprintModalOpen, setIsSprintModalOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!activeProject) return;
    try {
      const [sprintsRes, tasksRes] = await Promise.all([
        api.get<Sprint[]>(`/sprints?projectId=${activeProject._id}`),
        api.get<Task[]>(`/tasks?projectId=${activeProject._id}`),
      ]);

      if (sprintsRes.success && sprintsRes.data) setSprints(sprintsRes.data);
      if (tasksRes.success && tasksRes.data) setTasks(tasksRes.data);
    } catch (err: any) {
      showToast(err.message || 'Gagal memuat data backlog & sprint', 'error');
    }
  }, [activeProject, showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleStartSprint = async (sprintId: string) => {
    try {
      const res = await api.patch<Sprint>(`/sprints/${sprintId}`, { status: 'ACTIVE' });
      if (res.success && res.data) {
        showToast('Sprint telah dimulai dan sekarang ACTIVE!', 'success');
        setSprints((prev) =>
          prev.map((s) => (s._id === sprintId ? res.data : s.status === 'ACTIVE' ? { ...s, status: 'PLANNED' } : s))
        );
      }
    } catch (err: any) {
      showToast(err.message || 'Gagal memulai sprint', 'error');
    }
  };

  const handleCompleteSprint = async (sprintId: string) => {
    if (!window.confirm('Apakah Anda yakin ingin menyelesaikan sprint ini?')) return;
    try {
      const res = await api.patch<Sprint>(`/sprints/${sprintId}`, { status: 'COMPLETED' });
      if (res.success && res.data) {
        showToast('Sprint berhasil diselesaikan!', 'success');
        setSprints((prev) => prev.map((s) => (s._id === sprintId ? res.data : s)));
      }
    } catch (err: any) {
      showToast(err.message || 'Gagal menyelesaikan sprint', 'error');
    }
  };

  const handleDeleteSprint = async (sprintId: string) => {
    if (!window.confirm('Yakin ingin menghapus sprint ini?')) return;
    try {
      await api.delete(`/sprints/${sprintId}`);
      showToast('Sprint berhasil dihapus', 'info');
      setSprints((prev) => prev.filter((s) => s._id !== sprintId));
    } catch (err: any) {
      showToast(err.message || 'Gagal menghapus sprint', 'error');
    }
  };

  const getTaskSprintId = (task: Task): string | null => {
    if (!task.sprintId) return null;
    return typeof task.sprintId === 'object' ? (task.sprintId as any)._id : task.sprintId;
  };

  const handleMoveTaskToSprint = async (taskId: string, sprintId: string | null) => {
    const prevTasks = [...tasks];
    // Optimistic update
    setTasks((prev) =>
      prev.map((t) => (t._id === taskId ? { ...t, sprintId: sprintId as any } : t))
    );

    try {
      const res = await api.patch<Task>(`/tasks/${taskId}`, { sprintId });
      if (res.success && res.data) {
        setTasks((prev) => prev.map((t) => (t._id === taskId ? res.data : t)));
        showToast('Task berhasil dipindahkan!', 'success');
      }
    } catch (err: any) {
      setTasks(prevTasks); // Rollback
      showToast(err.message || 'Gagal memindahkan task', 'error');
    }
  };

  if (!activeProject) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
        Pilih project terlebih dahulu.
      </div>
    );
  }

  const activeSprint = sprints.find((s) => s.status === 'ACTIVE');
  const plannedSprints = sprints.filter((s) => s.status === 'PLANNED');
  const backlogTasks = tasks.filter((t) => !getTaskSprintId(t));

  const renderTaskItem = (task: Task, currentSprintId: string | null) => {
    const isDragging = draggedTaskId === task._id;
    return (
      <div
        key={task._id}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', task._id);
          setDraggedTaskId(task._id);
        }}
        onDragEnd={() => {
          setDraggedTaskId(null);
          setDropTargetId(null);
        }}
        onClick={() => setSelectedTask(task)}
        style={{
          padding: '8px 12px',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'pointer',
          borderRadius: 'var(--radius-sm)',
          backgroundColor: isDragging ? 'var(--color-primary-light)' : '#FFFFFF',
          opacity: isDragging ? 0.45 : 1,
          transition: 'var(--transition-fast)',
        }}
        onMouseEnter={(e) => {
          if (!isDragging) e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
        }}
        onMouseLeave={(e) => {
          if (!isDragging) e.currentTarget.style.backgroundColor = '#FFFFFF';
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0, marginRight: '12px' }}>
          <div
            style={{
              cursor: 'grab',
              display: 'flex',
              alignItems: 'center',
              color: 'var(--text-subtle)',
              padding: '2px',
            }}
            title="Tarik untuk memindahkan task"
            onClick={(e) => e.stopPropagation()}
          >
            <GripVertical size={14} />
          </div>

          <IssueTypeBadge issueType={task.issueType} showLabel={false} />

          <span
            style={{
              fontSize: '11px',
              fontFamily: 'monospace',
              fontWeight: 700,
              color: 'var(--text-subtle)',
              flexShrink: 0,
            }}
          >
            {activeProject?.key}-{task._id.slice(-4).toUpperCase()}
          </span>

          <span
            style={{
              fontSize: '13px',
              fontWeight: 500,
              color: 'var(--text-heading)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {task.title}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
          {/* Pindah Sprint Dropdown */}
          <div
            style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}
            onClick={(e) => e.stopPropagation()}
          >
            <select
              value=""
              onChange={(e) => {
                e.stopPropagation();
                const target = e.target.value;
                if (target === '__backlog__') {
                  handleMoveTaskToSprint(task._id, null);
                } else if (target) {
                  handleMoveTaskToSprint(task._id, target);
                }
                e.target.value = '';
              }}
              style={{
                height: '26px',
                padding: '0 24px 0 8px',
                fontSize: '11px',
                fontWeight: 500,
                color: 'var(--text-body)',
                backgroundColor: '#FAFBFC',
                border: '1px solid var(--border-default)',
                borderRadius: '4px',
                outline: 'none',
                appearance: 'none',
                cursor: 'pointer',
                transition: 'var(--transition-fast)',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'var(--color-primary)')}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = 'var(--border-default)')}
              title="Pindahkan task ke sprint lain atau ke backlog"
            >
              <option value="" disabled>Pindah ke...</option>
              {currentSprintId && (
                <option value="__backlog__">📦 Pindah ke Backlog</option>
              )}
              {sprints
                .filter((s) => s._id !== currentSprintId)
                .map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.status === 'ACTIVE' ? '⚡ ' : '📋 '} {s.name} ({s.status})
                  </option>
                ))}
            </select>
            <div style={{ position: 'absolute', right: '6px', pointerEvents: 'none', display: 'flex', alignItems: 'center', color: 'var(--text-subtle)' }}>
              <ChevronDown size={12} />
            </div>
          </div>

          <StatusBadge status={task.status} />
          <PriorityBadge priority={task.priority} showLabel={false} />
          {task.storyPoints !== undefined && (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                backgroundColor: '#DFE1E6',
                color: '#172B4D',
                padding: '1px 6px',
                borderRadius: '10px',
              }}
              title="Progress Task (%)"
            >
              {task.storyPoints}%
            </span>
          )}
          <Avatar name={task.assigneeId?.name} avatarUrl={task.assigneeId?.avatar} size={22} />
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '24px', overflowY: 'auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-heading)' }}>
            Backlog & Sprints
          </h2>
          <p style={{ fontSize: '12px', color: 'var(--text-subtle)', marginTop: '2px' }}>
            Rencanakan siklus rilis fitur tim melalui Sprint Planning & drag-and-drop
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Plus size={14} />}
            onClick={() => setIsTaskModalOpen(true)}
          >
            Create Issue
          </Button>
          <Button
            size="sm"
            variant="primary"
            leftIcon={<Plus size={14} />}
            onClick={() => setIsSprintModalOpen(true)}
          >
            Create Sprint
          </Button>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {/* 1. ACTIVE SPRINT SECTION */}
        {activeSprint && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (dropTargetId !== activeSprint._id) setDropTargetId(activeSprint._id);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node) && dropTargetId === activeSprint._id) {
                setDropTargetId(null);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDropTargetId(null);
              const id = e.dataTransfer.getData('text/plain') || draggedTaskId;
              if (id) handleMoveTaskToSprint(id, activeSprint._id);
              setDraggedTaskId(null);
            }}
            style={{
              backgroundColor: dropTargetId === activeSprint._id ? '#F0F7FF' : '#FFFFFF',
              border: dropTargetId === activeSprint._id ? '2px dashed var(--color-primary)' : '2px solid var(--color-primary)',
              borderRadius: 'var(--radius-sm)',
              boxShadow: dropTargetId === activeSprint._id ? '0 0 12px rgba(0, 82, 204, 0.2)' : 'var(--shadow-sm)',
              overflow: 'hidden',
              transition: 'var(--transition-fast)',
            }}
          >
            <div
              style={{
                padding: '12px 16px',
                backgroundColor: 'var(--color-primary-light)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    backgroundColor: 'var(--color-primary)',
                    color: '#FFFFFF',
                    padding: '2px 6px',
                    borderRadius: '3px',
                  }}
                >
                  ACTIVE SPRINT
                </span>
                <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-heading)' }}>
                  {activeSprint.name}
                </span>
                {activeSprint.goal && (
                  <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
                    • Goal: {activeSprint.goal}
                  </span>
                )}
              </div>

              <Button
                size="sm"
                variant="secondary"
                leftIcon={<CheckCircle size={14} />}
                onClick={() => handleCompleteSprint(activeSprint._id)}
              >
                Complete Sprint
              </Button>
            </div>

            {/* Active Sprint Tasks List */}
            <div style={{ padding: '6px' }}>
              {tasks.filter((t) => getTaskSprintId(t) === activeSprint._id).length === 0 ? (
                <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
                  Tidak ada task di sprint ini. Tarik atau gunakan dropdown untuk memindahkan task ke sini.
                </div>
              ) : (
                tasks
                  .filter((t) => getTaskSprintId(t) === activeSprint._id)
                  .map((task) => renderTaskItem(task, activeSprint._id))
              )}
            </div>
          </div>
        )}

        {/* 2. PLANNED SPRINTS */}
        {plannedSprints.map((sprint) => {
          const sprintTasks = tasks.filter((t) => getTaskSprintId(t) === sprint._id);

          return (
            <div
              key={sprint._id}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dropTargetId !== sprint._id) setDropTargetId(sprint._id);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node) && dropTargetId === sprint._id) {
                  setDropTargetId(null);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDropTargetId(null);
                const id = e.dataTransfer.getData('text/plain') || draggedTaskId;
                if (id) handleMoveTaskToSprint(id, sprint._id);
                setDraggedTaskId(null);
              }}
              style={{
                backgroundColor: dropTargetId === sprint._id ? '#F0F7FF' : '#FFFFFF',
                border: dropTargetId === sprint._id ? '2px dashed var(--color-primary)' : '1px solid var(--border-default)',
                borderRadius: 'var(--radius-sm)',
                boxShadow: dropTargetId === sprint._id ? '0 0 12px rgba(0, 82, 204, 0.2)' : 'none',
                overflow: 'hidden',
                transition: 'var(--transition-fast)',
              }}
            >
              <div
                style={{
                  padding: '10px 16px',
                  backgroundColor: '#FAFBFC',
                  borderBottom: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text-heading)' }}>
                    {sprint.name}
                  </span>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    ({sprintTasks.length} issues)
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <Button
                    size="sm"
                    variant="primary"
                    leftIcon={<Play size={12} />}
                    onClick={() => handleStartSprint(sprint._id)}
                  >
                    Start Sprint
                  </Button>
                  <button
                    onClick={() => handleDeleteSprint(sprint._id)}
                    style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-subtle)', padding: '4px' }}
                    title="Hapus Sprint"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>

              {/* Sprint Tasks */}
              <div style={{ padding: '6px' }}>
                {sprintTasks.length === 0 ? (
                  <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
                    Sprint ini kosong. Tarik task dari Backlog atau pilih dari dropdown pindah sprint.
                  </div>
                ) : (
                  sprintTasks.map((task) => renderTaskItem(task, sprint._id))
                )}
              </div>
            </div>
          );
        })}

        {/* 3. BACKLOG SECTION */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            if (dropTargetId !== 'backlog') setDropTargetId('backlog');
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node) && dropTargetId === 'backlog') {
              setDropTargetId(null);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDropTargetId(null);
            const id = e.dataTransfer.getData('text/plain') || draggedTaskId;
            if (id) handleMoveTaskToSprint(id, null);
            setDraggedTaskId(null);
          }}
          style={{
            backgroundColor: dropTargetId === 'backlog' ? '#F0F7FF' : '#FFFFFF',
            border: dropTargetId === 'backlog' ? '2px dashed var(--color-primary)' : '1px solid var(--border-default)',
            borderRadius: 'var(--radius-sm)',
            boxShadow: dropTargetId === 'backlog' ? '0 0 12px rgba(0, 82, 204, 0.2)' : 'none',
            overflow: 'hidden',
            transition: 'var(--transition-fast)',
          }}
        >
          <div
            style={{
              padding: '10px 16px',
              backgroundColor: '#FAFBFC',
              borderBottom: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  color: 'var(--text-subtle)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                BACKLOG ({backlogTasks.length} Issues)
              </span>
            </div>
          </div>

          <div style={{ padding: '6px' }}>
            {backlogTasks.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
                Backlog kosong. Klik "+ Create Issue" untuk menambahkan ide atau tugas baru.
              </div>
            ) : (
              backlogTasks.map((task) => renderTaskItem(task, null))
            )}
          </div>
        </div>
      </div>

      <SprintPlanningModal
        isOpen={isSprintModalOpen}
        onClose={() => setIsSprintModalOpen(false)}
        onSprintCreated={(newSprint) => setSprints((prev) => [newSprint, ...prev])}
      />

      <CreateTaskModal
        isOpen={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
        onTaskCreated={(newTask) => setTasks((prev) => [newTask, ...prev])}
      />

      <TaskDetailModal
        isOpen={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        task={selectedTask}
        onTaskUpdated={(updated) => {
          setTasks((prev) => prev.map((t) => (t._id === updated._id ? updated : t)));
          setSelectedTask(updated);
        }}
        onTaskDeleted={(deletedId) => {
          setTasks((prev) => prev.filter((t) => t._id !== deletedId));
          setSelectedTask(null);
        }}
      />
    </div>
  );
};
