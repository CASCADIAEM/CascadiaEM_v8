import React from 'react';
import { Sun, Moon, Type, LayoutGrid, Monitor, Hand } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
  useDensity,
  type DensityMode,
  type TextScaleMode,
} from '../../context/DensityContext';

const DENSITY_CARDS: {
  id: DensityMode;
  label: string;
  guidance: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}[] = [
  {
    id: 'compact',
    label: 'Compact / Wallboard',
    guidance: 'Fits more rows and panels on large EOC display monitors.',
    icon: LayoutGrid,
  },
  {
    id: 'standard',
    label: 'Standard / Desktop',
    guidance: 'Balanced readability and spacing for laptops and desk monitors.',
    icon: Monitor,
  },
  {
    id: 'touch',
    label: 'Touch / Tablet (48px+)',
    guidance: 'Enlarges every button, tap target, and input spacing for field tablets.',
    icon: Hand,
  },
];

const TEXT_SCALE_CARDS: {
  id: TextScaleMode;
  label: string;
  sample: string;
  guidance: string;
}[] = [
  {
    id: 'standard',
    label: 'Standard (17px)',
    sample: 'Aa',
    guidance: 'Comfortable default reading size for everyday desktop work.',
  },
  {
    id: 'large',
    label: 'Large — Tablet (18.5px)',
    sample: 'Aa',
    guidance: 'Recommended for iPads, Surface tablets, and bright field use.',
  },
  {
    id: 'xlarge',
    label: 'Extra Large (20px)',
    sample: 'Aa',
    guidance: 'Maximum readability for shared wallboards and distance viewing.',
  },
];

export const SettingsDisplaySection: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const { density, setDensity, textScale, setTextScale } = useDensity();

  return (
    <section
      id="settings-display"
      aria-labelledby="settings-display-heading"
      className="glass-card adaptive-card space-y-6"
    >
      <div className="border-b border-[#243454] pb-3">
        <h2 id="settings-display-heading" className="text-xl font-extrabold text-[#FBBF24]">
          1. Display, Theme &amp; Tablet Ergonomics
        </h2>
        <p className="text-sm text-slate-200 mt-1">
          Adjust lighting contrast, text size, and touch target spacing for your screen. These changes apply immediately on this device and never alter incident records.
        </p>
      </div>

      {/* Appearance: Dark vs Light */}
      <div className="space-y-2.5">
        <div>
          <h3 className="text-base font-extrabold text-[#f8fafc]">Color Theme</h3>
          <p className="text-sm text-slate-300">
            Use Dark Mode in dim EOC rooms or night shifts to reduce glare; switch to Light Mode in bright daylight, conference rooms, or outdoor field tents.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTheme('dark')}
            aria-pressed={theme === 'dark'}
            className={`adaptive-control p-4 rounded-xl border text-left flex items-start gap-3 cursor-pointer transition-colors ${
              theme === 'dark'
                ? 'bg-[#FBBF24] text-[#05070a] border-[#F59E0B]'
                : 'bg-[#0b0f19] text-slate-100 border-[#2c3e66] hover:border-[#FBBF24]'
            }`}
          >
            <Moon size={20} className="shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="text-base font-extrabold">Dark Mode (Deep Navy &amp; Gold)</div>
              <div className={`text-sm mt-0.5 ${theme === 'dark' ? 'text-[#05070a]/90 font-semibold' : 'text-slate-300'}`}>
                Low-glare EOC console palette with high-contrast light text.
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('light')}
            aria-pressed={theme === 'light'}
            className={`adaptive-control p-4 rounded-xl border text-left flex items-start gap-3 cursor-pointer transition-colors ${
              theme === 'light'
                ? 'bg-[#FBBF24] text-[#05070a] border-[#F59E0B]'
                : 'bg-[#0b0f19] text-slate-100 border-[#2c3e66] hover:border-[#FBBF24]'
            }`}
          >
            <Sun size={20} className="shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="text-base font-extrabold">Light Mode (Daylight / Field)</div>
              <div className={`text-sm mt-0.5 ${theme === 'light' ? 'text-[#05070a]/90 font-semibold' : 'text-slate-300'}`}>
                Bright white cards with deep navy text and accessible amber accents.
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Text Scale */}
      <div className="space-y-2.5">
        <div>
          <h3 className="text-base font-extrabold text-[#f8fafc] flex items-center gap-2">
            <Type size={18} className="text-[#FBBF24]" aria-hidden="true" />
            <span>Text Size Scale</span>
          </h3>
          <p className="text-sm text-slate-300">
            Scales headings, labels, form fields, and buttons across every screen so operators can read without squinting.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {TEXT_SCALE_CARDS.map((card) => {
            const active = textScale === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setTextScale(card.id)}
                aria-pressed={active}
                className={`adaptive-control p-4 rounded-xl border text-left space-y-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#FBBF24] text-[#05070a] border-[#F59E0B]'
                    : 'bg-[#0b0f19] text-slate-100 border-[#2c3e66] hover:border-[#FBBF24]'
                }`}
              >
                <div className="text-base font-extrabold">{card.label}</div>
                <div className={`text-sm ${active ? 'text-[#05070a]/90 font-semibold' : 'text-slate-300'}`}>
                  {card.guidance}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Touch / Density Spacing */}
      <div className="space-y-2.5">
        <div>
          <h3 className="text-base font-extrabold text-[#f8fafc]">Layout Spacing &amp; Touch Mode</h3>
          <p className="text-sm text-slate-300">
            Choose Touch / Tablet mode when operating on touchscreens to guarantee generous 48px+ tap targets and wider spacing between controls.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {DENSITY_CARDS.map((card) => {
            const Icon = card.icon;
            const active = density === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setDensity(card.id)}
                aria-pressed={active}
                className={`adaptive-control p-4 rounded-xl border text-left space-y-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#FBBF24] text-[#05070a] border-[#F59E0B]'
                    : 'bg-[#0b0f19] text-slate-100 border-[#2c3e66] hover:border-[#FBBF24]'
                }`}
              >
                <div className="flex items-center gap-2 text-base font-extrabold">
                  <Icon size={18} aria-hidden="true" />
                  <span>{card.label}</span>
                </div>
                <div className={`text-sm ${active ? 'text-[#05070a]/90 font-semibold' : 'text-slate-300'}`}>
                  {card.guidance}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
