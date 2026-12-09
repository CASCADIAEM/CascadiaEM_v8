import React from 'react';
import { LogIn, Phone, Globe, Mail } from 'lucide-react';
import { motion } from 'framer-motion';

interface LogoutScreenProps {
  onReset: () => void;
}

export const LogoutScreen: React.FC<LogoutScreenProps> = ({ onReset }) => {
  return (
    <div className="min-h-screen bg-[#050505] text-[#f4f4f5] flex flex-col items-center justify-center p-4 sm:p-8 font-sans">
      <motion.div 
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md bg-[#0c0c0e] border-2 border-zinc-800 rounded-lg p-6 sm:p-8 shadow-[0_0_60px_rgba(0,0,0,0.9)] text-center space-y-6"
      >
        {/* Logo Accent */}
        <div className="flex justify-center">
          <img 
            src="/assets/logo/cem_logo.png" 
            alt="Cascadia Emergency Management Logo" 
            className="h-20 w-auto object-contain"
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
            }}
          />
        </div>

        {/* Status Statement */}
        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-black uppercase text-zinc-100 tracking-tight">
            Security Session Ended
          </h2>
          <p className="text-sm text-zinc-400 font-bold uppercase tracking-wider">
            You are logged out
          </p>
          <div className="inline-block px-3 py-1 bg-emerald-950/80 text-emerald-400 border border-emerald-800/80 text-[10px] font-bold rounded uppercase tracking-widest mt-1">
            Safe Cache & State Purged
          </div>
        </div>

        {/* App Dev Copyright & Contact Card */}
        <div className="bg-[#121215] border-2 border-zinc-800 rounded p-4 text-left space-y-3 font-mono">
          <div className="text-[10px] font-black uppercase text-zinc-500 border-b border-zinc-800 pb-1.5 tracking-wider">
            System Origin & Support Credentials
          </div>
          
          {/* Developer Copyright */}
          <div className="text-[11px] text-zinc-300 leading-relaxed font-bold">
            © 2026 Cascadia Emergency Management Operational Support Service, LLC. All rights reserved.
          </div>
          
          <div className="border-t border-zinc-800 pt-2.5 space-y-2 text-[10px] font-extrabold uppercase text-zinc-400 tracking-wide">
            {/* Phone */}
            <div className="flex items-center gap-2">
              <Phone size={12} style={{ color: 'var(--cem-gold)' }} />
              <span>Support Line: (206) 786-5300</span>
            </div>
            
            {/* Web */}
            <div className="flex items-center gap-2">
              <Globe size={12} style={{ color: 'var(--cem-gold)' }} />
              <span>Official Web: www.cascadia-em.com</span>
            </div>
            
            {/* Email */}
            <div className="flex items-center gap-2">
              <Mail size={12} style={{ color: 'var(--cem-gold)' }} />
              <span>EOC Inquiries: cascadiaem@gmail.com</span>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <button
          onClick={onReset}
          className="w-full py-3.5 bg-black hover:bg-zinc-900 text-zinc-100 font-black text-xs uppercase tracking-widest rounded border-2 transition-all flex items-center justify-center gap-2 cursor-pointer active:translate-y-0.5" style={{ borderColor: 'var(--cem-gold)', boxShadow: '2px 2px 0px var(--cem-gold)' }}  
        >
          <LogIn size={14} style={{ color: 'var(--cem-gold)' }} />
          Return to Login Screen
        </button>
      </motion.div>
    </div>
  );
};
