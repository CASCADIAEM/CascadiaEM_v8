import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, ShieldAlert, Key } from 'lucide-react';
import { motion } from 'framer-motion';
import { auth } from '../services/Firebase';
import { signInWithEmailAndPassword } from 'firebase/auth';

interface LoginScreenProps {
  onLoginSuccess: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreeUla, setAgreeUla] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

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
          localStorage.setItem('cascadia_session_active', 'true');
          localStorage.setItem('cascadia_user_email', validMockEmail);
          if (validMockEmail === 'admin@cascadia-em.com') {
            localStorage.setItem('cascadia_admin_mode', 'true');
          }
          setTimeout(() => {
            setIsLoading(false);
            onLoginSuccess();
          }, 800);
        } else {
          throw new Error('INVALID CREDENTIALS. USE MOCK EMAIL (dispatcher@cascadia-em.com / admin@cascadia-em.com) & PASSWORD (cascadia2026).');
        }
      } else {
        const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
        if (userCredential.user) {
          localStorage.setItem('cascadia_session_active', 'true');
          localStorage.setItem('cascadia_user_email', userCredential.user.email || '');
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
    <div className="min-h-screen bg-[#050505] text-[#f4f4f5] flex flex-col items-center justify-center p-4 sm:p-8 font-sans" style={{ '--tw-selection-color': 'var(--cem-gold)' } as React.CSSProperties}>
      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-lg bg-[#0c0c0e] border-2 border-zinc-800 rounded-lg p-6 sm:p-8 shadow-[0_0_60px_rgba(0,0,0,0.9)]"
      >
        {/* Header */}
        <div className="text-center border-b-2 border-zinc-800 pb-5 mb-6">
          <div className="flex justify-center mb-4">
            <img 
              src="/assets/logo/cem_logo.png" 
              alt="Cascadia Emergency Management Logo" 
              className="h-24 sm:h-28 w-auto object-contain"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          </div>
          <h1 className="text-base sm:text-lg md:text-xl font-black uppercase text-zinc-100 tracking-tight whitespace-nowrap font-sans">
            Cascadia Emergency Management
          </h1>
          <p className="text-xs font-bold tracking-widest uppercase mt-1.5" style={{ color: 'var(--cem-gold)' }}>
            User Login Portal
          </p>
        </div>

        {/* Credentials Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          
          {/* Email field */}
          <div className="space-y-1 text-left">
            <label className="block text-xs font-black uppercase text-zinc-300 tracking-wider">
              Operator Email Address
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-zinc-500">
                <Mail size={16} />
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator@cascadia-em.com"
                className="w-full pl-10 pr-3 py-2.5 bg-[#121215] border-2 border-zinc-800 rounded text-sm text-zinc-100 focus:outline-none transition-all font-mono placeholder:text-zinc-600" style={{ '--focus-border': 'var(--cem-gold)' } as any} onFocus={e => (e.target.style.borderColor = 'var(--cem-gold)')} onBlur={e => (e.target.style.borderColor = '')}  
              />
            </div>
          </div>

          {/* Password field */}
          <div className="space-y-1 text-left">
            <label className="block text-xs font-black uppercase text-zinc-300 tracking-wider">
              Security Credentials (Password)
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-zinc-500">
                <Lock size={16} />
              </span>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-10 pr-10 py-2.5 bg-[#121215] border-2 border-zinc-800 rounded text-sm text-zinc-100 focus:outline-none transition-all font-mono placeholder:text-zinc-600" onFocus={e => (e.target.style.borderColor = 'var(--cem-gold)')} onBlur={e => (e.target.style.borderColor = '')}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-zinc-500 hover:text-zinc-200 focus:outline-none cursor-pointer"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* ULA Agreement Box */}
          <div className="space-y-2 text-left">
            <label className="block text-xs font-black uppercase text-zinc-300 tracking-wider">
              User License Agreement (ULA)
            </label>
            <div className="h-32 overflow-y-auto p-3 bg-[#121215] border-2 border-zinc-800 rounded text-[11px] leading-relaxed text-zinc-400 font-mono space-y-2 scrollbar-thin scrollbar-thumb-zinc-700">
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
            <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreeUla}
                onChange={(e) => setAgreeUla(e.target.checked)}
                className="mt-0.5 h-4.5 w-4.5 border-2 border-zinc-700 bg-[#121215] rounded cursor-pointer"
              />
              <span className="text-[11px] font-bold text-zinc-300 uppercase tracking-tight leading-tight">
                I accept all the terms of the Cascadia EM User License Agreement.
              </span>
            </label>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="p-3 bg-red-950/90 border-2 border-red-800 text-red-200 text-[11px] font-bold rounded flex items-start gap-2 uppercase tracking-wide leading-tight text-left"
            >
              <ShieldAlert size={16} className="shrink-0 mt-0.5 text-red-400" />
              <span>{errorMessage}</span>
            </motion.div>
          )}

          {/* Action button */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 bg-black hover:bg-zinc-900 text-zinc-100 font-black text-xs uppercase tracking-widest rounded border-2 transition-all flex items-center justify-center gap-2 cursor-pointer active:translate-y-0.5" style={{ borderColor: 'var(--cem-gold)', boxShadow: '2px 2px 0px var(--cem-gold)' }}  
          >
            {isLoading ? (
              <span className="h-4 w-4 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: 'var(--cem-gold)', borderTopColor: 'transparent' }} />
            ) : (
              <>
                <Key size={14} style={{ color: 'var(--cem-gold)' }} />
                Authenticate & Access Dashboard
              </>
            )}
          </button>
        </form>

        {/* Offline dev notification helper */}
        {isMockMode && (
          <div className="mt-4 pt-3 border-t border-dashed border-zinc-800 text-center">
            <span className="text-[9px] font-mono text-zinc-500 font-extrabold uppercase tracking-wider">
              Offline Mode active. Credentials: dispatcher@cascadia-em.com / password: cascadia2026
            </span>
          </div>
        )}
      </motion.div>
    </div>
  );
};
