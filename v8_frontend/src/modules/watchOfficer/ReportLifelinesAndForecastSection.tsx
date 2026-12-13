import React, { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  Flame,
  HeartPulse,
  HelpCircle,
  Home,
  MapPin,
  Radio,
  RefreshCw,
  RotateCcw,
  Shield,
  Snowflake,
  Sun,
  Truck,
  WifiOff,
  Wind,
  Zap,
} from 'lucide-react';
import type {
  FemaLifelineEntry,
  FemaLifelineName,
  LifelineStatus,
} from '../sitrep/types/ExecutiveSitRepPayload';
import {
  createIconDrivenDefaultLifelines,
  cycleLifelineEntry,
  FEMA_LIFELINE_CATALOG,
  getNextLifelineStatus,
  isLifelineNormal,
  LIFELINE_CONDITION_META,
  type LifelineIconAssetMap,
} from './femaLifelinesModel';
import type { SevenDayForecastState, WeatherIconKind } from './sevenDayForecastModel';

interface ReportLifelinesAndForecastSectionProps {
  lifelines: FemaLifelineEntry[];
  includeLifelines: boolean;
  onToggleIncludeLifelines: (next: boolean) => void;
  onChangeLifelines: (next: FemaLifelineEntry[]) => void;
  lifelineIconAssets?: LifelineIconAssetMap;
  forecast: SevenDayForecastState;
  forecastLocationQuery: string;
  hasPendingForecastLocationChange?: boolean;
  onChangeForecastLocationQuery: (next: string) => void;
  onCommitForecastLocation: (queryOverride?: string) => void;
  onSyncForecastFromReportArea: () => void;
  includeForecast: boolean;
  onToggleIncludeForecast: (next: boolean) => void;
  onRefreshForecast: () => void;
  isRefreshingForecast: boolean;
}

function renderLifelineDomainIcon(name: FemaLifelineName, size = 19) {
  switch (name) {
    case 'Safety & Security':
      return <Shield size={size} aria-hidden="true" />;
    case 'Food, Hydration & Shelter':
      return <Home size={size} aria-hidden="true" />;
    case 'Health & Medical':
      return <HeartPulse size={size} aria-hidden="true" />;
    case 'Energy':
      return <Zap size={size} aria-hidden="true" />;
    case 'Communications':
      return <Radio size={size} aria-hidden="true" />;
    case 'Transportation':
      return <Truck size={size} aria-hidden="true" />;
    case 'Hazardous Materials':
      return <Flame size={size} aria-hidden="true" />;
    case 'Water Systems':
      return <Droplets size={size} aria-hidden="true" />;
  }
}

function lifelineIconBtnStatusClass(status: LifelineStatus): string {
  if (status === 'RED') return 'cem-lifeline-icon-btn cem-lifeline-icon-btn--red';
  if (status === 'ORANGE') return 'cem-lifeline-icon-btn cem-lifeline-icon-btn--orange';
  if (status === 'YELLOW') return 'cem-lifeline-icon-btn cem-lifeline-icon-btn--yellow';
  if (status === 'GREY') return 'cem-lifeline-icon-btn cem-lifeline-icon-btn--grey';
  return 'cem-lifeline-icon-btn cem-lifeline-icon-btn--green';
}

function lifelineChipStatusClass(status: LifelineStatus): string {
  if (status === 'RED') return 'cem-teams-status cem-teams-status--unavailable';
  if (status === 'ORANGE') return 'cem-lifeline-chip--orange';
  if (status === 'YELLOW') return 'cem-teams-status cem-teams-status--staging';
  if (status === 'GREY') return 'cem-teams-status cem-teams-status--assigned';
  return 'cem-teams-status cem-teams-status--active';
}

function renderForecastWeatherIcon(icon: WeatherIconKind) {
  switch (icon) {
    case 'SUN':
      return <Sun size={18} className="text-[#FBBF24] shrink-0" aria-hidden="true" />;
    case 'PARTLY_CLOUDY':
      return <CloudSun size={18} className="text-[#FBBF24] shrink-0" aria-hidden="true" />;
    case 'CLOUDY':
      return <Cloud size={18} className="text-slate-300 shrink-0" aria-hidden="true" />;
    case 'RAIN':
      return <CloudRain size={18} className="text-sky-300 shrink-0" aria-hidden="true" />;
    case 'STORM':
      return <CloudLightning size={18} className="text-red-400 shrink-0" aria-hidden="true" />;
    case 'SNOW':
      return <Snowflake size={18} className="text-sky-200 shrink-0" aria-hidden="true" />;
    case 'WIND':
      return <Wind size={18} className="text-amber-300 shrink-0" aria-hidden="true" />;
    case 'FOG':
      return <CloudFog size={18} className="text-slate-300 shrink-0" aria-hidden="true" />;
  }
}

