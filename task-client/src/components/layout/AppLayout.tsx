import React, { useState, useEffect } from 'react';
import { Navbar } from './Navbar';
import { Sidebar, type ActiveTab } from './Sidebar';
import { ProjectSummaryView } from '../../features/summary/ProjectSummaryView';
import { KanbanBoard } from '../../features/kanban/KanbanBoard';
import { BacklogView } from '../../features/backlog/BacklogView';
import { TimelineView } from '../../features/timeline/TimelineView';
import { CalendarView } from '../../features/calendar/CalendarView';
import { ActivityHistoryView } from '../../features/history/ActivityHistoryView';
import { ProjectSettings } from '../../features/projects/ProjectSettings';
import { ProjectMembersModal } from '../../features/projects/ProjectMembersModal';
import { CreateTaskModal } from '../../features/kanban/CreateTaskModal';
import { TaskDetailModal } from '../../features/kanban/TaskDetailModal';
import { CommandPalette } from '../ui/CommandPalette';
import { useProject } from '../../context/ProjectContext';
import { api } from '../../api/apiClient';
import type { Task } from '../../types';

export const AppLayout: React.FC = () => {
  const [activeTab, setActiveTabState] = useState<ActiveTab>(() => {
    const savedTab = localStorage.getItem('workflow_active_tab') as ActiveTab;
    const validTabs: ActiveTab[] = ['summary', 'board', 'backlog', 'timeline', 'calendar', 'history', 'settings'];
    return validTabs.includes(savedTab) ? savedTab : 'board';
  });

  const setActiveTab = (tab: ActiveTab) => {
    setActiveTabState(tab);
    localStorage.setItem('workflow_active_tab', tab);
  };

  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [isMembersModalOpen, setIsMembersModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [globalSelectedTask, setGlobalSelectedTask] = useState<Task | null>(null);
  const [viewRefreshKey, setViewRefreshKey] = useState(0);
  const [tasks, setTasks] = useState<Task[]>([]);
  const { activeProject } = useProject();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('workflow_sidebar_collapsed') === 'true';
  });

  const handleToggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('workflow_sidebar_collapsed', String(next));
      return next;
    });
  };

  // Global Ctrl+K Shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Fetch tasks for CommandPalette search
  useEffect(() => {
    if (!activeProject) return;
    api.get<Task[]>(`/tasks?projectId=${activeProject._id}`).then((res) => {
      if (res.success && res.data) setTasks(res.data);
    });
  }, [activeProject, isCreateTaskOpen]);

  return (
    <div className="app-shell">
      {/* Top Navbar */}
      <Navbar
        onOpenCreateTaskModal={() => setIsCreateTaskOpen(true)}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onToggleMobileMenu={() => setIsMobileMenuOpen((prev) => !prev)}
      />

      {/* Main Workspace Frame (Sidebar + Active View) */}
      <div className="app-body">
        <div
          className={`mobile-drawer-backdrop${isMobileMenuOpen ? ' is-open' : ''}`}
          onClick={() => setIsMobileMenuOpen(false)}
          aria-hidden="true"
        />
        <Sidebar
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            setIsMobileMenuOpen(false);
          }}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={handleToggleSidebar}
          onOpenMembersModal={() => {
            setIsMembersModalOpen(true);
            setIsMobileMenuOpen(false);
          }}
          isMobileOpen={isMobileMenuOpen}
        />

        <main className="app-main">
          <div key={`${activeTab}-${viewRefreshKey}`} className="animate-page-enter" style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
            {activeTab === 'summary' && (
              <ProjectSummaryView onNavigateToBoard={() => setActiveTab('board')} />
            )}
            {activeTab === 'board' && (
              <KanbanBoard
                isCreateTaskOpen={isCreateTaskOpen}
                setIsCreateTaskOpen={setIsCreateTaskOpen}
              />
            )}
            {activeTab === 'backlog' && <BacklogView />}
            {activeTab === 'timeline' && <TimelineView />}
            {activeTab === 'calendar' && (
              <CalendarView onOpenCreateIssue={() => setIsCreateTaskOpen(true)} />
            )}
            {activeTab === 'history' && <ActivityHistoryView />}
            {activeTab === 'settings' && <ProjectSettings />}
          </div>
        </main>
      </div>

      {/* Project Members & RBAC Modal */}
      <ProjectMembersModal
        isOpen={isMembersModalOpen}
        onClose={() => setIsMembersModalOpen(false)}
      />

      {/* Command Palette Modal */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onNavigate={(tab) => setActiveTab(tab)}
        onOpenCreateIssue={() => setIsCreateTaskOpen(true)}
        tasks={tasks}
        onSelectTask={(task) => {
          setGlobalSelectedTask(task);
        }}
      />

      {/* Global Create Task Modal (when not on Board tab, which renders its own) */}
      {activeTab !== 'board' && (
        <CreateTaskModal
          isOpen={isCreateTaskOpen}
          onClose={() => setIsCreateTaskOpen(false)}
          onTaskCreated={(newTask) => {
            setTasks((prev) => [...prev, newTask]);
            setIsCreateTaskOpen(false);
            setViewRefreshKey((k) => k + 1);
          }}
        />
      )}

      {/* Global Task Detail Modal (from Command Palette) */}
      <TaskDetailModal
        isOpen={!!globalSelectedTask}
        onClose={() => setGlobalSelectedTask(null)}
        task={globalSelectedTask}
        onTaskUpdated={(updated) => {
          setTasks((prev) => prev.map((t) => (t._id === updated._id ? updated : t)));
          setGlobalSelectedTask(updated);
          setViewRefreshKey((k) => k + 1);
        }}
        onTaskDeleted={(taskId) => {
          setTasks((prev) => prev.filter((t) => t._id !== taskId));
          setGlobalSelectedTask(null);
          setViewRefreshKey((k) => k + 1);
        }}
      />
    </div>
  );
};
