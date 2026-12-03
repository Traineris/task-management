import React, { useState, useRef, useEffect } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { PillSelect } from '../../components/ui/PillSelect';
import type { IssueType, TaskPriority, TaskStatus, Task } from '../../types';
import { api } from '../../api/apiClient';
import { useProject } from '../../context/ProjectContext';
import { useToast } from '../../context/ToastContext';
import { IssueTypeBadge, PriorityBadge } from '../../components/ui/Badge';
import { getUniqueProjectMembers } from '../../utils/projectHelpers';
import { ChevronDown, User as UserIcon, Check, Calendar, Gauge } from 'lucide-react';

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTaskCreated: (task: Task) => void;
  defaultStatus?: TaskStatus;
}

export const CreateTaskModal: React.FC<CreateTaskModalProps> = ({
  isOpen,
  onClose,
  onTaskCreated,
  defaultStatus = 'TODO',
}) => {
  const { activeProject } = useProject();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [issueType, setIssueType] = useState<IssueType>('TASK');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [status, setStatus] = useState<TaskStatus>(defaultStatus);
  const [storyPoints, setStoryPoints] = useState<number | undefined>();
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState<string>('');
  const [isAssigneeOpen, setIsAssigneeOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const assigneeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setStatus(defaultStatus);
    }
  }, [isOpen, defaultStatus]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (assigneeRef.current && !assigneeRef.current.contains(e.target as Node)) {
        setIsAssigneeOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const allMembers = getUniqueProjectMembers(activeProject);
  const currentAssignee = allMembers.find((m) => m._id === assigneeId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) {
      showToast('Pilih project terlebih dahulu', 'warning');
      return;
    }

    if (!title.trim()) {
      showToast('Judul task wajib diisi', 'warning');
      return;
    }

    setIsLoading(true);
    try {
      const payload: Record<string, unknown> = {
        projectId: activeProject._id,
        title: title.trim(),
        description: description.trim() || undefined,
        issueType,
        priority,
        status,
        storyPoints: storyPoints ? Number(storyPoints) : 0,
        assigneeId: assigneeId || undefined,
        dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
      };

      const res = await api.post<Task>('/tasks', payload);
      if (res.success && res.data) {
        showToast('Issue berhasil dibuat!', 'success');
        onTaskCreated(res.data);
        onClose();
        setTitle('');
        setDescription('');
        setStoryPoints(undefined);
        setDueDate('');
        setAssigneeId('');
        setIssueType('TASK');
        setPriority('MEDIUM');
      }
    } catch (err: any) {
      showToast(err.message || 'Gagal membuat task', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${activeProject?.key || 'WCP'} · New Issue`}
      subtitle={activeProject?.name || 'Workspace'}
      maxWidth="660px"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Borderless Linear-style Title & Description Composer */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '4px 2px' }}>
          <input
            type="text"
            className="wf-composer-title"
            placeholder="Judul issue (misal: Implementasi OAuth & session refresh)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            autoFocus
          />

          <textarea
            className="wf-composer-desc"
            placeholder="Tambahkan deskripsi, acceptance criteria, atau catatan teknis..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {/* Compact Interactive Property Pill Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
            paddingTop: '12px',
            borderTop: '1px solid rgba(15, 23, 42, 0.08)',
          }}
        >
          <PillSelect<TaskStatus>
            value={status}
            onChange={setStatus}
            isActive
            options={[
              { value: 'TODO', label: 'To Do' },
              { value: 'IN_PROGRESS', label: 'In Progress' },
              { value: 'DONE', label: 'Done' },
            ]}
          />

          <PillSelect<IssueType>
            value={issueType}
            onChange={setIssueType}
            options={[
              { value: 'TASK', label: 'Task', icon: <IssueTypeBadge issueType="TASK" showLabel={false} size={13} /> },
              { value: 'STORY', label: 'Story', icon: <IssueTypeBadge issueType="STORY" showLabel={false} size={13} /> },
              { value: 'BUG', label: 'Bug', icon: <IssueTypeBadge issueType="BUG" showLabel={false} size={13} /> },
            ]}
          />

          <PillSelect<TaskPriority>
            value={priority}
            onChange={setPriority}
            options={[
              { value: 'HIGHEST', label: 'Highest', icon: <PriorityBadge priority="HIGHEST" showLabel={false} size={13} /> },
              { value: 'HIGH', label: 'High', icon: <PriorityBadge priority="HIGH" showLabel={false} size={13} /> },
              { value: 'MEDIUM', label: 'Medium', icon: <PriorityBadge priority="MEDIUM" showLabel={false} size={13} /> },
              { value: 'LOW', label: 'Low', icon: <PriorityBadge priority="LOW" showLabel={false} size={13} /> },
            ]}
          />

          {/* Assignee Pill Popover */}
          <div ref={assigneeRef} style={{ position: 'relative', display: 'inline-flex' }}>
            <button
              type="button"
              className={`wf-pill-btn${currentAssignee ? ' is-active' : ''}`}
              onClick={() => setIsAssigneeOpen((prev) => !prev)}
            >
              {currentAssignee ? (
                <>
                  <Avatar name={currentAssignee.name} avatarUrl={currentAssignee.avatar} size={16} />
                  <span>{currentAssignee.name.split(' ')[0]}</span>
                </>
              ) : (
                <>
                  <UserIcon size={12} />
                  <span>Assignee</span>
                </>
              )}
              <ChevronDown size={12} style={{ opacity: 0.65 }} />
            </button>

            {isAssigneeOpen && (
              <div className="wf-popover" style={{ minWidth: '210px', maxHeight: '220px', overflowY: 'auto' }}>
                <button
                  type="button"
                  className={`wf-popover-item${!assigneeId ? ' is-selected' : ''}`}
                  onClick={() => {
                    setAssigneeId('');
                    setIsAssigneeOpen(false);
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <UserIcon size={13} />
                    <span>Unassigned</span>
                  </span>
                  {!assigneeId && <Check size={13} />}
                </button>
                {allMembers.map((member) => {
                  const isSelected = assigneeId === member._id;
                  return (
                    <button
                      key={member._id}
                      type="button"
                      className={`wf-popover-item${isSelected ? ' is-selected' : ''}`}
                      onClick={() => {
                        setAssigneeId(member._id);
                        setIsAssigneeOpen(false);
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        <Avatar name={member.name} avatarUrl={member.avatar} size={18} />
                        <span>{member.name}</span>
                      </span>
                      {isSelected && <Check size={13} />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Due Date Pill */}
          <label
            className={`wf-pill-btn${dueDate ? ' is-active' : ''}`}
            style={{ cursor: 'pointer' }}
            title="Target selesai (Due Date)"
          >
            <Calendar size={12} />
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              style={{
                border: 'none',
                background: 'transparent',
                fontSize: '12px',
                fontWeight: 500,
                color: 'inherit',
                cursor: 'pointer',
                width: dueDate ? '108px' : '86px',
              }}
            />
          </label>

          {/* Progress % Pill */}
          <label
            className={`wf-pill-btn${storyPoints ? ' is-active' : ''}`}
            title="Progress awal (0-100%)"
          >
            <Gauge size={12} />
            <input
              type="number"
              min="0"
              max="100"
              placeholder="0%"
              value={storyPoints === undefined ? '' : storyPoints}
              onChange={(e) => setStoryPoints(e.target.value ? Math.min(100, Math.max(0, Number(e.target.value))) : undefined)}
              style={{
                width: '36px',
                border: 'none',
                background: 'transparent',
                fontSize: '12px',
                fontWeight: 600,
                color: 'inherit',
                textAlign: 'right',
              }}
            />
            <span>%</span>
          </label>
        </div>

        {/* Footer Actions */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'center',
            gap: '8px',
            paddingTop: '12px',
            borderTop: '1px solid rgba(15, 23, 42, 0.08)',
          }}
        >
          <Button type="button" variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" variant="primary" isLoading={isLoading}>
            Buat Issue
          </Button>
        </div>
      </form>
    </Modal>
  );
};
