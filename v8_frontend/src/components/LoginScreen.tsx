import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, ShieldAlert, Key, User, Sun, Moon } from 'lucide-react';
import { motion } from 'framer-motion';
import { auth } from '../services/Firebase';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { performBreakGlassLogin, saveOperatorSession } from '../services/auth/rbac';
import type { IcsRole } from '../db/types';
import { BrandAttributionFooter } from './shell/BrandAttributionFooter';
import { CEM_BRANDING } from '../config/branding';
import { OPERATOR_POSITIONS, usePosition, type PositionId } from '../context/PositionContext';
import { useTheme } from '../context/ThemeContext';
import { useExercise } from '../context/ExerciseContext';
import { useLocalLedger } from '../db/useLocalLedger';
import { registerEmergencyWorker } from '../modules/eocOperations/eocOpsStore';

interface LoginScreenProps {
  onLoginSuccess: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const { selectPosition, setActiveIncidentId } = usePosition();
  const { theme, toggleTheme } = useTheme();
  const { exerciseFlag } = useExercise();
  const ledger = useLocalLedger();
  const scopedIncidents = ledger.incidents.filter((i) => i.is_exercise === exerciseFlag);

  const [operatorName, setOperatorName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedPositionId, setSelectedPositionId] = useState<PositionId>('watch-officer');
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>(scopedIncidents[0]?.id || '');
  const [autoCheckInWorker, setAutoCheckInWorker] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [agreeUla, setAgreeUla] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showBreakGlass, setShowBreakGlass] = useState(false);
  const [bgRole, setBgRole] = useState<IcsRole>('ADMIN');
  const [bgJustification, setBgJustification] = useState('');

  const selectedSeat =
    OPERATOR_POSITIONS.find((p) => p.id === selectedPositionId) || OPERATOR_POSITIONS[0];

  const finalizeSeatAssignment = (actorId: string, displayName: string) => {
    selectPosition(selectedSeat.id);
    const incidentId = selectedIncidentId || scopedIncidents[0]?.id || 'default';
    if (selectedIncidentId) {
      setActiveIncidentId(selectedIncidentId);
    }
    if (autoCheckInWorker) {
      registerEmergencyWorker({
        exerciseFlag,
        incidentId,
        fullName: displayName,
        agencyOrDiscipline: selectedSeat.section,
        assignedPosition: selectedSeat.title,
        badgeNumber: '',
        qualification: selectedSeat.esfCode || selectedSeat.section,
        contactInfo: actorId,
        checkInImmediately: true,
        actorId,
      });
    }
  };

  const handleBreakGlass = async () => {
    setErrorMessage(null);
    if (!agreeUla) {
      setErrorMessage('YOU MUST ACCEPT THE USER LICENSE AGREEMENT (ULA) TO PROCEED.');
      return;
    }
    const actor = email.trim() || 'duty.operator@cascadia-em.local';
    const display = operatorName.trim() || actor;
    const res = await performBreakGlassLogin(
      actor,
      bgRole,
      password || 'local-offline-passphrase',
      bgJustification || 'Local LAN / Offline EOC Watch Activation',
      exerciseFlag,
      display,
      selectedSeat.title
    );
    if (!res.ok) {
      setErrorMessage(res.error || 'BREAK-GLASS LOGIN FAILED.');
      return;
    }
    localStorage.setItem('cascadia_session_active', 'true');
    localStorage.setItem('cascadia_user_email', res.session!.actorId);
    finalizeSeatAssignment(res.session!.actorId, display);
    onLoginSuccess();
  };

  const isMockMode = import.meta.env.VITE_USE_MOCKS === 'true';

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password.trim()) {
      setErrorMessage('EMAIL AND PASSWORD FIELDS ARE REQUIRED.');
      return;
    }

    if (!agreeUla) {
      setErrorMessage('YOU MUST ACCEPT THE USER LICENSE AGREEMENT (ULA) TO PROCEED.');
      return;
    }

    setIsLoading(true);

    try {
      if (isMockMode) {
        const validMockEmail = email.trim().toLowerCase();
        if (
          (validMockEmail === 'dispatcher@cascadia-em.com' || validMockEmail === 'admin@cascadia-em.com') &&
          password === 'cascadia2026'
        ) {
          const display = operatorName.trim() || validMockEmail;
          const assignedRole: IcsRole =
            validMockEmail === 'admin@cascadia-em.com' ? 'ADMIN' : selectedSeat.icsRole;
          saveOperatorSession({
            actorId: validMockEmail,
            displayName: display,
            role: assignedRole,
            authMethod: 'OIDC_SSO',
            authenticatedAt: new Date().toISOString(),
            assignedSeatTitle: selectedSeat.title,
          });
          localStorage.setItem('cascadia_session_active', 'true');
          localStorage.setItem('cascadia_user_email', validMockEmail);
          if (validMockEmail === 'admin@cascadia-em.com') {
            localStorage.setItem('cascadia_admin_mode', 'true');
          }
          finalizeSeatAssignment(validMockEmail, display);
          setTimeout(() => {
            setIsLoading(false);
            onLoginSuccess();
          }, 500);
        } else {
          throw new Error('INVALID CREDENTIALS. USE MOCK EMAIL (dispatcher@cascadia-em.com / admin@cascadia-em.com) & PASSWORD (cascadia2026).');
        }
      } else {
        const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
        if (userCredential.user) {
          const actorEmail = userCredential.user.email || email.trim();
          const display = operatorName.trim() || userCredential.user.displayName || actorEmail;
          saveOperatorSession({
            actorId: actorEmail,
            displayName: display,
            role: selectedSeat.icsRole,
            authMethod: 'OIDC_SSO',
            authenticatedAt: new Date().toISOString(),
            assignedSeatTitle: selectedSeat.title,
          });
          localStorage.setItem('cascadia_session_active', 'true');
          localStorage.setItem('cascadia_user_email', actorEmail);
          finalizeSeatAssignment(actorEmail, display);
          setIsLoading(false);
          onLoginSuccess();
        }
      }
    } catch (err: any) {
      console.error('Authentication failure:', err);
      setErrorMessage(err.message || 'AUTHENTICATION FAILED. PLEASE VERIFY YOUR CREDENTIALS.');
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#0B1120] text-[#f8fafc] flex flex-col font-sans">
      <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-xl space-y-4">
        <nav aria-label="Onboarding steps" className="glass-card px-4 py-2.5 border-[#F59E0B]/30 flex flex-wrap items-center justify-between gap-2">
          <ol className="flex flex-wrap items-center justify-center gap-3 text-sm font-bold">
            <li aria-current="step" className="text-[#FBBF24]">1. Individual Sign-In &amp; Seat</li>
            <li aria-hidden="true" className="text-slate-500">→</li>
            <li className="text-slate-300">2. Incident &amp; Tools</li>
          </ol>
          <button
            type="button"
            onClick={toggleTheme}
            className="eoc-button adaptive-control px-2.5 py-1 text-xs"
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? <Sun size={14} className="text-[#FBBF24]" aria-hidden="true" /> : <Moon size={14} aria-hidden="true" />}
            <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
          </button>
        </nav>

        <motion.div 
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full glass-card border-[#F59E0B]/35 p-6 sm:p-8 shadow-2xl"
        >
          {/* Header */}
          <div className="text-center border-b border-[#243454] pb-5 mb-6">
            <div className="flex justify-center mb-3">
              <div className="h-24 w-24 rounded-2xl bg-[#0b0f19] border border-[#F59E0B]/50 p-2 flex items-center justify-center">
                <img 
                  src={CEM_BRANDING.logoPath}
                  alt="Cascadia Emergency Management, LLC Seal" 
                  className="h-full w-full object-contain"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              </div>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#f8fafc]">
              {CEM_BRANDING.organization}
            </h1>
            <p className="text-sm font-bold mt-1 text-[#FBBF24]">
              Step 1: Operator Sign-In
            </p>
          </div>

        {/* Credentials Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          {/* Operator Full Name + Individual Seat & Incident Assignment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
            <div className="space-y-1">
              <label htmlFor="login-fullname" className="block text-sm font-bold text-slate-100">
                Operator Full Name / Call Sign
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                  <User size={16} aria-hidden="true" />
                </span>
                <input
                  id="login-fullname"
                  type="text"
                  value={operatorName}
                  onChange={(e) => setOperatorName(e.target.value)}
                  placeholder="e.g., Alex Rivera"
                  className="eoc-input adaptive-control pl-10"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="login-email" className="block text-sm font-bold text-slate-100">
                Operator Email Address
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                  <Mail size={16} aria-hidden="true" />
                </span>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@cascadia-em.com"
                  className="eoc-input adaptive-control pl-10"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
            <div className="space-y-1">
              <label htmlFor="login-incident" className="block text-sm font-bold text-slate-100">
                Active Incident / Mission
              </label>
              <select
                id="login-incident"
                value={selectedIncidentId}
                onChange={(e) => setSelectedIncidentId(e.target.value)}
                className="eoc-input adaptive-control text-sm"
              >
                {scopedIncidents.map((inc) => (
                  <option key={inc.id} value={inc.id}>
                    {inc.incident_number} — {inc.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="login-seat" className="block text-sm font-bold text-slate-100">
                Assigned Position / EOC Seat
              </label>
              <select
                id="login-seat"
                value={selectedPositionId}
                onChange={(e) => {
                  const nextId = e.target.value as PositionId;
                  setSelectedPositionId(nextId);
                  const found = OPERATOR_POSITIONS.find((p) => p.id === nextId);
                  if (found) setBgRole(found.icsRole);
                }}
                className="eoc-input adaptive-control text-sm"
              >
                <optgroup label="ICS / EOC Positions">
                  {OPERATOR_POSITIONS.filter((p) => p.group === 'ICS_EOC').map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.section})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Discipline, ESF & Partner Seats">
                  {OPERATOR_POSITIONS.filter((p) => p.group === 'DISCIPLINE_ESF').map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}{p.esfCode ? ` · ${p.esfCode}` : ''}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer text-left">
            <input
              type="checkbox"
              checked={autoCheckInWorker}
              onChange={(e) => setAutoCheckInWorker(e.target.checked)}
              className="h-4 w-4 accent-[#FBBF24]"
            />
            <span>Automatically check me in to the Emergency Worker Register and start Time on Duty clock</span>
          </label>

          {/* Password field */}
          <div className="space-y-1.5 text-left">
            <label htmlFor="login-password" className="block text-sm font-bold text-slate-100">
              Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                <Lock size={16} aria-hidden="true" />
              </span>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="eoc-input adaptive-control pl-10 pr-10"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-300 hover:text-white cursor-pointer"
              >
                {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </button>
            </div>
          </div>

          {/* ULA Agreement Box */}
          <div className="space-y-2 text-left">
            <div className="text-sm font-bold text-slate-100">
              User License Agreement (ULA)
            </div>
            <div className="h-32 overflow-y-auto p-3 bg-[#0d182e] border border-[#2e4570] rounded-lg text-xs leading-relaxed text-slate-300 space-y-2 custom-scroll">
              <div className="font-extrabold mb-1 border-b border-zinc-800 pb-1 uppercase" style={{ color: 'var(--cem-gold)' }}>
                Cascadia Emergency Management, LLC — Master User Agreement & Terms of Service
              </div>
              <p className="text-[10px] text-zinc-400 font-bold uppercase">
                Includes Hold Harmless, Mandatory Disclosures, FEMA-Compliance Framework, and Absolute Release from Liability
              </p>
              <div className="text-[10px] text-zinc-400 space-y-1 py-1 border-b border-dashed border-zinc-800">
                <div><strong>Developer/Licensor:</strong> Cascadia Emergency Management, LLC (Registered Washington State LLC)</div>
                <div><strong>Chief Executive Officer:</strong> Michael B. Fearnehough, Chief</div>
                <div><strong>Contact:</strong> 206-786-5300 | www.cascadia-em.com</div>
                <div><strong>Jurisdiction:</strong> Snohomish County, Washington, USA</div>
                <div><strong>Effective Date:</strong> June 1, 2026</div>
              </div>
              
              <div className="p-2 bg-red-950/80 border border-red-800 text-red-300 text-[10px] font-black rounded uppercase">
                CRITICAL LEGAL NOTICE — READ BEFORE PROCEEDING
              </div>
              <p className="text-[10px] italic text-zinc-300">
                THIS IS A BINDING LEGAL AGREEMENT. BY LOGGING INTO THE APPLICATION, WEBSITES, PORTALS, OR ACCESSING STANDALONE MOBILE OR OFFLINE VERSIONS OF THE SYSTEM (COLLECTIVELY, THE "SOFTWARE"), YOU AFFIRM, ACKNOWLEDGE, AND AGREE TO BE BOUND BY ALL TERMS, CONDITIONS, LIABILITY WAIVERS, AND INDEMNIFICATION REQUIREMENTS CONTAINED HEREIN. IF YOU DO NOT AGREE, DISCONTINUE USE IMMEDIATELY.
              </p>
              
              <p>
                <strong>1. PARTIES AND SCOPE OF APPLICATION:</strong> This Master User Agreement and Terms of Service (the "Agreement") is executed by and between Cascadia Emergency Management, LLC ("Company," "Developer," "Licensor"), a registered limited liability company in Snohomish County, Washington, and any entity, agency, organization, group, or individual accessing, deploying, or utilizing the emergency management software application (the "User," "Licensee," "Subscriber"). Eligible licensing classes include: federal, state, county, and municipal governmental agencies; federally recognized Native American Tribes and tribal nations; private corporations and NGOs; VOADs; organized citizen groups; event organizers; and individual operational field assets.
              </p>
              
              <p>
                <strong>2. MANDATORY AFFIRMATION AND Mechanism of Consent:</strong> The Developer utilizes strict "click-wrap" affirmation procedures. Digital consent is an absolute prerequisite to unlocking system access. Online/SSO demands an explicit "I Agree" checkbox. Standalone offline variants are hardcoded directly into the localized software binary; synchronization or boot-up caches a cryptographic token verifying consent. Disconnected usage constitutes full operational acceptance.
              </p>
              
              <p>
                <strong>3. NATURE OF EMERGENCY SOFTWARE & WARRANTY DISCLAIMER:</strong> THE SOFTWARE IS PROVIDED ON AN "AS IS" AND "AS AVAILABLE" BASIS WITH ALL FAULTS. TO THE MAXIMUM EXTENT PERMITTED BY LAW, CASCADIA EMERGENCY MANAGEMENT, LLC DISCLAIMS ALL WARRANTIES, EXPRESS, IMPLIED, OR STATUTORY, INCLUDING BUT NOT LIMITED TO IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AVAILABILITY, SYSTEM UPTIME, ACCURACY OF GEOSPATIAL DATA, LATENCY, SECURE TRANSMISSION, OR NON-INFRINGEMENT. Emergency response occurs in volatile, unpredictable, and hazardous environments prone to anomalies, dropouts, and collapse. The Developer does not warrant that the Software will remain functional during a catastrophic incident, solar flare, power failure, or cyber warfare. Users must maintain secondary analog backup systems.
              </p>
              
              <p>
                <strong>4. COMPREHENSIVE RELEASE FROM LIABILITY AND WAIVER OF TORT:</strong> UNDER NO LEGAL THEORY—WHETHER IN CONTRACT, TORT (INCLUDING ACTIVE OR PASSIVE NEGLIGENCE), STRICT LIABILITY, PRODUCT LIABILITY, STATUTORY VIOLATION, OR OTHERWISE—SHALL CASCADIA EMERGENCY MANAGEMENT, LLC, ITS MEMBERS, OFFICERS (INCLUDING CHIEF MICHAEL B. FEARNEHOUGH), EMPLOYEES, AGENTS, OR RETAINED DEVELOPERS BE LIABLE TO THE USER OR ANY THIRD PARTY FOR ANY LOSS OF LIFE, PERSONAL INJURY, PROPERTY DAMAGE, DATA DESTRUCTION, CIVIL LIABILITY COSTS, OR INDIRECT, CONSEQUENTIAL, INCIDENTAL, SPECIAL, OR PUNITIVE DAMAGES ARISING DIRECTLY OR INDIRECTLY OUT OF THE USE, MISUSE, TIMELINESS, INABILITY TO USE, OR OPERATIONAL FAILURE OF THE SOFTWARE. This release encompasses errors in emergency telemetry, GIS mapping, offline relational database sync delays, routing failures, or unauthorized security intrusions.
              </p>
              
              <p>
                <strong>5. BROAD HOLD HARMLESS AND INDEMNIFICATION AGREEMENT:</strong> The User, on behalf of itself, its parent agency, its subordinate operational staff, and its successors, agrees to fully indemnify, defend, and hold harmless Cascadia Emergency Management, LLC, its corporate members, and Chief Michael B. Fearnehough from and against any and all claims, lawsuits, liabilities, losses, judgments, damages, administrative fines, penalties, costs, and expenses (including reasonable attorneys' fees at trial and on appeal) arising out of or resulting from the User's operational deployment, utilization, or configuration of the Software, data entry/human errors, third-party claims, or data security breaches triggered by weak local credentials or lost devices.
              </p>
              
              <p>
                <strong>6. FEMA-COMPLIANCE FRAMEWORK AND DISCLAIMERS:</strong> The Software is configured to support information gathering and records management in compliance with standard FEMA, NIMS, and ICS forms and grant reporting tracking frameworks. However, the Developer provides no formal guarantee of federal regulatory approval, reimbursement eligibility, or statutory audit satisfaction. The User retains absolute, un-delegable responsibility to verify that all inputs, logs, and formulas conform to administrative rules. Cascadia Emergency Management, LLC shall not be responsible if a federal or state auditing body denies funding or claws back disaster assistance grants.
              </p>
              
              <p>
                <strong>7. HIPAA, PROTECTED HEALTH INFORMATION (PHI), AND PRIVACY:</strong> The Software may catalog casualty metrics, patient tracking logs, or evacuation metadata during response operations. Cascadia Emergency Management, LLC acts purely as an un-nuanced technology conduit and software pipeline provider, and does not actively curate or review data sets. Unless an explicit, separate Business Associate Agreement (BAA) is executed, the User represents and warrants it will not input PHI governed by HIPAA in a manner that violates federal law. The User assumes total responsibility for establishing proper administrative, physical, and technical safeguards.
              </p>
              
              <p>
                <strong>8. SPECIAL CONSIDERATIONS FOR SOVEREIGN TRIBAL NATIONS:</strong> Where the User is a federally recognized Native American Tribe or Tribal Organization ("Tribal User"), the Tribal User explicitly acknowledges that this Agreement is a commercial contract for software services. To the extent legally permitted, the Tribal User agrees that its voluntary deployment of the Software constitutes a limited waiver of sovereign immunity solely for the purpose of resolving contractual disputes, enforcement of the indemnification clauses, or adherence to the collection provisions.
              </p>
              
              <p>
                <strong>9. DATA OWNERSHIP, SECURITY, AND OFFLINE SYNCHRONIZATION RISKS:</strong> All operational data, telemetry logs, and incident tracking repositories entered into the Software remain the exclusive property of the User or the initiating public safety agency. The Developer claims no intellectual property over User content. However, the User recognizes that mobile offline databases store data locally on individual devices. If a device is captured, destroyed, or lost in the field prior to server sync, the data is unrecoverable. The Developer accepts zero liability for data lost due to device destruction or local cache purges.
              </p>
              
              <p>
                <strong>10. GOVERNING LAW, VENUE, AND DISPUTE RESOLUTION:</strong> This Agreement shall be governed by, construed, and enforced in accordance with the laws of the State of Washington. Any legal action, suit, mediation, or judicial proceeding must be initiated and maintained exclusively in a court of competent jurisdiction located within Snohomish County, Washington.
              </p>
              
              <p>
                <strong>11. SEVERABILITY AND INTEGRATION:</strong> If any provision of this Agreement is declared invalid, illegal, or unenforceable, such invalidity shall not affect the validity or enforceability of any other provision. The remaining clauses shall remain in full force and effect. This document represents the entire operational agreement, superseding any prior verbal representations or collateral.
              </p>
            </div>
            <label htmlFor="login-ula-accept" className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
              <input
                id="login-ula-accept"
                type="checkbox"
                checked={agreeUla}
                onChange={(e) => setAgreeUla(e.target.checked)}
                className="mt-0.5 h-5 w-5 accent-[#e0a905] cursor-pointer"
              />
              <span className="text-sm font-semibold text-slate-100 leading-snug">
                I accept the Cascadia Emergency Management User License Agreement.
              </span>
            </label>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <motion.div 
              role="alert"
              initial={{ scale: 0.98, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="p-3 bg-red-950/90 border border-red-700 text-red-100 text-sm font-semibold rounded-lg flex items-start gap-2 text-left"
            >
              <ShieldAlert size={18} className="shrink-0 mt-0.5 text-red-300" aria-hidden="true" />
              <span>{errorMessage}</span>
            </motion.div>
          )}

          {/* Action button */}
          <button
            type="submit"
            disabled={isLoading}
            className="eoc-button-primary adaptive-control w-full py-3 text-sm"
          >
            {isLoading ? (
              <span className="h-4 w-4 border-2 border-[#08101f] border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Key size={16} aria-hidden="true" />
                <span>Sign In &amp; Continue to Position Selection</span>
              </>
            )}
          </button>
        </form>

        {/* Offline Local Sign-In (Audited Break-Glass Access) */}
        <div className="mt-5 pt-4 border-t border-[#273b61] space-y-3 text-left">
          <button
            type="button"
            onClick={() => setShowBreakGlass((prev) => !prev)}
            className="eoc-button adaptive-control w-full text-sm"
          >
            {showBreakGlass ? 'Hide Offline Local Sign-In' : 'Offline Sign-In (When Internet Is Unavailable)'}
          </button>

          {showBreakGlass && (
            <div className="space-y-3 p-4 rounded-lg bg-[#0d182e] border border-[#2e4570]">
              <p className="text-xs text-slate-200 leading-relaxed">
                Use offline break-glass access when network sign-in is unreachable. Your role and reason are recorded automatically in the local audit log.
              </p>
              <div>
                <label htmlFor="login-bg-role" className="block text-xs font-bold text-slate-100 mb-1">
                  Assigned ICS Access Level
                </label>
                <select
                  id="login-bg-role"
                  value={bgRole}
                  onChange={(e) => setBgRole(e.target.value as IcsRole)}
                  className="eoc-input adaptive-control text-sm"
                >
                  <option value="ADMIN">Administration (Full System Access)</option>
                  <option value="EOC_MANAGER">Duty Supervisor / EOC Manager</option>
                  <option value="WATCH_OFFICER">Watch Officer</option>
                  <option value="FINANCE">Finance Section</option>
                  <option value="PIO">Public Information Officer (PIO)</option>
                  <option value="FIELD_RESPONDER">Field Responder</option>
                  <option value="LIAISON_READ_ONLY">Agency Liaison (Read-Only)</option>
                </select>
              </div>
              <div>
                <label htmlFor="login-bg-reason" className="block text-xs font-bold text-slate-100 mb-1">
                  Reason for Offline Access
                </label>
                <input
                  id="login-bg-reason"
                  type="text"
                  value={bgJustification}
                  onChange={(e) => setBgJustification(e.target.value)}
                  placeholder="e.g., Local network EOC activation during internet outage"
                  className="eoc-input adaptive-control text-sm"
                />
              </div>
              <button
                type="button"
                onClick={handleBreakGlass}
                className="eoc-button-primary adaptive-control w-full text-sm"
              >
                Continue with Offline Access
              </button>
            </div>
          )}
        </div>

        {/* Offline dev notification helper */}
        {isMockMode && (
          <div className="mt-4 pt-3 border-t border-dashed border-[#273b61] text-center">
            <span className="text-xs text-slate-300">
              Demo credentials: dispatcher@cascadia-em.com / cascadia2026
            </span>
          </div>
        )}
      </motion.div>
      </div>
      </div>
      <BrandAttributionFooter />
    </div>
  );
};
