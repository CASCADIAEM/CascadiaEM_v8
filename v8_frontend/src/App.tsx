import React, { useState, useEffect, Suspense } from 'react';
import { Settings, Lock } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { EOC_MODULE_REGISTRY, type ModuleDefinition } from './registry/ModuleRegistry';
import { dataBus } from './services/DataBus';
import { useAdminEngine } from './services/AdminEngineService';
import { LoginScreen } from './components/LoginScreen';
import { LogoutScreen } from './components/LogoutScreen';
import { OperationModeBanner } from './components/shell/OperationModeBanner';
import { MissionPositionHub } from './components/shell/MissionPositionHub';
import { BrandAttributionFooter } from './components/shell/BrandAttributionFooter';
import { SidebarNavigation } from './components/shell/SidebarNavigation';
import { SystemNotesDrawer } from './components/shell/SystemNotesDrawer';
import { PinnedNoticeBanner } from './components/shell/PinnedNoticeBanner';
import { DEFAULT_ACTIVE_MODULE_IDS, type MenuNode } from './components/shell/sidebarTreeConfig';
import { MasterSettingsView } from './modules/settings/MasterSettingsView';
import { useExercise } from './context/ExerciseContext';
import { OPERATOR_POSITIONS, usePosition, type OperatorPosition } from './context/PositionContext';
import { localLedger } from './db/localLedger';
import { useLocalLedger } from './db/useLocalLedger';
import { generateUuidV7 } from './db/uuidv7';
import {
  canPerform,
  getActiveOperatorSession,
  getModuleAccess,
  resolveOperatorDisplayName,
  SESSION_CHANGE_EVENT,
  type OperatorSession,
} from './services/auth/rbac';
import { toggleNoticePin, useEocOpsState } from './modules/eocOperations/eocOpsStore';
import { SIGNAL_MAP_FLY_TO_EVENT } from './modules/watchOfficer/signalMapTarget';
import { NAVIGATE_MODULE_EVENT } from './modules/watchOfficer/watchReportDraftStore';

const ParticipantPortalContainer = React.lazy(
  () => import('./modules/ParticipantPortal/ParticipantPortalContainer')
);

