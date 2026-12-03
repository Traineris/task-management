import React from 'react';
import { Calendar } from 'lucide-react';
import type { Task } from '../../types';
import { IssueTypeBadge, PriorityBadge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';

interface TaskCardProps {
  task: Task;
  projectKey: string;
  index: number;
  onClick: () => void;
  onDragStart: (e: React.DragEvent, task: Task) => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  projectKey,
  index,
  onClick,
  onDragStart,
}) => {
  const shortId = `${projectKey}-${index + 1}`;
  const dueDateLabel = task.dueDate
    ? new Date(task.dueDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
    : null;

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, task)}
      onClick={onClick}
      className="wf-task-card"
    >
      {/* Top Meta Row: Type + Key + Priority */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <IssueTypeBadge issueType={task.issueType} showLabel={false} size={13} />
          <span
            className="tabular-nums"
            style={{
              fontSize: '11px',
              color: 'var(--text-subtle)',
              fontWeight: 600,
              letterSpacing: '0.02em',
            }}
          >
            {shortId}
          </span>
        </div>
        <PriorityBadge priority={task.priority} showLabel={false} size={13} />
      </div>

      {/* Crisp Title */}
      <div
        style={{
          fontSize: '13.5px',
          fontWeight: 600,
          color: 'var(--text-heading)',
          lineHeight: '1.42',
          wordBreak: 'break-word',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}
      >
        {task.title}
      </div>

      {/* Footer: Progress + Due Date + Assignee */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          marginTop: '2px',
          paddingTop: '8px',
          borderTop: '1px solid rgba(15, 23, 42, 0.05)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {task.storyPoints !== undefined && task.storyPoints !== null && task.storyPoints > 0 && (
            <span
              className="tabular-nums"
              style={{
                fontSize: '10.5px',
                fontWeight: 600,
                backgroundColor: task.storyPoints === 100 ? '#DCFCE7' : '#EEF2FF',
                color: task.storyPoints === 100 ? '#15803D' : '#4338CA',
                borderRadius: '6px',
                padding: '1px 6px',
                display: 'inline-flex',
                alignItems: 'center',
              }}
              title={`Progress Task: ${task.storyPoints}%`}
            >
              {task.storyPoints}%
            </span>
          )}
          {dueDateLabel && (
            <span
              style={{
                fontSize: '10.5px',
                fontWeight: 500,
                color: 'var(--text-subtle)',
                backgroundColor: '#F8FAFC',
                border: '1px solid rgba(15, 23, 42, 0.07)',
                borderRadius: '6px',
                padding: '1px 6px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
              title="Target selesai"
            >
              <Calendar size={10} />
              {dueDateLabel}
            </span>
          )}
        </div>

        {task.assigneeId ? (
          <Avatar name={task.assigneeId.name} avatarUrl={task.assigneeId.avatar} size={22} />
        ) : (
          <div
            style={{
              width: '22px',
              height: '22px',
              borderRadius: '50%',
              border: '1px dashed rgba(15, 23, 42, 0.16)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '10px',
              color: 'var(--text-muted)',
              backgroundColor: '#FAFBFC',
            }}
            title="Unassigned"
          >
            ?
          </div>
        )}
      </div>
    </div>
  );
};