export const ReportLifelinesAndForecastSection: React.FC<
  ReportLifelinesAndForecastSectionProps
> = ({
  lifelines,
  includeLifelines,
  onToggleIncludeLifelines,
  onChangeLifelines,
  lifelineIconAssets,
  forecast,
  forecastLocationQuery,
  hasPendingForecastLocationChange = false,
  onChangeForecastLocationQuery,
  onCommitForecastLocation,
  onSyncForecastFromReportArea,
  includeForecast,
  onToggleIncludeForecast,
  onRefreshForecast,
  isRefreshingForecast,
}) => {
  const [lifelinesExpanded, setLifelinesExpanded] = useState(true);
  const [forecastExpanded, setForecastExpanded] = useState(true);

  const nonNormalLifelines = lifelines
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => !isLifelineNormal(item.status));

  const redCount = lifelines.filter((l) => l.status === 'RED').length;
  const orangeCount = lifelines.filter((l) => l.status === 'ORANGE').length;
  const yellowCount = lifelines.filter((l) => l.status === 'YELLOW').length;
  const greyCount = lifelines.filter((l) => l.status === 'GREY').length;
  const alertDaysCount = forecast.days.filter((d) => d.hasAlert).length;

  const handleCycleLifeline = (idx: number, direction: 'next' | 'prev' = 'next') => {
    const next = lifelines.map((item, i) =>
      i === idx ? cycleLifelineEntry(item, direction) : item
    );
    onChangeLifelines(next);
  };

  const handleUpdateComment = (idx: number, deltaNote: string) => {
    const next = lifelines.map((item, i) => (i === idx ? { ...item, deltaNote } : item));
    onChangeLifelines(next);
  };

  const handleSetNormal = (idx: number) => {
    const next = lifelines.map((item, i) =>
      i === idx ? { ...item, status: 'GREEN' as const, deltaNote: '' } : item
    );
    onChangeLifelines(next);
  };

  return (
    <div className="space-y-3">
      {/* 1. FEMA Community Lifelines — Icon-Driven Click-to-Cycle Board */}
      <section
        aria-labelledby="report-lifelines-editor-heading"
        className="cem-teams-surface rounded-xl p-3.5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Shield size={16} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
            <h3
              id="report-lifelines-editor-heading"
              className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-[#f8fafc] m-0"
            >
              FEMA Community Lifelines
            </h3>
            {nonNormalLifelines.length === 0 ? (
              <span
                className="cem-teams-status cem-teams-status--active px-2 py-0.5 text-[11px] inline-flex items-center gap-1"
                title="All 8 FEMA Community Lifelines are currently Stabilized (Green)"
              >
                <CheckCircle2 size={11} aria-hidden="true" />
                <span>8/8 Stabilized</span>
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
                {redCount > 0 && (
                  <span
                    className="cem-teams-status cem-teams-status--unavailable px-2 py-0.5 inline-flex items-center gap-1"
                    title="Critical / Disrupted lifelines"
                  >
                    <AlertOctagon size={11} aria-hidden="true" />
                    <span>{redCount} Critical</span>
                  </span>
                )}
                {orangeCount > 0 && (
                  <span
                    className="cem-lifeline-chip--orange px-2 py-0.5 inline-flex items-center gap-1"
                    title="Degraded / Significant strain lifelines"
                  >
                    <AlertTriangle size={11} aria-hidden="true" />
                    <span>{orangeCount} Degraded</span>
                  </span>
                )}
                {yellowCount > 0 && (
                  <span
                    className="cem-teams-status cem-teams-status--staging px-2 py-0.5 inline-flex items-center gap-1"
                    title="Monitoring / Minor impact lifelines"
                  >
                    <AlertTriangle size={11} aria-hidden="true" />
                    <span>{yellowCount} Monitoring</span>
                  </span>
                )}
                {greyCount > 0 && (
                  <span
                    className="cem-teams-status cem-teams-status--assigned px-2 py-0.5 inline-flex items-center gap-1"
                    title="Unknown / Assessing lifelines"
                  >
                    <HelpCircle size={11} aria-hidden="true" />
                    <span>{greyCount} Assessing</span>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200 cursor-pointer"
              title="Include the icon-driven FEMA Community Lifelines block in the live report preview and exported outputs"
            >
              <input
                type="checkbox"
                checked={includeLifelines}
                onChange={(e) => onToggleIncludeLifelines(e.target.checked)}
                className="w-4 h-4 accent-[#FBBF24] cursor-pointer"
              />
              <span>Include in Report</span>
            </label>
            {nonNormalLifelines.length > 0 && (
              <button
                type="button"
                onClick={() => onChangeLifelines(createIconDrivenDefaultLifelines())}
                title="Reset all 8 FEMA Community Lifelines to Stabilized (Green)"
                aria-label="Reset all lifelines to stabilized"
                className="cem-teams-btn-secondary px-2 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>Reset All</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setLifelinesExpanded((v) => !v)}
              aria-expanded={lifelinesExpanded}
              aria-label={
                lifelinesExpanded ? 'Collapse FEMA Lifelines board' : 'Expand FEMA Lifelines board'
              }
              title={
                lifelinesExpanded ? 'Collapse FEMA Lifelines board' : 'Expand FEMA Lifelines board'
              }
              className="cem-teams-btn-secondary p-1 rounded-md cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
            >
              {lifelinesExpanded ? (
                <ChevronUp size={15} aria-hidden="true" />
              ) : (
                <ChevronDown size={15} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {lifelinesExpanded && (
          <div className="space-y-3">
            {/* 8 Borderless Layered Circular Icons (Click / Enter / Space / Arrow keys cycle colors) */}
            <div
              role="group"
              aria-label="FEMA Community Lifelines icons (click any icon to cycle Green, Yellow, Orange, Red, Grey)"
              className="grid grid-cols-4 sm:grid-cols-8 gap-2 py-1"
            >
              {lifelines.map((item, idx) => {
                const cat = FEMA_LIFELINE_CATALOG[item.name];
                const cond = LIFELINE_CONDITION_META[item.status] || LIFELINE_CONDITION_META.GREY;
                const nextStatus = getNextLifelineStatus(item.status);
                const nextMeta = LIFELINE_CONDITION_META[nextStatus];
                const customAsset = lifelineIconAssets?.[item.name];

                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={(e) => handleCycleLifeline(idx, e.shiftKey ? 'prev' : 'next')}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                        e.preventDefault();
                        handleCycleLifeline(idx, 'next');
                      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                        e.preventDefault();
                        handleCycleLifeline(idx, 'prev');
                      }
                    }}
                    aria-label={`${item.name} lifeline: ${cond.label} (${item.status}). Activate to cycle to ${nextMeta.label} (${nextStatus}).`}
                    title={`${item.name} — ${cond.shortBadge} (${cond.description}). Click to cycle: Green → Yellow → Orange → Red → Grey.`}
                    className={lifelineIconBtnStatusClass(item.status)}
                  >
                    <span className="cem-lifeline-ring">
                      <span className="cem-lifeline-core">
                        {customAsset ? (
                          <img
                            src={customAsset}
                            alt=""
                            className="w-5 h-5 object-contain"
                            aria-hidden="true"
                          />
                        ) : (
                          renderLifelineDomainIcon(item.name, 19)
                        )}
                      </span>
                      <span className="cem-lifeline-rim-glyph" aria-hidden="true">
                        {cond.glyph}
                      </span>
                    </span>
                    <span className="text-[11px] font-extrabold leading-tight">
                      {cat.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Conditional Non-Normal Comment Fields (Hidden when Stabilized / Green) */}
            {nonNormalLifelines.length === 0 ? (
              <p className="text-[11px] text-slate-300 m-0">
                Click any lifeline icon to cycle condition (<strong className="text-slate-100">Green → Yellow → Orange → Red → Grey</strong>). Comment boxes appear only for non-normal conditions.
              </p>
            ) : (
              <div
                aria-label="Non-normal lifeline condition notes"
                className="space-y-2 pt-1 border-t border-[#2b3f66]/70"
              >
                <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#FBBF24]">
                  Non-Normal Lifeline Comments ({nonNormalLifelines.length})
                </div>
                {nonNormalLifelines.map(({ item, idx }) => {
                  const cond = LIFELINE_CONDITION_META[item.status] || LIFELINE_CONDITION_META.GREY;
                  return (
                    <div
                      key={item.name}
                      className="cem-teams-subcard rounded-lg p-2.5 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`${lifelineChipStatusClass(item.status)} inline-flex items-center gap-1 px-2 py-0.5 text-[11px]`}
                            title={cond.description}
                          >
                            <span aria-hidden="true">{cond.glyph}</span>
                            <span>{cond.shortBadge}</span>
                          </span>
                          <span className="text-xs font-extrabold text-slate-100 truncate">
                            {item.name}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSetNormal(idx)}
                          title={`Return ${item.name} to Stabilized (Green) and hide this comment box`}
                          aria-label={`Mark ${item.name} stabilized`}
                          className="cem-teams-btn-secondary px-2 py-0.5 rounded text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                        >
                          <CheckCircle2 size={11} aria-hidden="true" />
                          <span>Mark Stabilized</span>
                        </button>
                      </div>
                      <input
                        type="text"
                        value={item.deltaNote}
                        aria-label={`Condition note for ${item.name} (${cond.label})`}
                        title={`Enter concise impact, location, or restoration note for ${item.name}`}
                        onChange={(e) => handleUpdateComment(idx, e.target.value)}
                        placeholder={`Describe ${item.name.toLowerCase()} disruption, affected area, or restoration ETA...`}
                        className="eoc-input !py-1.5 !px-2.5 !text-xs"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. 7-Day Weather Forecast with Alert Highlights */}
      <section
        aria-labelledby="report-forecast-7day-heading"
        className="cem-teams-surface rounded-xl p-3.5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <CloudSun size={16} className="text-[#FBBF24] shrink-0" aria-hidden="true" />
            <h3
              id="report-forecast-7day-heading"
              className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-[#f8fafc] m-0"
            >
              7-Day Weather Forecast
            </h3>
            {forecast.isFallback ? (
              <span
                className="cem-teams-status cem-teams-status--staging inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-extrabold"
                title={
                  forecast.fallbackReason ||
                  'Showing local offline fallback outlook — not live NWS data. Enter a city or ZIP and click Update Forecast when online.'
                }
              >
                <WifiOff size={12} aria-hidden="true" />
                <span>Local Fallback</span>
              </span>
            ) : (
              <span
                className="cem-teams-status cem-teams-status--active inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-extrabold"
                title={`Live NWS 7-day forecast fetched from api.weather.gov for ${forecast.locationLabel}`}
              >
                <Radio size={12} aria-hidden="true" />
                <span>Live NWS</span>
              </span>
            )}
            {alertDaysCount > 0 ? (
              <span
                className="cem-teams-leader-missing inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-extrabold"
                title="One or more forecast periods have an active NWS Watch, Warning, or Advisory"
              >
                <AlertTriangle size={12} aria-hidden="true" />
                <span>
                  {alertDaysCount} Alert {alertDaysCount === 1 ? 'Day' : 'Days'} Highlighted
                </span>
              </span>
            ) : (
              <span
                className="cem-teams-compliance--verified inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-extrabold"
                title="No active weather alerts across the 7-day forecast window"
              >
                <CheckCircle2 size={12} aria-hidden="true" />
                <span>No Active Alerts</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200 cursor-pointer"
              title="Include the 7-day forecast and alert highlights in the live report preview and exported outputs"
            >
              <input
                type="checkbox"
                checked={includeForecast}
                onChange={(e) => onToggleIncludeForecast(e.target.checked)}
                className="w-4 h-4 accent-[#FBBF24] cursor-pointer"
              />
              <span>Include in Report</span>
            </label>
            <button
              type="button"
              onClick={onRefreshForecast}
              disabled={isRefreshingForecast}
              title="Fetch live 7-day forecast and active alerts from api.weather.gov (on demand; graceful offline fallback)"
              aria-label="Fetch live NWS 7-day forecast"
              className="eoc-button px-2.5 py-1 text-xs font-extrabold inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
            >
              <RefreshCw
                size={12}
                className={isRefreshingForecast ? 'animate-spin text-[#FBBF24]' : 'text-[#FBBF24]'}
                aria-hidden="true"
              />
              <span>{isRefreshingForecast ? 'Fetching NWS...' : 'Fetch Live NWS 7-Day'}</span>
            </button>
            <button
              type="button"
              onClick={() => setForecastExpanded((v) => !v)}
              aria-expanded={forecastExpanded}
              aria-controls="cem-forecast-7day-body"
              aria-label={
                forecastExpanded
                  ? 'Hide 7-Day Weather Forecast container'
                  : 'Show 7-Day Weather Forecast container'
              }
              title={
                forecastExpanded
                  ? 'Hide 7-Day Weather Forecast container (keeps Include in Report setting and preview intact)'
                  : 'Show 7-Day Weather Forecast container'
              }
              className="cem-teams-btn-secondary px-2 py-1 rounded-md text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
            >
              {forecastExpanded ? (
                <>
                  <ChevronUp size={13} aria-hidden="true" />
                  <span>Hide</span>
                </>
              ) : (
                <>
                  <ChevronDown size={13} aria-hidden="true" />
                  <span>Show</span>
                </>
              )}
            </button>
          </div>
        </div>

        {forecastExpanded && (
          <div id="cem-forecast-7day-body" className="space-y-2.5">
            {/* Clean City or ZIP Code Forecast Location Control (Coordinates Resolved Behind the Scenes) */}
            <div className="cem-teams-subcard rounded-lg p-2.5 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2 items-end">
                <div className="space-y-1 min-w-0">
                  <label
                    htmlFor="cem-forecast-location"
                    className="block text-[11px] font-extrabold uppercase tracking-wide text-slate-200"
                  >
                    Forecast Location (City or ZIP Code)
                  </label>
                  <input
                    id="cem-forecast-location"
                    type="text"
                    value={forecastLocationQuery}
                    onChange={(e) => onChangeForecastLocationQuery(e.target.value)}
                    onBlur={() => {
                      if (hasPendingForecastLocationChange) {
                        onCommitForecastLocation();
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        onCommitForecastLocation();
                      }
                    }}
                    placeholder="e.g., Seattle, WA · 98101 · Edmonds · Portland, OR · 97204"
                    aria-label="7-day forecast city name or ZIP code"
                    title="Enter a US city name (e.g., Portland, OR) or 5-digit ZIP code (e.g., 98101) and press Enter or click Update Forecast"
                    className="eoc-input !py-1.5 !px-2.5 !text-xs font-semibold"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onCommitForecastLocation()}
                  disabled={isRefreshingForecast}
                  title="Resolve this City or ZIP Code and load its 7-day NWS forecast and active weather alerts"
                  aria-label="Update 7-day forecast for entered City or ZIP Code"
                  className="eoc-button px-3 py-1.5 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                >
                  <RefreshCw
                    size={12}
                    className={isRefreshingForecast ? 'animate-spin text-[#FBBF24]' : 'text-[#FBBF24]'}
                    aria-hidden="true"
                  />
                  <span>{isRefreshingForecast ? 'Updating...' : 'Update Forecast'}</span>
                </button>

                <button
                  type="button"
                  onClick={onSyncForecastFromReportArea}
                  disabled={isRefreshingForecast}
                  title="Copy the report's Location / Affected Area and immediately update the 7-day forecast for that area"
                  aria-label="Use report Location / Affected Area and update forecast"
                  className="cem-teams-btn-secondary px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#FBBF24]"
                >
                  <MapPin size={12} className="text-[#FBBF24]" aria-hidden="true" />
                  <span>Use Report Area</span>
                </button>
              </div>

              <div className="text-[11px] text-slate-300 flex flex-wrap items-center gap-2">
                <span>
                  <strong>Active Location:</strong> {forecast.locationLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong>Data Status:</strong>{' '}
                  {forecast.isFallback ? 'Local Fallback (Not Live NWS)' : 'Live NWS'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong>Updated:</strong> {new Date(forecast.fetchedAtIso).toLocaleString()}
                </span>
              </div>

              {hasPendingForecastLocationChange && !isRefreshingForecast && (
                <div className="text-[11px] font-bold text-[#FBBF24]">
                  Press Enter or click Update Forecast to load weather for “
                  {forecastLocationQuery.trim()}”.
                </div>
              )}

              {forecast.isFallback && (
                <div
                  role="status"
                  className="cem-teams-status cem-teams-status--staging rounded-md px-2.5 py-1.5 text-[11px] font-bold flex items-center gap-1.5"
                >
                  <WifiOff size={13} className="shrink-0" aria-hidden="true" />
                  <span>
                    {forecast.fallbackReason
                      ? `Local Fallback (Not Live NWS): ${forecast.fallbackReason}`
                      : `Local Fallback (Not Live NWS) for ${forecast.locationLabel} — click Update Forecast when online to fetch live NWS weather and alerts.`}
                  </span>
                </div>
              )}
            </div>

            {/* Compact 7-Day Icon/Tile Strip (matches Live/Print Preview) */}
            <div
              role="list"
              aria-label="7-day weather forecast strip"
              className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5"
            >
              {forecast.days.map((day) => {
                const shortDate = day.dateIso.length >= 10 ? day.dateIso.slice(5) : day.dateIso;
                const windCompact = `${day.windDirection} ${day.windSpeed.replace(/\s*mph/i, '')}`.trim();
                const hasWarning = day.alerts.some((a) => a.severity === 'WARNING');
                return (
                  <article
                    key={day.id}
                    role="listitem"
                    aria-label={`${day.dayLabel} (${day.dateIso}): ${day.shortForecast}, high ${day.highTempF ?? 'unknown'} low ${day.lowTempF ?? 'unknown'} Fahrenheit, wind ${day.windDirection} ${day.windSpeed}${day.hasAlert ? `, active alert: ${day.alerts.map((a) => a.event).join(', ')}` : ''}`}
                    title={
                      day.hasAlert
                        ? `WEATHER ALERT ACTIVE — ${day.dayLabel} (${day.dateIso}): ${day.alerts.map((a) => a.headline).join(' | ')}`
                        : `${day.dayLabel} (${day.dateIso}): ${day.shortForecast} · Wind ${day.windDirection} ${day.windSpeed}`
                    }
                    className={`rounded-lg p-2 flex flex-col items-center justify-between text-center gap-1 text-xs ${
                      day.hasAlert
                        ? hasWarning
                          ? 'cem-teams-leader-missing border-2!'
                          : 'cem-teams-status cem-teams-status--staging border-2!'
                        : 'cem-teams-subcard'
                    }`}
                  >
                    <div className="leading-tight">
                      <div className="font-extrabold text-slate-100 text-[11px]">{day.dayLabel}</div>
                      <div className="text-[10px] text-slate-300">{shortDate}</div>
                    </div>

                    <div className="py-0.5">{renderForecastWeatherIcon(day.icon)}</div>

                    <div className="font-extrabold text-xs text-[#FBBF24] leading-tight">
                      {day.highTempF !== null ? `${day.highTempF}°` : '--'}
                      <span className="text-[11px] font-semibold text-slate-300">
                        {' '}/ {day.lowTempF !== null ? `${day.lowTempF}°` : '--'}
                      </span>
                    </div>

                    <div className="text-[10px] text-slate-300 inline-flex items-center gap-1 max-w-full">
                      <Wind size={10} className="shrink-0 text-sky-300" aria-hidden="true" />
                      <span className="truncate">{windCompact}</span>
                    </div>

                    {day.hasAlert && (
                      <div
                        className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase inline-flex items-center gap-0.5 max-w-full ${
                          hasWarning
                            ? 'cem-teams-status cem-teams-status--unavailable'
                            : 'cem-teams-status cem-teams-status--staging'
                        }`}
                      >
                        <AlertTriangle size={9} className="shrink-0" aria-hidden="true" />
                        <span className="truncate">{day.alerts[0].severity}</span>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {/* Expanded Alert Callout — Rendered ONLY when an active weather alert applies */}
            {alertDaysCount > 0 && (
              <div
                role="region"
                aria-label="Active weather alert details"
                className="cem-teams-leader-missing rounded-lg p-3 space-y-1.5 text-xs"
              >
                <div className="font-extrabold uppercase tracking-wide flex items-center gap-1.5 text-[11px]">
                  <AlertTriangle size={13} className="shrink-0" aria-hidden="true" />
                  <span>
                    Active Weather Alert Callout ({alertDaysCount}{' '}
                    {alertDaysCount === 1 ? 'Day' : 'Days'} Impacted)
                  </span>
                </div>
                <ul className="space-y-1 m-0 pl-4 text-xs">
                  {forecast.days
                    .filter((d) => d.hasAlert)
                    .flatMap((day) =>
                      day.alerts.map((alert, aIdx) => (
                        <li key={`${day.id}-callout-${aIdx}`} className="leading-snug">
                          <span className="font-extrabold">
                            [{alert.severity}] {day.dayLabel} ({day.dateIso}) — {alert.event}:
                          </span>{' '}
                          <span>{alert.headline}</span>
                        </li>
                      ))
                    )}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
