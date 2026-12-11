import React from 'react';
import {
  Menu,
  X,
  Folder,
  FolderOpen,
  FileText,
  ChevronDown,
  ChevronRight,
  Settings,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { ModuleDefinition } from '../../registry/ModuleRegistry';
import { SIDEBAR_TREE_NODES, type MenuNode } from './sidebarTreeConfig';

interface SidebarNavigationProps {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  activeRegistry: ModuleDefinition[];
  activeModuleIds: string[];
  activeModuleId: string | undefined;
  isSettingsOpen: boolean;
  expandedNodes: Record<string, boolean>;
  onToggleFolder: (folderId: string) => void;
  onSelectModule: (mod: ModuleDefinition) => void;
  onNodeClick: (node: MenuNode) => void;
  onOpenSettings: () => void;
}

export const SidebarNavigation: React.FC<SidebarNavigationProps> = ({
  sidebarOpen,
  setSidebarOpen,
  activeRegistry,
  activeModuleIds,
  activeModuleId,
  isSettingsOpen,
  expandedNodes,
  onToggleFolder,
  onSelectModule,
  onNodeClick,
  onOpenSettings,
}) => {
  const isNodeVisible = (node: MenuNode): boolean => {
    if (node.type === 'module') {
      return node.moduleId ? activeModuleIds.includes(node.moduleId) : true;
    }
    if (node.type === 'folder' || node.type === 'step') {
      return node.children ? node.children.some(isNodeVisible) : false;
    }
    return true;
  };

  const renderNode = (node: MenuNode, index = 0): React.ReactNode => {
    if (node.type === 'step') {
      const visibleChildren = node.children?.filter(isNodeVisible) || [];
      return (
        <div key={node.id} className="mt-1 mb-1 first:mt-0">
          {index > 0 && <div className="h-px bg-[#243454] my-3 mx-2" />}
          <div className="space-y-1">
            {visibleChildren.map((child, idx) => renderNode(child, idx))}
          </div>
        </div>
      );
    }

    if (node.type === 'folder') {
      const isExpanded = !!expandedNodes[node.id];
      const FolderIcon = isExpanded ? FolderOpen : Folder;
      const visibleChildren = node.children?.filter(isNodeVisible) || [];
      return (
        <div key={node.id} className="flex flex-col">
          <button
            type="button"
            onClick={() => onToggleFolder(node.id)}
            aria-expanded={isExpanded}
            className="adaptive-control group flex items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-[#162544] transition-colors cursor-pointer"
          >
            {isExpanded ? (
              <ChevronDown size={15} className="text-slate-400 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronRight size={15} className="text-slate-400 shrink-0" aria-hidden="true" />
            )}
            <FolderIcon size={16} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span className="text-sm font-extrabold text-slate-100 truncate">{node.name}</span>
          </button>
          {isExpanded && visibleChildren.length > 0 && (
            <div className="flex flex-col pl-4 space-y-1 mt-0.5">
              {visibleChildren.map((child, idx) => renderNode(child, idx))}
            </div>
          )}
        </div>
      );
    }

    const isCurrent = !isSettingsOpen && Boolean(node.moduleId && activeModuleId === node.moduleId);
    const LeafIcon = node.icon || FileText;

    return (
      <button
        key={node.id}
        type="button"
        onClick={() => onNodeClick(node)}
        aria-current={isCurrent ? 'page' : undefined}
        className={`adaptive-control flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
          isCurrent
            ? 'bg-[#FBBF24] text-[#05070a] font-extrabold'
            : 'text-slate-200 hover:bg-[#162544] font-bold'
        }`}
      >
        <LeafIcon
          size={16}
          className={isCurrent ? 'text-[#05070a] shrink-0' : 'text-[#FBBF24] shrink-0'}
          aria-hidden="true"
        />
        <span className="text-sm truncate">{node.name}</span>
      </button>
    );
  };

  return (
    <>
      {/* Persistent Fast-Access Icon Rail */}
      <aside
        aria-label="Quick Module Rail"
        className="w-[64px] bg-[#05070a] border-r border-[#F59E0B]/25 h-full flex flex-col items-center py-3 z-30 print:hidden shrink-0 select-none"
      >
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          aria-label={sidebarOpen ? 'Collapse navigation drawer' : 'Expand navigation drawer'}
          className={`w-11 h-11 flex items-center justify-center rounded-xl transition-all cursor-pointer mb-3 border ${
            sidebarOpen
              ? 'bg-[#FBBF24]/15 border-[#FBBF24]/50 text-[#FBBF24]'
              : 'bg-[#0b0f19] border-[#243454] text-slate-300 hover:text-white'
          }`}
          title={sidebarOpen ? 'Collapse Navigation' : 'Expand Navigation'}
        >
          <Menu size={20} aria-hidden="true" />
        </button>

        <div className="flex-1 flex flex-col items-center space-y-2 overflow-y-auto overflow-x-hidden custom-scroll w-full px-2">
          {activeRegistry.map((module) => {
            const isCurrent = !isSettingsOpen && activeModuleId === module.id;
            return (
              <button
                key={module.id}
                type="button"
                onClick={() => onSelectModule(module)}
                aria-label={module.name}
                title={module.name}
                className={`h-11 w-11 shrink-0 flex items-center justify-center rounded-xl transition-all cursor-pointer border ${
                  isCurrent
                    ? 'bg-[#FBBF24] border-[#F59E0B] text-[#05070a]'
                    : 'bg-transparent text-slate-300 hover:text-[#FBBF24] hover:bg-[#131B2F] border-transparent'
                }`}
              >
                <module.icon size={19} aria-hidden="true" />
              </button>
            );
          })}
        </div>

        {!sidebarOpen && (
          <button
            type="button"
            onClick={onOpenSettings}
            aria-pressed={isSettingsOpen}
            aria-label="Open Master Settings"
            title="Master Settings"
            className={`mt-2 h-11 w-11 shrink-0 flex items-center justify-center rounded-xl border transition-all cursor-pointer ${
              isSettingsOpen
                ? 'bg-[#FBBF24] border-[#F59E0B] text-[#05070a]'
                : 'bg-[#0b0f19] border-[#243454] text-slate-300 hover:text-[#FBBF24]'
            }`}
          >
            <Settings size={19} aria-hidden="true" />
          </button>
        )}
      </aside>

      {/* Collapsible Folder Tree Drawer */}
      <AnimatePresence initial={false}>
        {sidebarOpen && (
          <motion.aside
            aria-label="Navigation Modules"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 292, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 220 }}
            className="bg-[#0b0f19] border-r border-[#F59E0B]/25 h-full flex flex-col z-20 print:hidden relative overflow-hidden shrink-0"
          >
            <div className="p-4 flex items-center justify-between border-b border-[#243454] shrink-0">
              <div className="flex items-center gap-2.5 select-none">
                <img
                  src="/assets/logo/cem_logo.png"
                  alt="Cascadia EM Seal"
                  className="h-8 w-auto object-contain"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
                <span className="font-sans font-extrabold text-sm tracking-wide text-[#FBBF24]">
                  CASCADIA EM
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close navigation drawer"
                className="p-2 rounded-lg bg-[#131B2F] border border-[#2c3e66] text-slate-200 hover:border-[#FBBF24] cursor-pointer"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-1 custom-scroll">
              {SIDEBAR_TREE_NODES.filter(isNodeVisible).map((node, idx) => renderNode(node, idx))}
            </nav>

            <div className="p-3 border-t border-[#243454] shrink-0">
              <button
                type="button"
                onClick={onOpenSettings}
                aria-pressed={isSettingsOpen}
                className={isSettingsOpen ? 'eoc-button-primary adaptive-control w-full text-sm' : 'eoc-button adaptive-control w-full text-sm'}
              >
                <Settings size={16} aria-hidden="true" />
                <span>Master Settings</span>
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
};
