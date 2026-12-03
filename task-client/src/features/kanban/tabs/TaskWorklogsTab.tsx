import React from 'react';
import { Clock } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Avatar } from '../../../components/ui/Avatar';
import type { User } from '../../../types';

export interface WorkLogItem {
  _id: string;
  user?: User;
  timeSpent: string;
  note: string;
  createdAt: string;
  minutes: number;
}

interface TaskWorklogsTabProps {
  workLogs: WorkLogItem[];
  totalLoggedMinutes: number;
  formatMinutes: (totalMinutes: number) => string;
  onOpenLogWork: () => void;
}

export const TaskWorklogsTab: React.FC<TaskWorklogsTabProps> = ({
  workLogs,
  totalLoggedMinutes,
  formatMinutes,
  onOpenLogWork,
}) => {
  return (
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
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          leftIcon={<Clock size={13} />}
          onClick={onOpenLogWork}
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
  );
};
