import React, { useState, useRef, useEffect } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Avatar } from '../../components/ui/Avatar';
import type { IssueType, TaskPriority, TaskStatus, Task } from '../../types';
import { api } from '../../api/apiClient';
import { useProject } from '../../context/ProjectContext';
import { useToast } from '../../context/ToastContext';
import { IssueTypeBadge, PriorityBadge } from '../../components/ui/Badge';
import { ChevronDown, User as UserIcon, Check } from 'lucide-react';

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
  const [status] = useState<TaskStatus>(defaultStatus);
  const [storyPoints, setStoryPoints] = useState<number | undefined>();
  const [assigneeId, setAssigneeId] = useState<string>('');
  const [isAssigneeOpen, setIsAssigneeOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const assigneeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (assigneeRef.current && !assigneeRef.current.contains(e.target as Node)) {
        setIsAssigneeOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentAssignee = activeProject?.leadId?._id === assigneeId
    ? activeProject.leadId
    : activeProject?.members.find((m) => m._id === assigneeId);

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
      const payload: any = {
        projectId: activeProject._id,
        title: title.trim(),
        description: description.trim() || undefined,
        issueType,
        priority,
        status,
        storyPoints: storyPoints ? Number(storyPoints) : 0,
        assigneeId: assigneeId || undefined,
      };

      const res = await api.post<Task>('/tasks', payload);
      if (res.success && res.data) {
        showToast('Issue berhasil dibuat!', 'success');
        onTaskCreated(res.data);
        onClose();
        // Reset Form
        setTitle('');
        setDescription('');
        setStoryPoints(undefined);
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
      title="Create Issue"
      subtitle={`Project: ${activeProject?.name || ''} (${activeProject?.key || ''})`}
      maxWidth="640px"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {/* Issue Type Selector Grid */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-subtle)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Issue Type
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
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
                    gap: '6px',
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-sm)',
                    border: isSelected ? '2px solid var(--color-primary)' : '1px solid var(--border-default)',
                    backgroundColor: isSelected ? 'var(--color-primary-light)' : '#FAFBFC',
                    cursor: 'pointer',
                    transition: 'var(--transition-fast)',
                  }}
                >
                  <IssueTypeBadge issueType={type} showLabel size={13} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Priority Selector Grid */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-subtle)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Priority
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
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
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-sm)',
                    border: isSelected ? '2px solid var(--color-primary)' : '1px solid var(--border-default)',
                    backgroundColor: isSelected ? 'var(--color-primary-light)' : '#FAFBFC',
                    cursor: 'pointer',
                    transition: 'var(--transition-fast)',
                  }}
                >
                  <PriorityBadge priority={prio} showLabel size={13} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Title */}
        <Input
          label="Summary / Judul Task"
          placeholder="Ringkasan tugas yang perlu dikerjakan"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          autoFocus
        />

        {/* Description */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-subtle)', textTransform: 'uppercase' }}>
            Description
          </label>
          <textarea
            placeholder="Jelaskan rincian task, acceptance criteria, atau langkah reproduksi..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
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
            onFocus={(e) => (e.currentTarget.style.borderColor = 'var(--color-primary)')}
            onBlur={(e) => (e.currentTarget.style.borderColor = 'var(--border-default)')}
          />
        </div>

        {/* Story Points & Assignee Row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Input
            label="Progress Awal (%)"
            type="number"
            placeholder="0"
            min={0}
            max={100}
            value={storyPoints ?? ''}
            onChange={(e) => setStoryPoints(e.target.value ? Number(e.target.value) : undefined)}
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-subtle)', textTransform: 'uppercase' }}>
              Assignee
            </label>
            <div ref={assigneeRef} style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => setIsAssigneeOpen((prev) => !prev)}
                style={{
                  width: '100%',
                  height: '36px',
                  padding: '0 12px',
                  backgroundColor: '#FAFBFC',
                  border: isAssigneeOpen ? '1px solid var(--color-primary)' : '1px solid var(--border-default)',
                  borderRadius: 'var(--radius-sm)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  transition: 'var(--transition-fast)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {currentAssignee ? (
                    <>
                      <Avatar name={currentAssignee.name} avatarUrl={currentAssignee.avatar} size={22} />
                      <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-heading)' }}>
                        {currentAssignee.name}
                        {activeProject?.leadId?._id === currentAssignee._id && (
                          <span style={{ fontSize: '10px', color: 'var(--color-primary)', fontWeight: 700, marginLeft: '6px' }}>
                            (Lead)
                          </span>
                        )}
                      </span>
                    </>
                  ) : (
                    <>
                      <div style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: '#E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B' }}>
                        <UserIcon size={12} />
                      </div>
                      <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                        Belum Ditugaskan (Unassigned)
                      </span>
                    </>
                  )}
                </div>
                <ChevronDown size={14} color="var(--text-subtle)" style={{ transform: isAssigneeOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s ease' }} />
              </button>

              {isAssigneeOpen && (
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
                    zIndex: 1000,
                    maxHeight: '220px',
                    overflowY: 'auto',
                    padding: '4px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px',
                  }}
                >
                  <div
                    onClick={() => {
                      setAssigneeId('');
                      setIsAssigneeOpen(false);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 10px',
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
                      <span style={{ fontSize: '13px', color: 'var(--text-body)' }}>Unassigned</span>
                    </div>
                    {!assigneeId && <Check size={14} color="var(--color-primary)" />}
                  </div>

                  {activeProject?.leadId && (
                    <div
                      onClick={() => {
                        setAssigneeId(activeProject.leadId._id);
                        setIsAssigneeOpen(false);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 10px',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        backgroundColor: assigneeId === activeProject.leadId._id ? 'var(--bg-surface-hover)' : 'transparent',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = assigneeId === activeProject.leadId._id ? 'var(--bg-surface-hover)' : 'transparent')}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Avatar name={activeProject.leadId.name} avatarUrl={activeProject.leadId.avatar} size={22} />
                        <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>
                          {activeProject.leadId.name} <span style={{ fontSize: '10px', color: 'var(--color-primary)', fontWeight: 700 }}>(Lead)</span>
                        </span>
                      </div>
                      {assigneeId === activeProject.leadId._id && <Check size={14} color="var(--color-primary)" />}
                    </div>
                  )}

                  {activeProject?.members.map((member) => (
                    <div
                      key={member._id}
                      onClick={() => {
                        setAssigneeId(member._id);
                        setIsAssigneeOpen(false);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 10px',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        backgroundColor: assigneeId === member._id ? 'var(--bg-surface-hover)' : 'transparent',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = assigneeId === member._id ? 'var(--bg-surface-hover)' : 'transparent')}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Avatar name={member.name} avatarUrl={member.avatar} size={22} />
                        <span style={{ fontSize: '13px', color: 'var(--text-heading)' }}>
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
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
          <Button type="button" variant="subtle" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" variant="primary" isLoading={isLoading}>
            Create Issue
          </Button>
        </div>
      </form>
    </Modal>
  );
};
