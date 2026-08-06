import React, { useState, useEffect } from 'react';
import { LegalGatekeeper } from './LegalGatekeeper';
import { ParticipantPortal } from './ParticipantView';
import { ResponderPortal } from './ResponderView';
import { VolunteerView } from './VolunteerView';
import { ICCommandDashboard } from './ActivePersonnelDashboard';
import { startCanoeSync } from './PortalDataBus';

export const ParticipantPortalContainer: React.FC = () => {
  const [ulaAccepted, setUlaAccepted] = useState(false);
  const [userProfile, setUserProfile] = useState<{
    tier: 'tier_1' | 'tier_2_vol' | 'tier_2_resp' | 'tier_3';
    name: string;
    phone: string;
    roleType: string;
    timestamp?: number;
    currentBranch?: 'Branch I (Alki Beach)' | 'Branch II (Reservation)' | 'Transit';
    resourceStatus?: 'ASSIGNED' | 'IN_TRANSIT' | 'STAGING';
  } | null>(null);

  // Load acceptance state on mount
  useEffect(() => {
    // Check if the URL has an IC bypass query (e.g., ?ic=true) or mobile testing parameters
    const params = new URLSearchParams(window.location.search);
    const isICQuery = params.get('ic') === 'true';
    const mobileParam = params.get('mobile') || params.get('role');

    if (isICQuery) {
      setUlaAccepted(true);
      setUserProfile({
        tier: 'tier_3',
        name: 'Command - Overhead Unit',
        phone: '911',
        roleType: 'command',
        timestamp: Date.now()
      });
      return;
    }

    if (mobileParam) {
      setUlaAccepted(true);
      if (mobileParam === 'volunteer') {
        setUserProfile({
          tier: 'tier_2_vol',
          name: 'Support Volunteer Staff',
          phone: '206-555-0199',
          roleType: 'volunteer',
          timestamp: Date.now(),
          currentBranch: 'Branch I (Alki Beach)',
          resourceStatus: 'ASSIGNED'
        });
      } else if (mobileParam === 'responder') {
        setUserProfile({
          tier: 'tier_2_resp',
          name: 'Event Responder Unit',
          phone: '206-555-0199',
          roleType: 'medical',
          timestamp: Date.now(),
          currentBranch: 'Branch I (Alki Beach)',
          resourceStatus: 'STAGING'
        });
      } else if (mobileParam === 'first-responder') {
        setUserProfile({
          tier: 'tier_2_resp',
          name: 'First Responder Command Unit',
          phone: '911-TACTICAL',
          roleType: 'first_responder',
          timestamp: Date.now(),
          currentBranch: 'Branch I (Alki Beach)',
          resourceStatus: 'STAGING'
        });
      } else {
        setUserProfile({
          tier: 'tier_1',
          name: 'Participant 101',
          phone: '206-555-0122',
          roleType: 'participant',
          timestamp: Date.now(),
          currentBranch: 'Branch I (Alki Beach)'
        });
      }
      return;
    }

    const savedUla = localStorage.getItem('cem_safety_ula_accepted');
    const savedProfile = localStorage.getItem('cem_safety_user_profile');

    if (savedUla === 'true' && savedProfile) {
      try {
        const parsed = JSON.parse(savedProfile);
        
        // Expiration check: 5 days (5 * 24 * 60 * 60 * 1000 = 432000000ms)
        const fiveDaysMs = 432000000;
        if (parsed.tier === 'tier_1' && parsed.timestamp && Date.now() - parsed.timestamp > fiveDaysMs) {
          handleResetProfile();
          return;
        }

        setUlaAccepted(true);
        setUserProfile(parsed);
      } catch {
        handleResetProfile();
      }
    }
  }, []);

  // Manage background database listeners: active strictly only when component is mounted
  useEffect(() => {
    const stopSync = startCanoeSync();
    return () => {
      stopSync();
    };
  }, []);

  const handleAcceptULA = (
    selectedTier: 'tier_1' | 'tier_2_vol' | 'tier_2_resp',
    name: string,
    phone: string,
    roleType: string,
    branch: 'Branch I (Alki Beach)' | 'Branch II (Reservation)' | 'Transit'
  ) => {
    // Check if name has a secret keyword for IC, or if they check in with an 'IC' tag
    let finalTier: 'tier_1' | 'tier_2_vol' | 'tier_2_resp' | 'tier_3' = selectedTier;
    
    if (name.toLowerCase() === 'ic_command' || name.toLowerCase() === 'admin_ic') {
      finalTier = 'tier_3';
    }

    const profile = { 
      tier: finalTier, 
      name, 
      phone, 
      roleType,
      timestamp: Date.now(),
      currentBranch: branch,
      resourceStatus: (finalTier === 'tier_2_resp' ? 'STAGING' : 'ASSIGNED') as any
    };
    localStorage.setItem('cem_safety_ula_accepted', 'true');
    localStorage.setItem('cem_safety_user_profile', JSON.stringify(profile));
    
    setUserProfile(profile);
    setUlaAccepted(true);
  };

  const handleResetProfile = () => {
    localStorage.removeItem('cem_safety_ula_accepted');
    localStorage.removeItem('cem_safety_user_profile');
    setUlaAccepted(false);
    setUserProfile(null);
    // Refresh to clear cache
    window.location.reload();
  };

  if (!ulaAccepted || !userProfile) {
    return <LegalGatekeeper onAccept={handleAcceptULA} />;
  }

  return (
    <div className="relative min-h-screen bg-zinc-950 text-zinc-100">
      {/* Dynamic Module Routing */}
      {userProfile.tier === 'tier_3' && <ICCommandDashboard />}
      {userProfile.tier === 'tier_2_resp' && (
        <ResponderPortal 
          name={userProfile.name} 
          phone={userProfile.phone} 
          roleType={userProfile.roleType} 
          initialBranch={userProfile.currentBranch}
          initialStatus={userProfile.resourceStatus}
        />
      )}
      {userProfile.tier === 'tier_2_vol' && (
        <VolunteerView 
          name={userProfile.name} 
        />
      )}
      {userProfile.tier === 'tier_1' && (
        <ParticipantPortal 
          name={userProfile.name} 
          phone={userProfile.phone} 
        />
      )}

      {/* Safety Escape Hatch Reset Button on Mobile viewports */}
      <button
        onClick={handleResetProfile}
        className="fixed bottom-2 right-2 z-40 bg-zinc-900/60 hover:bg-zinc-800 text-[8px] uppercase tracking-widest text-zinc-500 hover:text-zinc-300 font-extrabold px-2.5 py-1 border border-zinc-850 rounded"
      >
        Reset Role
      </button>
    </div>
  );
};
export default ParticipantPortalContainer;
