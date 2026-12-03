import React, { useState } from 'react';
import type { Task, TaskStatus } from '../../types';
import { TaskCard } from './TaskCard';
import { Plus } from 'lucide-react';

interface KanbanColumnProps {
  status: TaskStatus;
  title: string;
  tasks: Task[];
  projectKey: string;
  onTaskClick: (task: Task) => void;
  onQuickAddTask: (status: TaskStatus) => void;
  onDragStart: (e: React.DragEvent, task: Task) => void;
  onDropTask: (e: React.DragEvent, targetStatus: TaskStatus) => void;
}

export const KanbanColumn: React.FC<KanbanColumnProps> = ({
  status,
  title,
  tasks,
  projectKey,
  onTaskClick,
  onQuickAddTask,
  onDragStart,
  onDropTask,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    onDropTask(e, status);
  };

  const STATUS_DOT: Record<TaskStatus, string> = {
    TODO: '#64748B',
    IN_PROGRESS: '#3B82F6',
    DONE: '#10B981',
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`wf-column${isDragOver ? ' is-drag-over' : ''}`}
    >
      {/* Column Header */}
      <div
        style={{
          padding: '12px 14px 10px 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          userSelect: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: STATUS_DOT[status],
              flexShrink: 0,
            }}
          />
          <span
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: 'var(--text-heading)',
              letterSpacing: '0.01em',
            }}
          >
            {title}
          </span>
          <span
            className="tabular-nums"
            style={{
              fontSize: '11px',
              fontWeight: 600,
              backgroundColor: 'rgba(15, 23, 42, 0.06)',
              color: 'var(--text-subtle)',
              padding: '1px 7px',
              borderRadius: '999px',
              minWidth: '20px',
              textAlign: 'center',
            }}
          >
            {tasks.length}
          </span>
        </div>

        <button
          onClick={() => onQuickAddTask(status)}
          style={{
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            color: 'var(--text-subtle)',
            padding: '3px 6px',
            borderRadius: 'var(--radius-sm)',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '12px',
            fontWeight: 600,
          }}
          title={`Tambah issue di ${title}`}
          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'rgba(9, 30, 66, 0.08)')}
          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
        >
          <Plus size={14} />
        </button>
      </div>

      {/* Column Card List Container */}
      <div
        style={{
          padding: '4px 8px 12px 8px',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          flex: 1,
        }}
      >
        {tasks.map((task, index) => (
          <TaskCard
            key={task._id}
            task={task}
            projectKey={projectKey}
            index={index}
            onClick={() => onTaskClick(task)}
            onDragStart={onDragStart}
          />
        ))}

        {tasks.length === 0 && (
          <div
            style={{
              padding: '32px 12px',
              textAlign: 'center',
              border: '1px dashed var(--border-default)',
              borderRadius: 'var(--radius-sm)',
              color: 'var(--text-muted)',
              fontSize: '12px',
              backgroundColor: 'rgba(255, 255, 255, 0.4)',
            }}
          >
            Tarik issue ke sini
          </div>
        )}
      </div>
    </div>
  );
};
