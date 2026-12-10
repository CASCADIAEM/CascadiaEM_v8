import React, { createContext, useContext, useEffect, useState } from 'react';

export type DensityMode = 'compact' | 'standard' | 'touch';
export type TextScaleMode = 'standard' | 'large' | 'xlarge';

interface DensityContextValue {
  density: DensityMode;
  setDensity: (mode: DensityMode) => void;
  textScale: TextScaleMode;
  setTextScale: (scale: TextScaleMode) => void;
}

const STORAGE_KEY = 'cem_v8_density_mode';
const TEXT_SCALE_KEY = 'cem_v8_text_scale';

function detectInitialDensity(): DensityMode {
  if (typeof window === 'undefined') return 'standard';
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (saved === 'compact' || saved === 'standard' || saved === 'touch') {
    return saved;
  }
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
    return 'touch';
  }
  return 'standard';
}

function detectInitialTextScale(): TextScaleMode {
  if (typeof window === 'undefined') return 'standard';
  const saved = window.localStorage.getItem(TEXT_SCALE_KEY);
  if (saved === 'standard' || saved === 'large' || saved === 'xlarge') {
    return saved;
  }
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
    return 'large';
  }
  return 'standard';
}

const DensityContext = createContext<DensityContextValue | undefined>(undefined);

export const DensityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [density, setDensityState] = useState<DensityMode>(detectInitialDensity);
  const [textScale, setTextScaleState] = useState<TextScaleMode>(detectInitialTextScale);

  useEffect(() => {
    document.documentElement.dataset.density = density;
    window.localStorage.setItem(STORAGE_KEY, density);
  }, [density]);

  useEffect(() => {
    document.documentElement.dataset.textScale = textScale;
    window.localStorage.setItem(TEXT_SCALE_KEY, textScale);
  }, [textScale]);

  const setDensity = (mode: DensityMode) => setDensityState(mode);
  const setTextScale = (scale: TextScaleMode) => setTextScaleState(scale);

  return (
    <DensityContext.Provider value={{ density, setDensity, textScale, setTextScale }}>
      {children}
    </DensityContext.Provider>
  );
};

export function useDensity(): DensityContextValue {
  const ctx = useContext(DensityContext);
  if (!ctx) {
    throw new Error('useDensity must be used inside DensityProvider');
  }
  return ctx;
}
