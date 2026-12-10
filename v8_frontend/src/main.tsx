import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { AdminEngineProvider } from './services/AdminEngineService.tsx';
import { DensityProvider } from './context/DensityContext.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { ExerciseProvider } from './context/ExerciseContext.tsx';
import { ActivationProvider } from './context/ActivationContext.tsx';
import { PositionProvider } from './context/PositionContext.tsx';
import { registerPwaServiceWorker } from './services/pwa/registerSw.ts';

registerPwaServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <DensityProvider>
        <ExerciseProvider>
          <ActivationProvider>
            <PositionProvider>
              <AdminEngineProvider>
                <App />
              </AdminEngineProvider>
            </PositionProvider>
          </ActivationProvider>
        </ExerciseProvider>
      </DensityProvider>
    </ThemeProvider>
  </StrictMode>
);
