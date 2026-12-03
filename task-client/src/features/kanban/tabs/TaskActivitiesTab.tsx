import React from 'react';
import type { Activity } from '../../../types';

interface TaskActivitiesTabProps {
  activities: Activity[];
}

export const TaskActivitiesTab: React.FC<TaskActivitiesTabProps> = ({ activities }) => {
  return (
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
  );
};