const App: React.FC = () => {
  const { isAdminMode, setAdminMode } = useAdminEngine();
  const { isExerciseMode, exerciseFlag, setExerciseMode } = useExercise();
  const {
    position,
    activeIncidentId,
    showHomeHub,
    selectPosition,
    setActiveIncidentId,
    openHomeHub,
    closeHomeHub,
    clearPosition,
  } = usePosition();
  const ledgerSnapshot = useLocalLedger();
  const { notices } = useEocOpsState(exerciseFlag);
  const pinnedNotices = notices.filter((n) => n.pinnedOnScreen);

  const [isCanoePortalOnly, setIsCanoePortalOnly] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [operatorSession, setOperatorSession] = useState<OperatorSession>(() =>
    getActiveOperatorSession()
  );
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(
    () => localStorage.getItem('cascadia_session_active') === 'true'
  );
  const [showLogoutScreen, setShowLogoutScreen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [activeModuleIds, setActiveModuleIds] = useState<string[]>(DEFAULT_ACTIVE_MODULE_IDS);
  const [activeModule, setActiveModule] = useState<ModuleDefinition | null>(null);
  const [systemTime, setSystemTime] = useState<string>('');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({
    'wave1-core-folder': true,
    'weather-hazards-folder': true,
    'mission-setup-folder': false,
    'watch-center-folder': false,
    'alert-notification-folder': false,
  });
  const [previewSheetNode, setPreviewSheetNode] = useState<MenuNode | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const syncSession = () => setOperatorSession(getActiveOperatorSession());
    const onFlyToSignalMap = () => {
      const gisMod = EOC_MODULE_REGISTRY.find((m) => m.id === 'gis-cop-suite');
      if (!gisMod) return;
      setActiveModuleIds((prev) => (prev.includes(gisMod.id) ? prev : [...prev, gisMod.id]));
      setIsSettingsOpen(false);
      setActiveModule(gisMod);
      closeHomeHub();
    };
    const onNavigateModule = (event: Event) => {
      const targetId = (event as CustomEvent<{ moduleId?: string }>).detail?.moduleId;
      if (!targetId) return;
      const targetMod = EOC_MODULE_REGISTRY.find((m) => m.id === targetId);
      if (!targetMod) return;
      setActiveModuleIds((prev) => (prev.includes(targetMod.id) ? prev : [...prev, targetMod.id]));
      setIsSettingsOpen(false);
      setActiveModule(targetMod);
      closeHomeHub();
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener(SESSION_CHANGE_EVENT, syncSession);
    window.addEventListener('storage', syncSession);
    window.addEventListener(SIGNAL_MAP_FLY_TO_EVENT, onFlyToSignalMap);
    window.addEventListener(NAVIGATE_MODULE_EVENT, onNavigateModule);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener(SESSION_CHANGE_EVENT, syncSession);
      window.removeEventListener('storage', syncSession);
      window.removeEventListener(SIGNAL_MAP_FLY_TO_EVENT, onFlyToSignalMap);
      window.removeEventListener(NAVIGATE_MODULE_EVENT, onNavigateModule);
    };
  }, [closeHomeHub]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isPortalQuery =
      params.get('module') === 'participant-portal' || params.get('module') === 'team-alerts';
    const isPortalRoleQuery = ['participant', 'responder', 'volunteer'].includes(
      params.get('role') || ''
    );
    const isMobileQuery = ['participant', 'volunteer', 'responder', 'first-responder'].includes(
      params.get('mobile') || ''
    );
    const isEocOverride = params.get('eoc') === 'true' || params.get('ic') === 'true';
    let isSavedPortal = false;
    const savedProfileRaw = localStorage.getItem('cem_safety_user_profile');
    if (savedProfileRaw && !isEocOverride) {
      try {
        const parsed = JSON.parse(savedProfileRaw);
        if (['tier_1', 'tier_2_vol', 'tier_2_resp'].includes(parsed.tier)) {
          isSavedPortal = true;
        }
      } catch {
        // Ignore malformed local profile
      }
    }
    if ((isPortalQuery || isPortalRoleQuery || isMobileQuery || isSavedPortal) && !isEocOverride) {
      setIsCanoePortalOnly(true);
    }

    const updateTime = () => {
      const now = new Date();
      setSystemTime(
        `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
          now.getDate()
        ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes()
        ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const activeRegistry = EOC_MODULE_REGISTRY.filter((m) => activeModuleIds.includes(m.id));
    if (activeRegistry.length === 0) {
      setActiveModule(null);
      return;
    }
    const requestedModuleId = new URLSearchParams(window.location.search).get('module');
    if (requestedModuleId) {
      const match = EOC_MODULE_REGISTRY.find((m) => m.id === requestedModuleId);
      if (match) {
        if (!activeModuleIds.includes(match.id)) {
          setActiveModuleIds((prev) => [...prev, match.id]);
        }
        setActiveModule(match);
        return;
      }
    }
    if (!activeModule || !activeModuleIds.includes(activeModule.id)) {
      const defaultMod =
        activeRegistry.find((m) => m.id === position?.defaultModuleId) ||
        activeRegistry.find((m) => m.id === 'watch-officer-desk') ||
        activeRegistry[0];
      setActiveModule(defaultMod);
    }
  }, [activeModuleIds, activeModule, position?.defaultModuleId]);

  const handleToggleExerciseMode = (next: boolean, exerciseTitle?: string) => {
    setExerciseMode(next, exerciseTitle);
    localLedger.appendAudit({
      tenant_id: localLedger.getTenantId(),
      is_exercise: next ? 1 : 0,
      event_type: 'MODE_SWITCH',
      entity_table: 'tenants',
      entity_id: localLedger.getTenantId(),
      actor_id: operatorSession.actorId,
      source_type: 'Human-Verified',
      before_json: JSON.stringify({ isExerciseMode: !next }),
      after_json: JSON.stringify({ isExerciseMode: next, exerciseTitle: exerciseTitle || null }),
    });
  };

  const handleLogout = async () => {
    try {
      const { auth } = await import('./services/Firebase');
      await auth.signOut();
    } catch {
      // Continue local logout cleanly offline
    }
    localStorage.removeItem('cascadia_session_active');
    localStorage.removeItem('cascadia_user_email');
    localStorage.removeItem('cascadia_admin_mode');
    localStorage.removeItem('cascadia_admin_shelf_open');
    localStorage.removeItem('cascadia_active_module');
    setIsLoggedIn(false);
    setIsSettingsOpen(false);
    clearPosition();
    setShowLogoutScreen(true);
  };

  const toggleModuleId = (id: string) => {
    setActiveModuleIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const handleSelectModule = (mod: ModuleDefinition) => {
    setIsSettingsOpen(false);
    setActiveModule(mod);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  };

  const handleNodeClick = (node: MenuNode) => {
    if (node.type === 'folder') {
      setExpandedNodes((prev) => ({ ...prev, [node.id]: !prev[node.id] }));
    } else if (node.moduleId) {
      const found = EOC_MODULE_REGISTRY.find((m) => m.id === node.moduleId);
      if (found) {
        if (!activeModuleIds.includes(node.moduleId)) {
          setActiveModuleIds((prev) => [...prev, node.moduleId!]);
        }
        handleSelectModule(found);
      }
    } else {
      setPreviewSheetNode(node);
    }
  };

  const scopedIncidents = ledgerSnapshot.incidents.filter((i) => i.is_exercise === exerciseFlag);
  const activeIncident = scopedIncidents.find((i) => i.id === activeIncidentId) || scopedIncidents[0];

  const handleCreateIncident = (name: string, nimsType: string) => {
    const id = generateUuidV7();
    const year = new Date().getFullYear();
    const num = `${isExerciseMode ? 'EX' : 'CEM'}-${year}-${String(scopedIncidents.length + 1).padStart(4, '0')}`;
    const now = new Date().toISOString();
    localLedger.upsertIncident(
      {
        id,
        tenant_id: localLedger.getTenantId(),
        is_exercise: exerciseFlag,
        incident_number: num,
        name,
        phase: isExerciseMode ? 'READINESS_RESPONSE' : 'STEADY_STATE',
        status: 'ACTIVE',
        nims_type: nimsType,
        ics_command_json: '{}',
        opened_at: now,
        closed_at: null,
        updated_at: now,
        version: 1,
        actor_id: operatorSession.actorId,
        source_type: 'Human-Verified',
      },
      operatorSession.actorId
    );
    setActiveIncidentId(id);
  };

  const handleOpenModuleFromHub = (mod: ModuleDefinition) => {
    if (!position) selectPosition(OPERATOR_POSITIONS[0].id);
    if (!activeModuleIds.includes(mod.id)) {
      setActiveModuleIds((prev) => [...prev, mod.id]);
    }
    setIsSettingsOpen(false);
    setActiveModule(mod);
    closeHomeHub();
  };

  if (showLogoutScreen) {
    return (
      <LogoutScreen
        onReset={() => {
          setShowLogoutScreen(false);
          window.location.reload();
        }}
      />
    );
  }

  if (!isLoggedIn) {
    return <LoginScreen onLoginSuccess={() => setIsLoggedIn(true)} />;
  }

  if (isCanoePortalOnly) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#0B1120] flex items-center justify-center text-slate-200 font-bold text-base">
            Initializing Field Safety Portal...
          </div>
        }
      >
        <ParticipantPortalContainer />
      </Suspense>
    );
  }

  const activeRegistry = EOC_MODULE_REGISTRY.filter((m) => activeModuleIds.includes(m.id));
  const effectivePosition = position || OPERATOR_POSITIONS[0];
  const recommendedModules = effectivePosition.recommendedModuleIds
    .map((id) => EOC_MODULE_REGISTRY.find((m) => m.id === id))
    .filter((m): m is ModuleDefinition => Boolean(m));

  const resolvedOperatorName = resolveOperatorDisplayName(operatorSession);

  if (!position || showHomeHub) {
    return (
      <MissionPositionHub
        operatorName={resolvedOperatorName}
        isExerciseMode={isExerciseMode}
        currentPosition={position}
        incidents={scopedIncidents}
        activeIncident={activeIncident}
        recommendedModules={recommendedModules}
        onSelectPosition={(chosen: OperatorPosition) => selectPosition(chosen.id)}
        onSelectIncident={setActiveIncidentId}
        onCreateIncident={handleCreateIncident}
        onOpenModule={handleOpenModuleFromHub}
        onToggleExercise={handleToggleExerciseMode}
      />
    );
  }

  const activeAccess = activeModule ? getModuleAccess(operatorSession.role, activeModule.id) : null;

  return (
    <div className="flex h-[100dvh] print:h-auto bg-[#0B1120] overflow-hidden print:overflow-visible text-[#f8fafc] font-sans selection:bg-[#FBBF24] selection:text-[#05070a]">
      <div className="flex-1 flex flex-col h-[100dvh] print:h-auto overflow-hidden print:overflow-visible min-w-0">
        <OperationModeBanner
          actorId={operatorSession.actorId}
          operatorName={resolvedOperatorName}
          canUpdateActivation={canPerform(operatorSession.role, 'MANAGE_ACTIVATION')}
          positionTitle={position.title}
          missionName={activeIncident?.name || 'Cascadia Watch Center'}
          activeModuleId={activeModule?.id}
          recommendedModules={recommendedModules}
          isSettingsOpen={isSettingsOpen}
          onSelectModule={handleSelectModule}
          onSwitchPosition={() => {
            setIsSettingsOpen(false);
            openHomeHub();
          }}
          onGoHome={() => {
            setIsSettingsOpen(false);
            openHomeHub();
          }}
          onOpenSettings={() => setIsSettingsOpen((prev) => !prev)}
        />

        {pinnedNotices.length > 0 && (
          <PinnedNoticeBanner
            notice={pinnedNotices[0]}
            canDismiss={canPerform(operatorSession.role, 'DISPATCH_GENERAL_NOTICE')}
            onDismiss={(id) => toggleNoticePin(exerciseFlag, id)}
          />
        )}

        <div className="flex-1 min-h-0 flex overflow-hidden print:overflow-visible">
          <SidebarNavigation
            sidebarOpen={sidebarOpen}
            setSidebarOpen={setSidebarOpen}
            activeRegistry={activeRegistry}
            activeModuleIds={activeModuleIds}
            activeModuleId={activeModule?.id}
            isSettingsOpen={isSettingsOpen}
            expandedNodes={expandedNodes}
            onToggleFolder={(id) => setExpandedNodes((prev) => ({ ...prev, [id]: !prev[id] }))}
            onSelectModule={handleSelectModule}
            onNodeClick={handleNodeClick}
            onOpenSettings={() => setIsSettingsOpen(true)}
          />

          <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-y-auto print:overflow-visible bg-[#0B1120] custom-scroll">
            <main
              id="main-workspace"
              tabIndex={-1}
              className="grow shrink-0 min-w-0 bg-[#0B1120] p-4 sm:p-6"
            >
              {isSettingsOpen ? (
                <MasterSettingsView
                  isOnline={isOnline}
                  syncStatus={isOnline ? 'SYNCED' : 'LOCAL_ONLY'}
                  operatorName={resolvedOperatorName}
                  roleLabel={operatorSession.role}
                  positionTitle={position.title}
                  missionName={activeIncident?.name || 'Cascadia Watch Center'}
                  systemTime={systemTime}
                  isBreakGlass={operatorSession.authMethod === 'LOCAL_BREAK_GLASS'}
                  activeModuleIds={activeModuleIds}
                  isAdminMode={isAdminMode}
                  canManageWorkspace={canPerform(operatorSession.role, 'MANAGE_APPLIANCE')}
                  onToggleExercise={handleToggleExerciseMode}
                  onToggleModuleId={toggleModuleId}
                  onToggleAdminEditor={() => {
                    setAdminMode(!isAdminMode);
                    dataBus.broadcast({
                      type: 'SYSTEM',
                      origin: 'ADMIN CORE',
                      payload: { message: `Label Editor set to: ${!isAdminMode}` },
                      severity: 'high',
                    });
                  }}
                  onGoHome={() => {
                    setIsSettingsOpen(false);
                    openHomeHub();
                  }}
                  onLogout={handleLogout}
                />
              ) : (
                <Suspense
                  fallback={
                    <div className="h-full flex items-center justify-center text-center p-12">
                      <div className="space-y-4">
                        <div className="w-10 h-10 border-2 border-t-[#FBBF24] border-[#131B2F] rounded-full animate-spin mx-auto" />
                        <p className="text-sm font-bold text-slate-300">Loading Workspace Module...</p>
                      </div>
                    </div>
                  }
                >
                  {activeModule ? (
                    <>
                      {activeAccess?.level === 'READ_ONLY' && (
                        <div
                          role="status"
                          className="mb-4 p-3.5 rounded-lg bg-amber-950/70 border border-[#F59E0B]/60 text-sm text-amber-100 flex items-center gap-2.5"
                        >
                          <Lock size={16} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
                          <span>
                            <strong>Read-Only Module Access ({operatorSession.role}):</strong>{' '}
                            {activeAccess.reason}
                          </span>
                        </div>
                      )}
                      <activeModule.component />
                    </>
                  ) : (
                    <div className="h-full flex items-center justify-center p-8">
                      <div className="text-center space-y-3 max-w-sm">
                        <Settings size={36} className="text-slate-400 mx-auto" aria-hidden="true" />
                        <h2 className="text-base font-extrabold text-slate-200">
                          No Active Module Selected
                        </h2>
                        <p className="text-sm text-slate-300">
                          Click Home or choose a tool from the sidebar to begin.
                        </p>
                      </div>
                    </div>
                  )}
                </Suspense>
              )}
            </main>
            <BrandAttributionFooter compact />
          </div>
        </div>
      </div>

      <AnimatePresence>
        {previewSheetNode && (
          <SystemNotesDrawer
            node={previewSheetNode}
            onClose={() => setPreviewSheetNode(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default App;
