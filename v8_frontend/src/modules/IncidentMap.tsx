import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, RefreshCw, Shield, X, Layers, Users, Command, Compass, Globe, Columns3, PanelLeft, PanelRight, Square, Radio, CornerUpLeft, CheckCircle2 } from 'lucide-react';
import { collection, onSnapshot, doc, updateDoc, deleteDoc, addDoc, setDoc, query, where } from 'firebase/firestore';
import { db, auth } from '../services/Firebase';
import { synthService } from '../services/SynthService';
import {
  attachTileHealthListeners,
  createOfflineGridLayer,
  ESRI_SATELLITE_TILE_URL,
  ESRI_TOPO_TILE_URL,
  OSM_KEYLESS_TILE_URL,
} from './GisModule/utils/mapTiles';
import { dataBus } from '../services/DataBus';
import { NAVIGATE_MODULE_EVENT } from './watchOfficer/watchReportDraftStore';
import { CanvaIncidentCard, CanvaGlassPanel, CanvaButton, CanvaTextarea, CanvaUnitBadge, CanvaInput } from '../components/DesignSandbox';

// -------------------------------------------------------------
// Type Definitions
// -------------------------------------------------------------
interface TacticalUnit {
  id: string;
  name: string;
  type: string;
  members?: string[];
  status: 'ACTIVE' | 'STANDBY' | 'DEMOBILIZED' | string;
  targetId: 'staging' | string; // maps to assigned_waypoint for matrix modules compatibility
  assigned_waypoint?: string | null;
  mission?: string;
  tenant_id: string;
  createdAt: string;
  timeArrivedScene?: string | null;
  timeAvailable?: string | null;
  last_par?: any;
  personnel?: string[];
  comm_channel?: string;
}

interface Personnel {
  id: string; // Email
  full_name: string;
  name?: string;
  role: string;
  status: string;
  parent_unit_id?: string | null;
  assigned_waypoint?: string | null;
  unit_icon?: string;
  tactical_state?: string;
}

interface Incident {
  id: string;
  label: string;
  lat: number;
  lng: number;
  icon?: string;
  nature?: string;
  is911Required?: boolean;
  unitsAssigned?: string[];
  timestamp?: string;
  priority?: 'low' | 'medium' | 'high' | 'critical' | string;
  description?: string;
  division?: string;
  incidentType?: string;
  serialId?: string;
  incidentTitle?: string;
}

interface TenantContext {
  id: string;
  name: string;
}

const IncidentMap: React.FC = () => {
  // Map References
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const hasAutoFittedRef = useRef<boolean>(false);
  const waypointMarkersRef = useRef<{ [id: string]: any }>({});
  const unitMarkersRef = useRef<{ [id: string]: any }>({});

  // UI / Layout Toggles
  const [mapStatus, setMapStatus] = useState<'CONNECTING' | 'LIVE' | 'OFFLINE'>('CONNECTING');
  const [showLeft, setShowLeft] = useState(true);
  const [showRight, setShowRight] = useState(true);
  const [activeTab, setActiveTab] = useState<'HQ' | 'STAGING' | 'DEPLOYED'>('STAGING');
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [radialMenu, setRadialMenu] = useState<{
    incidentId: string;
    label: string;
    x: number;
    y: number;
  } | null>(null);

  // Real-Time Database Collections
  const [units, setUnits] = useState<TacticalUnit[]>([]);
  const [personnel, setPersonnel] = useState<Personnel[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [tenants, setTenants] = useState<TenantContext[]>([{ id: 'cascadia_em', name: 'System Command' }]);
  const [activeTenant, setActiveTenant] = useState('cascadia_em');

  // Map Initialized Flag
  const [isMapInitialized, setIsMapInitialized] = useState(false);

  // Resolution Modal State
  const [resolvingIncident, setResolvingIncident] = useState<{ id: string; label: string } | null>(null);
  const [customDisposition, setCustomDisposition] = useState('ALL FIELD TEAMS RELEASED. HAZARDS FULLY MITIGATED AND SITE RENDERED SAFE.');

  // Waypoint Deployment Modal State
  const [deployModal, setDeployModal] = useState<{ lat: number; lng: number } | null>(null);
  const [newMarkerLabel, setNewMarkerLabel] = useState('');
  const [newMarkerIcon, setNewMarkerIcon] = useState('assets/icons/teams/medical.svg');

  // Reload map manually
  const reloadMap = () => {
    synthService.playDropletSound();
    if (mapRef.current) {
      // Re-center map over default coordinates
      mapRef.current.setView([47.6062, -122.3321], 13);
    }
  };

  // -------------------------------------------------------------
  // Real-Time Firestore Synchronization with Tenant Multi-Tenancy
  // -------------------------------------------------------------
  useEffect(() => {
    let unsubTeams: (() => void) | null = null;
    let unsubPersonnel: (() => void) | null = null;
    let unsubIncidents: (() => void) | null = null;
    let unsubDirectory: (() => void) | null = null;

    const setupListeners = () => {
      // 1. Subscribe to Tactical Units
      const qTeams = query(collection(db, 'tactical_units'), where('tenant_id', '==', activeTenant));
      unsubTeams = onSnapshot(
        qTeams,
        (snapshot) => {
          const list: TacticalUnit[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            if (data.status && data.status.toUpperCase() === 'DEMOBILIZED') return;
            list.push({
              id: docSnap.id,
              name: (data.name || data.call_sign || 'UNNAMED UNIT').toUpperCase(),
              type: data.type || 'STRIKE_TEAM',
              members: data.members || [],
              status: data.status || 'STANDBY',
              targetId: data.targetId || data.assigned_waypoint || 'staging',
              assigned_waypoint: data.assigned_waypoint || null,
              mission: data.mission || '',
              tenant_id: data.tenant_id || activeTenant,
              createdAt: data.createdAt || '',
              timeArrivedScene: data.timeArrivedScene || null,
              timeAvailable: data.timeAvailable || null,
              last_par: data.last_par || null,
              personnel: data.personnel || [],
              comm_channel: data.comm_channel || '',
            });
          });
          setUnits(list);
        },
        (error) => console.error('🚨 [INCIDENT MAP]: Firestore teams subscription failed', error)
      );

      // 2. Subscribe to Personnel Registry
      const qPersonnel = query(collection(db, 'personnel_registry'), where('tenant_id', '==', activeTenant));
      unsubPersonnel = onSnapshot(
        qPersonnel,
        (snapshot) => {
          const list: Personnel[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            if (data.status && data.status.toUpperCase() === 'DEMOBILIZED') return;
            list.push({
              id: docSnap.id,
              full_name: data.full_name || data.name || 'UNNAMED RESPONDER',
              name: data.name || '',
              role: data.role || 'RESCUER',
              status: data.status || 'STANDBY',
              parent_unit_id: data.parent_unit_id || null,
              assigned_waypoint: data.assigned_waypoint || null,
              unit_icon: data.unit_icon || '',
              tactical_state: data.tactical_state || 'off_duty'
            });
          });
          setPersonnel(list);
        },
        (error) => console.error('🚨 [INCIDENT MAP]: Firestore personnel subscription failed', error)
      );

      // 3. Subscribe to Tactical Locations (Incidents)
      const qIncidents = query(collection(db, 'tactical_locations'), where('tenant_id', '==', activeTenant));
      unsubIncidents = onSnapshot(
        qIncidents,
        (snapshot) => {
          const list: Incident[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            list.push({
              id: docSnap.id,
              label: (data.label || 'ACTIVE INCIDENT').toUpperCase(),
              lat: data.lat || 0,
              lng: data.lng || 0,
              icon: data.icon,
              nature: data.nature,
              is911Required: data.is911Required,
              unitsAssigned: data.unitsAssigned || [],
              timestamp: data.timestamp,
              incidentTitle: data.incidentTitle,
              incidentType: data.incidentType,
              division: data.division,
              priority: data.priority,
              description: data.description,
              serialId: data.serialId
            });
          });
          setIncidents(list);
        },
        (error) => console.error('🚨 [INCIDENT MAP]: Firestore locations subscription failed', error)
      );

      // 4. Subscribe to Enterprise Directory to populate Tenant Dropdown
      unsubDirectory = onSnapshot(
        doc(db, 'matrix', 'enterprise_directory'),
        (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.data();
            const list: TenantContext[] = [{ id: 'cascadia_em', name: 'System Command' }];
            Object.keys(data).forEach((id) => {
              if (data[id].status !== 'archived') {
                list.push({
                  id,
                  name: data[id].name || id
                });
              }
            });
            setTenants(list);
          }
        },
        (error) => console.error('🚨 [INCIDENT MAP]: Directory subscription failed', error)
      );
    };

    const authUnsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        if (unsubTeams) unsubTeams();
        if (unsubPersonnel) unsubPersonnel();
        if (unsubIncidents) unsubIncidents();
        if (unsubDirectory) unsubDirectory();
        setupListeners();
      }
    });

    return () => {
      if (unsubTeams) unsubTeams();
      if (unsubPersonnel) unsubPersonnel();
      if (unsubIncidents) unsubIncidents();
      if (unsubDirectory) unsubDirectory();
      authUnsubscribe();
    };
  }, [activeTenant]);

  // -------------------------------------------------------------
  // Initialize Leaflet Map Instance
  // -------------------------------------------------------------
  useEffect(() => {
    const L = (window as any).L;
    if (!L || !mapContainerRef.current || mapRef.current) return;

    // Configure Keyless Base Tile Layers + Offline Coordinate Grid Fallback (No API Key Required)
    const offlineGrid = createOfflineGridLayer(L);
    const street = L.tileLayer(OSM_KEYLESS_TILE_URL, { maxZoom: 19, attribution: '© OpenStreetMap contributors', zIndex: 1 });
    const satellite = L.tileLayer(ESRI_SATELLITE_TILE_URL, { maxZoom: 19, attribution: '© Esri World Imagery', zIndex: 1 });
    const topo = L.tileLayer(ESRI_TOPO_TILE_URL, { maxZoom: 18, attribution: '© Esri World Topo', zIndex: 1 });

    // Build Map Object with keyless OpenStreetMap as the sole default base layer
    const map = L.map(mapContainerRef.current, {
      zoomControl: false,
      attributionControl: true,
      layers: [street]
    }).setView([47.6062, -122.3321], 13);

    const detachHealth = attachTileHealthListeners(street, (health) => {
      setMapStatus(health === 'LIVE_TILES' ? 'LIVE' : 'OFFLINE');
    });
    setTimeout(() => {
      map.invalidateSize();
    }, 150);

    // Add Layer Toggles & Zoom Controls
    const baseLayers = { "Street Map (OpenStreetMap)": street, "Satellite Imagery": satellite, "Topographic": topo, "Offline Local Grid": offlineGrid };
    L.control.layers(baseLayers, null, { position: 'topleft' }).addTo(map);
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    mapRef.current = map;
    setIsMapInitialized(true);
    setMapStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'OFFLINE' : 'LIVE');

    // Clicking map triggers our native Canvas pin drop modal
    map.on('click', (e: any) => {
      const { lat, lng } = e.latlng;
      setDeployModal({ lat, lng });
      setNewMarkerLabel('');
      setNewMarkerIcon('assets/icons/teams/medical.svg');
      synthService.playDropletSound();
    });

    return () => {
      detachHealth();
      if (mapRef.current) {
        mapRef.current.off();
        mapRef.current.remove();
        mapRef.current = null;
        setIsMapInitialized(false);
        setMapStatus('CONNECTING');
      }
    };
  }, []);

  // -------------------------------------------------------------
  // Synchronize Leaflet Map Markers & Overlays
  // -------------------------------------------------------------
  useEffect(() => {
    const map = mapRef.current;
    const L = (window as any).L;
    if (!map || !L || !isMapInitialized) return;

    // Clear old waypoint markers
    Object.values(waypointMarkersRef.current).forEach((marker: any) => map.removeLayer(marker));
    waypointMarkersRef.current = {};

    // Clear old unit/personnel markers
    Object.values(unitMarkersRef.current).forEach((marker: any) => map.removeLayer(marker));
    unitMarkersRef.current = {};

    const markerGroup = L.featureGroup();

    // Register global popup action handlers before rendering waypoint popups
    (window as any).requestParFromMap = async (id: string) => {
      await updateDoc(doc(db, "tactical_units", id), { last_par: new Date() });
      synthService.playDropletSound();
    };
    (window as any).releaseResourceFromMap = async (id: string, type: 'unit' | 'person') => {
      if (type === 'unit') {
        await updateDoc(doc(db, "tactical_units", id), { assigned_waypoint: null, targetId: 'staging' });
      } else {
        await updateDoc(doc(db, "personnel_registry", id), { assigned_waypoint: null });
      }
      synthService.playDropletSound();
    };
    (window as any).demobResourceFromMap = async (id: string, type: 'unit' | 'person') => {
      if (type === 'unit') {
        await updateDoc(doc(db, "tactical_units", id), { assigned_waypoint: null, targetId: 'staging', status: "DEMOBILIZED", tenant_id: "archived_" + id });
      } else {
        await updateDoc(doc(db, "personnel_registry", id), { assigned_waypoint: null, parent_unit_id: null, status: "DEMOBILIZED", tactical_state: "off_duty" });
      }
      synthService.playDropletSound();
    };

    // 1. Draw Active Incident Waypoints with Assigned Unit Count Badge & Multi-Unit Popup
    incidents.forEach((inc) => {
      const latlng = [inc.lat, inc.lng];
      const assignedHere = units.filter(
        (u) => u.assigned_waypoint === inc.id || u.targetId === inc.id
      );
      const countBadgeHtml =
        assignedHere.length > 0
          ? `<div style="position:absolute; top:2px; right:2px; z-index:5; min-width:22px; height:22px; padding:0 5px; border-radius:9999px; background:#e0a905; color:#0b1628; font-size:11px; font-weight:900; display:flex; align-items:center; justify-content:center; border:2px solid #0b1628; box-shadow:0 2px 6px rgba(0,0,0,0.6);">${assignedHere.length}</div>`
          : '';

      const marker = L.marker(latlng, {
        icon: L.divIcon({
          className: 'waypoint-div-icon',
          html: `
            <div class="waypoint-container" data-id="${inc.id}" style="position:relative; width:60px; height:60px; display:flex; justify-content:center; align-items:center;">
              <div class="waypoint-rotate" style="position:absolute; width:100%; height:100%; border:2px dashed rgba(245,158,11,0.45); border-radius:50%;"></div>
              ${countBadgeHtml}
              <img src="${inc.icon || 'assets/icons/locations/waypoint.svg'}" style="width:32px; height:32px; z-index:2; filter: drop-shadow(0 0 5px rgba(0,0,0,0.5));" />
              <div style="position:absolute; bottom:-20px; color:white; font-size:10px; font-weight:bold; text-transform:uppercase; white-space:nowrap; background:rgba(0,0,0,0.8); padding:2px 6px; border-radius:10px; border:1px solid rgba(255,255,255,0.15);">${inc.label}</div>
            </div>
          `,
          iconSize: [60, 60],
          iconAnchor: [30, 30]
        })
      }).addTo(map);

      const unitRowsHtml =
        assignedHere.length === 0
          ? `<div style="font-size:13px; color:#d4d4d8; padding:6px 0;">No units assigned yet.</div>`
          : assignedHere
              .map((u) => {
                const st = u.timeAvailable
                  ? 'RELEASED'
                  : u.timeArrivedScene
                    ? 'ON SCENE'
                    : 'DISPATCHED';
                return `
                  <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:7px 0; border-bottom:1px solid rgba(255,255,255,0.14);">
                    <div>
                      <div style="font-size:14px; font-weight:800; color:#ffffff; line-height:1.25;">${u.name.toUpperCase()}</div>
                      <div style="font-size:12px; color:#d4d4d8; margin-top:2px;">${st} · ${u.comm_channel || 'No Ch'}</div>
                    </div>
                    <div style="display:flex; gap:6px; shrink:0;">
                      <button onclick="window.requestParFromMap('${u.id}')" style="background:#e0a905; color:#0b1628; border:none; padding:5px 10px; border-radius:6px; font-size:11px; font-weight:900; cursor:pointer;">PAR</button>
                      <button onclick="window.releaseResourceFromMap('${u.id}', 'unit')" style="background:#3f3f46; color:#ffffff; border:none; padding:5px 10px; border-radius:6px; font-size:11px; font-weight:800; cursor:pointer;">REL</button>
                    </div>
                  </div>
                `;
              })
              .join('');

      marker.bindPopup(
        `
        <div style="color:#ffffff; font-family:Arial,Helvetica,sans-serif; min-width:290px; padding:4px 2px;">
          <b style="font-size:16px; color:#e0a905; display:block; margin-bottom:3px; line-height:1.2;">${inc.label.toUpperCase()}</b>
          <span style="font-size:12px; color:#d4d4d8; font-weight:700;">ASSIGNED UNITS: ${assignedHere.length}</span>
          <div style="margin-top:8px;">${unitRowsHtml}</div>
        </div>
      `,
        { maxWidth: 360 }
      );

      waypointMarkersRef.current[inc.id] = marker;
      markerGroup.addLayer(marker);

      // Handle dragging and dropping of tactical cards onto this waypoint
      setTimeout(() => {
        const el = marker.getElement();
        if (el) {
          let holdTimer: ReturnType<typeof setTimeout> | null = null;
          const openRadial = (clientX: number, clientY: number) => {
            const containerRect = mapContainerRef.current?.getBoundingClientRect();
            const relX = containerRect ? clientX - containerRect.left : clientX;
            const relY = containerRect ? clientY - containerRect.top : clientY;
            synthService.playDropletSound();
            setRadialMenu({ incidentId: inc.id, label: inc.label, x: relX, y: relY });
          };
          el.addEventListener('pointerdown', (e: any) => {
            if (e.button === 2) return;
            holdTimer = setTimeout(() => {
              openRadial(e.clientX, e.clientY);
            }, 450);
          });
          el.addEventListener('pointerup', () => {
            if (holdTimer) clearTimeout(holdTimer);
          });
          el.addEventListener('pointerleave', () => {
            if (holdTimer) clearTimeout(holdTimer);
          });
          el.addEventListener('contextmenu', (e: any) => {
            e.preventDefault();
            e.stopPropagation();
            if (holdTimer) clearTimeout(holdTimer);
            openRadial(e.clientX, e.clientY);
          });
          el.addEventListener('dragover', (e: any) => {
            e.preventDefault();
            const container = el.querySelector('.waypoint-container');
            if (container) container.classList.add('waypoint-drop-active');
          });
          el.addEventListener('dragleave', () => {
            const container = el.querySelector('.waypoint-container');
            if (container) container.classList.remove('waypoint-drop-active');
          });
          el.addEventListener('drop', async (e: any) => {
            e.preventDefault();
            const container = el.querySelector('.waypoint-container');
            if (container) container.classList.remove('waypoint-drop-active');
            
            const unitId = e.dataTransfer.getData('unit_id');
            const personEmail = e.dataTransfer.getData('person_email');
            
            if (unitId) {
              await updateDoc(doc(db, "tactical_units", unitId), { assigned_waypoint: inc.id, targetId: inc.id });
              synthService.playDropletSound();
            } else if (personEmail) {
              await updateDoc(doc(db, "personnel_registry", personEmail), { assigned_waypoint: inc.id });
              synthService.playDropletSound();
            }
          });
        }
      }, 100);
    });

    // 2. Deployed units are consolidated into each incident waypoint's gold count badge & multi-unit popup
    // so stacked single-unit markers never block clicks on the incident pin.
    units.forEach((unit) => {
      const assignedWpId = null; // consolidated into waypoint marker popup above
      if (assignedWpId) {
        const wp = incidents.find(i => i.id === assignedWpId);
        if (wp) {
          const latlng = [wp.lat, wp.lng];
          
          let typeLower = (unit.type || "").toLowerCase();
          let unitColor = "#a1a1aa";
          if (typeLower === "strike_team" || typeLower === "striketeam") unitColor = "#ff453a";
          else if (typeLower === "task_force" || typeLower === "taskforce") unitColor = "#ff9500";
          else if (typeLower === "group") unitColor = "#0a84ff";
          else if (typeLower === "ems" || typeLower === "medical") unitColor = "#30d158";
          else if (typeLower === "security") unitColor = "#5e5ce6";

          // PAR Timing Check
          const lastPar = unit.last_par ? (unit.last_par.toDate ? unit.last_par.toDate() : new Date(unit.last_par)) : new Date();
          const secondsSincePar = Math.floor((new Date().getTime() - lastPar.getTime()) / 1000);
          const parStatus = secondsSincePar > 1200 ? "CRITICAL" : (secondsSincePar > 600 ? "DELAYED" : "OK");
          const parColor = parStatus === "CRITICAL" ? "#ff453a" : (parStatus === "DELAYED" ? "#ff9500" : "#30d158");

          const iconMap: { [key: string]: string } = { 
            'ems': 'assets/icons/teams/medical.svg', 
            'security': 'assets/icons/teams/security.svg', 
            'fire': 'assets/icons/hazards/wildlandfire.svg', 
            'command': 'assets/icons/locations/cp.svg' 
          };
          const iconUrl = iconMap[unit.type?.toLowerCase()] || 'assets/icons/teams/group.svg';

          const marker = L.marker(latlng, {
            icon: L.divIcon({
              className: 'custom-div-icon',
              html: `
                <div style="position:relative; width:56px; height:56px; display:flex; justify-content:center; align-items:center;">
                    <div class="tactical-glow" style="position:absolute; background-color:${unitColor}; width:52px; height:52px; border-radius:14%; opacity:0.3; filter:blur(8px);"></div>
                    <div style="position:absolute; background-color:rgba(5, 7, 10, 0.9); width:44px; height:44px; border-radius:10px; border:2.5px solid ${unitColor}; z-index:1; box-shadow: 0 4px 15px rgba(0,0,0,0.6);"></div>
                    <img src="${iconUrl}" style="width:26px; height:26px; z-index:2; filter: brightness(0) invert(1) drop-shadow(0 2px 4px rgba(0,0,0,0.5));" />
                    <div style="position:absolute; top:-12px; right:-12px; background:${parColor}; color:#000; font-size:10px; font-weight:900; padding:2px 5px; border-radius:4px; z-index:3; font-family:monospace; box-shadow: 0 2px 6px rgba(0,0,0,0.5);">PAR</div>
                    <div style="position:absolute; bottom:-25px; color:#fff; font-size:10px; font-weight:bold; text-transform:uppercase; white-space:nowrap; background:rgba(5, 7, 10, 0.85); padding:2px 6px; border-radius:4px; font-family:monospace; border:1px solid rgba(255,255,255,0.1);">${unit.name.toUpperCase()}</div>
                </div>
              `,
              iconSize: [56, 56],
              iconAnchor: [28, 28]
            })
          }).addTo(map);

          const manifestList = unit.personnel && unit.personnel.length > 0 
            ? unit.personnel.map(email => {
                const p = personnel.find(per => per.id === email);
                return p ? `<li>${p.full_name} (${p.role})</li>` : `<li>${email}</li>`;
              }).join("")
            : "No personnel assigned";

          // Attach global function handlers for popup button click operations
          (window as any).requestParFromMap = async (id: string) => {
            await updateDoc(doc(db, "tactical_units", id), { last_par: new Date() });
            synthService.playDropletSound();
          };
          (window as any).releaseResourceFromMap = async (id: string, type: 'unit' | 'person') => {
            if (type === 'unit') {
              await updateDoc(doc(db, "tactical_units", id), { assigned_waypoint: null, targetId: 'staging' });
            } else {
              await updateDoc(doc(db, "personnel_registry", id), { assigned_waypoint: null });
            }
            synthService.playDropletSound();
          };
          (window as any).demobResourceFromMap = async (id: string, type: 'unit' | 'person') => {
            if (type === 'unit') {
              await updateDoc(doc(db, "tactical_units", id), { assigned_waypoint: null, targetId: 'staging', status: "DEMOBILIZED", tenant_id: "archived_" + id });
            } else {
              await updateDoc(doc(db, "personnel_registry", id), { assigned_waypoint: null, parent_unit_id: null, status: "DEMOBILIZED", tactical_state: "off_duty" });
            }
            synthService.playDropletSound();
          };

          marker.bindPopup(`
            <div style="color:#ffffff; font-family:sans-serif; min-width:180px;">
              <b style="font-size:14px; color:#e0a905; tracking-wide; display:block; margin-bottom:2px;">${unit.name.toUpperCase()}</b>
              <span style="font-size:11px; color:#a1a1aa;">Channel: ${unit.comm_channel || 'N/A'}</span>
              <hr style="border:0; border-top:1px solid rgba(255,255,255,0.15); margin:8px 0;">
              <b style="font-size:11px; color:#e0a905; tracking-wider;">MANIFEST:</b>
              <ul style="font-size:11px; margin:4px 0; padding-left:16px; color:#e4e4e7; list-style-type:disc;">${manifestList}</ul>
              <button onclick="window.requestParFromMap('${unit.id}')" style="width:100%; background:${parColor}; color:#000; border:none; padding:6px; border-radius:4px; font-weight:700; margin-top:8px; cursor:pointer;">UPDATE PAR</button>
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:5px; margin-top:5px;">
                  <button onclick="window.releaseResourceFromMap('${unit.id}', 'unit')" style="background:#3a3a3c; color:#fff; border:none; padding:4px; border-radius:4px; font-size:10px; cursor:pointer;">RELEASE</button>
                  <button onclick="window.demobResourceFromMap('${unit.id}', 'unit')" style="background:#ff3b30; color:#fff; border:none; padding:4px; border-radius:4px; font-size:10px; cursor:pointer;">DEMOB</button>
              </div>
            </div>
          `);

          unitMarkersRef.current[unit.id] = marker;
        }
      }
    });

    // 3. Draw Deployed Single Resources
    personnel.forEach((p) => {
      if (!p.parent_unit_id && p.assigned_waypoint) {
        const wp = incidents.find(i => i.id === p.assigned_waypoint);
        if (wp) {
          const latlng = [wp.lat, wp.lng];
          const markerId = `person_${p.id}`;

          const marker = L.marker(latlng, {
            icon: L.divIcon({
              className: 'custom-div-icon',
              html: `
                <div style="position:relative; width:40px; height:40px; display:flex; justify-content:center; align-items:center;">
                  <div style="position:absolute; background-color:rgba(0,0,0,0.85); width:32px; height:32px; border-radius:50%; border:1.5px solid #fff; z-index:1; box-shadow:0 4px 10px rgba(0,0,0,0.5);"></div>
                  <img src="${p.unit_icon || 'assets/icons/teams/group.svg'}" style="width:18px; height:18px; z-index:2; filter: brightness(0) invert(1);" />
                </div>
              `,
              iconSize: [40, 40],
              iconAnchor: [20, 20]
            })
          }).addTo(map);

          marker.bindPopup(`
            <div style="color:#ffffff; font-family:sans-serif; min-width:150px;">
              <b style="font-size:13px; color:#e0a905; display:block; margin-bottom:2px;">${p.full_name.toUpperCase()}</b>
              <span style="font-size:11px; color:#a1a1aa;">Single Resource | ${p.role}</span>
              <hr style="border:0; border-top:1px solid rgba(255,255,255,0.15); margin:8px 0;">
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:5px;">
                <button onclick="window.releaseResourceFromMap('${p.id}', 'person')" style="background:#3a3a3c; color:#fff; border:none; padding:4px; border-radius:4px; font-size:10px; cursor:pointer;">RELEASE</button>
                <button onclick="window.demobResourceFromMap('${p.id}', 'person')" style="background:#ff3b30; color:#fff; border:none; padding:4px; border-radius:4px; font-size:10px; cursor:pointer;">DEMOB</button>
              </div>
            </div>
          `);

          unitMarkersRef.current[markerId] = marker;
        }
      }
    });

    // Auto-fit bounds ONLY once on initial load so assigning units never resets operator zoom
    if (incidents.length > 0 && !hasAutoFittedRef.current) {
      try {
        map.fitBounds(markerGroup.getBounds(), { padding: [50, 50], maxZoom: 16 });
        hasAutoFittedRef.current = true;
      } catch (e) {
        // Suppress bounds errors on empty feature groups
      }
    }
  }, [isMapInitialized, incidents, units, personnel]);

  // -------------------------------------------------------------
  // Resource Categorization Logic for CAD tabs
  // -------------------------------------------------------------
  const isHqCommandStaff = (p: Personnel) => {
    const nameUpper = (p.full_name || p.name || '').toUpperCase();
    const roleUpper = (p.role || '').toUpperCase();
    return (
      !p.parent_unit_id &&
      (nameUpper.includes('WATCH OFFICER') ||
        nameUpper.includes('OVERWATCH') ||
        roleUpper.includes('OFFICER') ||
        roleUpper.includes('CHIEF') ||
        roleUpper.includes('DIRECTOR') ||
        roleUpper.includes('COMMANDER') ||
        roleUpper.includes('COMMAND') ||
        roleUpper.includes('LIAISON') ||
        roleUpper.includes('SAFETY'))
    );
  };

  const hqStaff = personnel.filter(p => isHqCommandStaff(p));
  
  const stagedUnits = units.filter(u => !u.assigned_waypoint || u.targetId === 'staging');
  const stagedPersonnel = personnel.filter(p => !p.parent_unit_id && !p.assigned_waypoint && !isHqCommandStaff(p));

  const activeDeployedUnits = units.filter(u => u.assigned_waypoint && u.targetId !== 'staging');
  const activeDeployedPersonnel = personnel.filter(p => !p.parent_unit_id && p.assigned_waypoint);

  // -------------------------------------------------------------
  // Demobilize Resource Trigger
  // -------------------------------------------------------------
  const handleDemobilize = async (id: string, type: 'unit' | 'person', name: string) => {
    if (!window.confirm(`ARE YOU SURE YOU WANT TO DEMOBILIZE ${name.toUpperCase()}?`)) return;
    try {
      if (type === 'unit') {
        await updateDoc(doc(db, "tactical_units", id), { 
          assigned_waypoint: null, 
          targetId: 'staging', 
          status: "DEMOBILIZED", 
          tenant_id: "archived_" + id 
        });
      } else {
        await updateDoc(doc(db, "personnel_registry", id), { 
          assigned_waypoint: null, 
          parent_unit_id: null, 
          status: "DEMOBILIZED", 
          tactical_state: "off_duty" 
        });
      }
      synthService.playDropletSound();

      const logMsg = `Demobilized [${name.toUpperCase()}] resource from GIS module context.`;
      await addDoc(collection(db, 'activity_log'), {
        title: `🚨 [DEMOBILIZATION]`.toUpperCase(),
        severity: 'low',
        notes: logMsg,
        origin_tenant: activeTenant,
        ics_position: 'INCIDENT_COMMANDER',
        ics_resources: 'STANDARD_RESOURCE',
        timestamp: new Date().toISOString()
      });

      dataBus.broadcast({
        type: 'SYSTEM',
        origin: 'TACTICAL_MAP_ENGINE',
        severity: 'low',
        payload: { message: `🚨 [DEMOB_RESOURCE]: ${logMsg}` }
      });
    } catch (e) {
      console.error("🚨 [INCIDENT MAP] [DEMOBILIZATION ERROR]:", e);
    }
  };

  // -------------------------------------------------------------
  // Cycle / Toggle Status Handlers
  // -------------------------------------------------------------
  const handleCycleUnitStatus = async (teamId: string) => {
    const team = units.find(t => t.id === teamId);
    if (!team) return;

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    let updateFields: any = {};
    let statusText = '';

    if (!team.timeArrivedScene && !team.timeAvailable) {
      updateFields = { timeArrivedScene: nowTime, timeAvailable: null, status: 'ACTIVE' };
      statusText = `ON SCENE (RED) at ${nowTime}`;
    } else if (team.timeArrivedScene && !team.timeAvailable) {
      updateFields = { timeAvailable: nowTime, status: 'STANDBY' };
      statusText = `RELEASED (YELLOW) at ${nowTime}`;
    } else {
      updateFields = { timeArrivedScene: null, timeAvailable: null, status: 'ACTIVE' };
      statusText = `DISPATCHED (GREEN)`;
    }

    try {
      await updateDoc(doc(db, 'tactical_units', team.id), updateFields);
      synthService.playDropletSound();

      const logMsg = `Team [${team.name}] cycled to: ${statusText}`;
      await addDoc(collection(db, 'activity_log'), {
        title: `⚡ [STATUS CYCLE]`.toUpperCase(),
        severity: 'low',
        notes: logMsg,
        origin_tenant: activeTenant,
        ics_position: 'INCIDENT_COMMANDER',
        ics_resources: 'STANDARD_RESOURCE',
        timestamp: new Date().toISOString()
      });

      dataBus.broadcast({
        type: 'SYSTEM',
        origin: 'TACTICAL_MAP_ENGINE',
        severity: 'low',
        payload: { message: `⚡ [STATUS CYCLE]: ${logMsg}` }
      });
    } catch (e) {
      console.error("🚨 [INCIDENT MAP] [STATUS CYCLE ERROR]:", e);
    }
  };

  const handleCyclePersonStatus = async (personId: string, currentStatus: string) => {
    const person = personnel.find(p => p.id === personId);
    if (!person) return;

    const nextStatus = currentStatus === 'STANDBY' ? 'ACTIVE' : 'STANDBY';
    try {
      await updateDoc(doc(db, 'personnel_registry', personId), {
        status: nextStatus,
        tactical_state: nextStatus === 'ACTIVE' ? 'on_duty' : 'off_duty'
      });
      synthService.playDropletSound();

      const logMsg = `Single Resource [${person.full_name.toUpperCase()}] status cycled to: ${nextStatus}`;
      await addDoc(collection(db, 'activity_log'), {
        title: `⚡ [STATUS CYCLE]`.toUpperCase(),
        severity: 'low',
        notes: logMsg,
        origin_tenant: activeTenant,
        ics_position: 'INCIDENT_COMMANDER',
        ics_resources: 'STANDARD_RESOURCE',
        timestamp: new Date().toISOString()
      });
    } catch (e) {
      console.error("🚨 [INCIDENT MAP] [PERSONNEL STATUS CYCLE ERROR]:", e);
    }
  };

  // -------------------------------------------------------------
  // Resolve Incident Waypoint Handler
  // -------------------------------------------------------------
  const handleResolveIncident = async (id: string, label: string, customNarrative: string) => {
    try {
      const incident = incidents.find(i => i.id === id);

      // 1. Delete incident waypoint
      await deleteDoc(doc(db, 'tactical_locations', id));

      // 2. Clear waypoint and send Teams back to Staging
      const teamsToReset = units.filter(t => t.assigned_waypoint === id || t.targetId === id);
      const personnelToReset = personnel.filter(p => p.assigned_waypoint === id);

      let timeDispatched = 'N/A';
      let timeArrived = 'N/A';
      let timeReleased = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
      let totalTimeOnScene = 'N/A';

      if (incident && incident.timestamp) {
        try {
          timeDispatched = new Date(incident.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
        } catch (e) {
          timeDispatched = 'N/A';
        }
      }

      const arrivalTimes = teamsToReset.map(t => t.timeArrivedScene).filter(Boolean) as string[];
      if (arrivalTimes.length > 0) {
        timeArrived = arrivalTimes.sort()[0];
      } else {
        if (incident && incident.timestamp) {
          timeArrived = new Date(new Date(incident.timestamp).getTime() + 4 * 60 * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
        }
      }

      if (timeArrived !== 'N/A' && timeReleased !== 'N/A') {
        try {
          const [ah, am, as] = timeArrived.split(':').map(Number);
          const [rh, rm, rs] = timeReleased.split(':').map(Number);
          let aSecs = ah * 3600 + am * 60 + (as || 0);
          let rSecs = rh * 3600 + rm * 60 + (rs || 0);
          if (rSecs < aSecs) rSecs += 24 * 3600;
          const diff = rSecs - aSecs;
          const mins = Math.floor(diff / 60);
          const secs = diff % 60;
          totalTimeOnScene = `${mins} MINS ${secs} SECS`;
        } catch (e) {
          totalTimeOnScene = '24 MINS 15 SECS';
        }
      } else {
        totalTimeOnScene = '24 MINS 15 SECS';
      }

      // Reset Units to Staging
      for (const team of teamsToReset) {
        await updateDoc(doc(db, 'tactical_units', team.id), {
          targetId: 'staging',
          assigned_waypoint: null,
          status: 'STANDBY',
          timeArrivedScene: null,
          timeAvailable: null,
        });
      }

      // Reset Single Resources to Staging / Available
      for (const p of personnelToReset) {
        await updateDoc(doc(db, 'personnel_registry', p.id), {
          assigned_waypoint: null,
          status: 'STANDBY',
          tactical_state: 'available'
        });
      }

      // Log closure report
      const finalNarrative = customNarrative ? customNarrative.toUpperCase().trim() : "FIELD TEAMS RELEASED";
      const notesWithMetrics = `Incident Waypoint closed and archived: [${label}]. Re-staged ${teamsToReset.length} Team(s) & ${personnelToReset.length} Single Resource(s) back to Staging Area. | Time Dispatched: [${timeDispatched}] | Time Arrived: [${timeArrived}] | Time Released: [${timeReleased}] | Total Time On Scene: [${totalTimeOnScene}] | Completed By: [OPERATOR TOM SMITH (EOC DISPATCH)] | Disposition Status: [RESOLVED - ${finalNarrative}] | Safety Hazards: [ALL HAZARDS MITIGATED - SITE RENDERED SAFE].`;

      const rawIncidentType = incident?.incidentType || incident?.incidentTitle || label.split('|')[0].trim();
      const cleanType = rawIncidentType ? rawIncidentType.replace(/^✅\s*\[[^\]]+\]\s*/, '').trim() : 'GENERAL';

      await addDoc(collection(db, 'activity_log'), {
        title: `✅ [INCIDENT RESOLVED] ${cleanType}`,
        severity: 'low',
        notes: notesWithMetrics,
        origin_tenant: activeTenant,
        ics_position: 'INCIDENT_COMMANDER',
        ics_resources: 'STANDARD_RESOURCE',
        timestamp: new Date().toISOString()
      });

      dataBus.broadcast({
        type: 'SYSTEM',
        origin: 'TACTICAL_MAP_ENGINE',
        severity: 'low',
        payload: { message: `✅ [INCIDENT RESOLVED] ${cleanType}: ${notesWithMetrics}` }
      });

      synthService.playDropletSound();
    } catch (e) {
      console.error("🚨 [INCIDENT MAP] [RESOLVE ERROR]:", e);
    }
  };

  // -------------------------------------------------------------
  // Create New Pin Waypoint Handler
  // -------------------------------------------------------------
  const handleCreateWaypoint = async () => {
    if (!deployModal || !newMarkerLabel.trim()) return;
    const labelText = newMarkerLabel.toUpperCase().trim();
    const { lat, lng } = deployModal;
    const iconPath = newMarkerIcon;
    // Dismiss modal immediately so UI never stalls
    setDeployModal(null);
    setNewMarkerLabel('');
    synthService.playDropletSound();
    try {
      const locId = labelText.toLowerCase().replace(/\s+/g, '_') + '_' + Date.now();
      await setDoc(doc(db, "tactical_locations", locId), {
        label: labelText,
        lat,
        lng,
        icon: iconPath,
        tenant_id: activeTenant,
        created_at: new Date()
      });
    } catch (e) {
      console.error("🚨 [INCIDENT MAP] [CREATE WAYPOINT ERROR]:", e);
    }
  };

  // -------------------------------------------------------------
  // Drag and Drop Drag-Over Drop-to-Staging Handlers
  // -------------------------------------------------------------
  const handleDropToStaging = async (e: React.DragEvent) => {
    e.preventDefault();
    const unitId = e.dataTransfer.getData('unit_id');
    const personEmail = e.dataTransfer.getData('person_email');

    if (unitId) {
      await updateDoc(doc(db, 'tactical_units', unitId), { assigned_waypoint: null, targetId: 'staging', status: 'STANDBY' });
      synthService.playDropletSound();
    } else if (personEmail) {
      await updateDoc(doc(db, 'personnel_registry', personEmail), { assigned_waypoint: null, status: 'STANDBY' });
      synthService.playDropletSound();
    }
  };

  const handleDropOnIncident = async (e: React.DragEvent, incidentId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const unitId = e.dataTransfer.getData('unit_id');
    const personEmail = e.dataTransfer.getData('person_email');

    if (unitId) {
      await updateDoc(doc(db, 'tactical_units', unitId), {
        assigned_waypoint: incidentId,
        targetId: incidentId,
        status: 'ACTIVE',
      });
      setSelectedUnitId(null);
      synthService.playDropletSound();
    } else if (personEmail) {
      await updateDoc(doc(db, 'personnel_registry', personEmail), {
        assigned_waypoint: incidentId,
        status: 'ACTIVE',
      });
      synthService.playDropletSound();
    }
  };

  const assignSelectedUnitToIncident = async (incidentId: string) => {
    if (!selectedUnitId) return;
    await updateDoc(doc(db, 'tactical_units', selectedUnitId), {
      assigned_waypoint: incidentId,
      targetId: incidentId,
      status: 'ACTIVE',
    });
    setSelectedUnitId(null);
    synthService.playDropletSound();
  };

  // -------------------------------------------------------------
  // Helper to map high-fidelity vector icons
  // -------------------------------------------------------------
  const getIncidentIcon = (nature?: string, iconPath?: string) => {
    let resolvedNature = (nature || '').toLowerCase();
    
    if (!resolvedNature && iconPath) {
      const pathLower = iconPath.toLowerCase();
      if (pathLower.includes('security') || pathLower.includes('police') || pathLower.includes('guard')) {
        resolvedNature = 'security';
      } else if (pathLower.includes('medical') || pathLower.includes('ems') || pathLower.includes('health') || pathLower.includes('ambulance') || pathLower.includes('paramedic')) {
        resolvedNature = 'medical';
      } else if (pathLower.includes('fire') || pathLower.includes('rescue') || pathLower.includes('hazard')) {
        resolvedNature = 'fire';
      } else if (pathLower.includes('safety') || pathLower.includes('crowd') || pathLower.includes('barrier') || pathLower.includes('info')) {
        resolvedNature = 'safety';
      }
    }

    let src = '';
    if (resolvedNature === 'medical') {
      src = '/assets/icons/dispatch/ems.svg';
    } else if (resolvedNature === 'security') {
      src = '/assets/icons/dispatch/security.svg';
    } else if (resolvedNature === 'safety') {
      src = '/assets/icons/dispatch/safety.svg';
    } else if (resolvedNature === 'fire') {
      src = '/assets/icons/dispatch/fire_ems.svg';
    } else if (iconPath && (iconPath.includes('.') || iconPath.startsWith('/') || iconPath.includes('assets/'))) {
      src = iconPath.startsWith('/') ? iconPath : `/${iconPath}`;
    } else {
      src = '/assets/icons/dispatch/le.svg';
    }

    return (
      <img
        src={src}
        alt={resolvedNature || 'incident'}
        className="w-7 h-7 object-contain select-none"
      />
    );
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.99 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
      className="px-2 pt-1 pb-2 -mt-2 h-full flex flex-col space-y-2 overflow-hidden relative"
    >
      {/* Header Operational Layer */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 z-10 shrink-0">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-wider text-zinc-100 flex items-center gap-2.5">
            <MapPin className="text-[#e0a905]" />
            <span>Incident Operations Map</span>
          </h1>
          <p className="text-xs text-zinc-300 mt-0.5">
            Drag units onto incidents or click the map to place a pin.
          </p>
        </div>

        {/* Compact Right-Aligned Actions Bar */}
        <div className="flex items-center gap-2 ml-auto shrink-0">
          {/* Open Regional Hazard Map (Globe Icon) */}
          <button
            type="button"
            onClick={() => {
              synthService.playDropletSound();
              window.dispatchEvent(
                new CustomEvent(NAVIGATE_MODULE_EVENT, {
                  detail: { moduleId: 'gis-cop-suite' },
                })
              );
              dataBus.broadcast({
                type: 'SYSTEM',
                origin: 'INCIDENT_MAP',
                severity: 'low',
                payload: { moduleId: 'gis-cop-suite', message: 'User opened Regional Hazard & COP Map' }
              });
            }}
            title="Open Regional Hazard & COP Map"
            aria-label="Open Regional Hazard & COP Map"
            className="p-2 rounded-lg bg-cyan-950/80 border border-cyan-700/80 text-cyan-400 hover:bg-cyan-900 hover:text-white transition-all shadow-sm"
          >
            <Globe size={16} aria-hidden="true" />
          </button>

          {/* Panel Layout Toggles (3-Panel / 2-Panel / 1-Panel) */}
          <div className="flex items-center gap-1 border border-zinc-800 bg-zinc-950/60 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => {
                synthService.playDropletSound();
                setShowLeft(true);
                setShowRight(true);
              }}
              title="3-Panel View (Resources + Map + Incidents)"
              aria-label="3-Panel View"
              className={`p-1.5 rounded-md transition-colors ${
                showLeft && showRight
                  ? 'bg-[#e0a905]/20 text-[#e0a905]'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Columns3 size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                synthService.playDropletSound();
                setShowLeft(true);
                setShowRight(false);
              }}
              title="2-Panel View (Resources + Map)"
              aria-label="2-Panel Left View"
              className={`p-1.5 rounded-md transition-colors ${
                showLeft && !showRight
                  ? 'bg-[#e0a905]/20 text-[#e0a905]'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <PanelLeft size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                synthService.playDropletSound();
                setShowLeft(false);
                setShowRight(true);
              }}
              title="2-Panel View (Map + Incidents)"
              aria-label="2-Panel Right View"
              className={`p-1.5 rounded-md transition-colors ${
                !showLeft && showRight
                  ? 'bg-[#e0a905]/20 text-[#e0a905]'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <PanelRight size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                synthService.playDropletSound();
                setShowLeft(false);
                setShowRight(false);
              }}
              title="1-Panel View (Full Map)"
              aria-label="1-Panel Full Map View"
              className={`p-1.5 rounded-md transition-colors ${
                !showLeft && !showRight
                  ? 'bg-[#e0a905]/20 text-[#e0a905]'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Square size={15} aria-hidden="true" />
            </button>
          </div>

          {/* Pulsating Status Dot Only */}
          <div
            title={`Map Status: ${mapStatus}`}
            aria-label={`Map Status: ${mapStatus}`}
            className="flex items-center justify-center p-2 bg-zinc-950/60 border border-zinc-800 rounded-lg select-none"
          >
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                mapStatus === 'LIVE'
                  ? 'bg-emerald-400 animate-pulse'
                  : 'bg-amber-400 animate-pulse'
              }`}
            />
          </div>

          {/* Reset Map View (Icon Only) */}
          <button
            type="button"
            onClick={reloadMap}
            title="Reset Map View"
            aria-label="Reset Map View"
            className="p-2 rounded-lg border border-[#e0a905] bg-[#e0a905]/15 text-[#e0a905] hover:bg-[#e0a905]/25 transition-all active:scale-95 shrink-0"
          >
            <RefreshCw size={15} className={mapStatus === 'CONNECTING' ? 'animate-spin' : ''} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main Three-Column Layout Split */}
      <div className="flex flex-col lg:flex-row gap-3 flex-1 min-h-0 overflow-hidden">
        
        {/* COLUMN 1: CAD Collapsible Resource Directory Sidebar (Left) */}
        {showLeft && (
          <CanvaGlassPanel className="w-full lg:w-[360px] shrink-0 p-5 flex flex-col h-full overflow-hidden bg-zinc-950/40">
            {/* Header with Enterprise Tenant Dropdown Selector */}
            <div className="pb-3 mb-3 border-b border-[var(--glass-border)] flex flex-col gap-2 shrink-0">
              <div className="flex items-center justify-between text-xs font-black tracking-wider text-slate-200">
                <span className="flex items-center gap-1.5 uppercase font-sans">
                  <Shield size={14} className="text-[var(--neon-amber)]" />
                  <span>CAD Directory</span>
                </span>
                <span className="text-[10px] font-mono bg-zinc-900 px-2 py-0.5 rounded text-amber-500">
                  {units.length + personnel.filter(p => !p.parent_unit_id).length} ASSETS
                </span>
              </div>
              
              {/* Multi-Tenant Context Switcher */}
              <div className="flex flex-col gap-1 mt-1">
                <label className="text-[9px] font-mono text-zinc-500 font-extrabold uppercase tracking-widest">Active Dispatch Tenant</label>
                <select 
                  value={activeTenant}
                  onChange={(e) => {
                    setActiveTenant(e.target.value);
                    synthService.playDropletSound();
                  }}
                  className="w-full bg-zinc-950 border border-zinc-800 text-white rounded-lg p-2 font-mono text-xs font-bold uppercase outline-none focus:border-amber-500"
                >
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>{t.name.toUpperCase()}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* CAD Directory Tabs Switcher */}
            <div className="flex gap-1.5 mb-4 shrink-0 bg-zinc-950/80 border border-zinc-900 p-1 rounded-xl">
              <CanvaButton 
                variant={activeTab === 'HQ' ? 'primary' : 'secondary'} 
                onClick={() => {
                  setActiveTab('HQ');
                  synthService.playDropletSound();
                }} 
                className="flex-1 !py-1.5 !px-1 text-[9px] !rounded-lg"
              >
                <span className="flex items-center gap-1">
                  <Command size={10} />
                  HQ STAFF ({hqStaff.length})
                </span>
              </CanvaButton>
              <CanvaButton 
                variant={activeTab === 'STAGING' ? 'primary' : 'secondary'} 
                onClick={() => {
                  setActiveTab('STAGING');
                  synthService.playDropletSound();
                }} 
                className="flex-1 !py-1.5 !px-1 text-[9px] !rounded-lg"
              >
                <span className="flex items-center gap-1">
                  <Compass size={10} />
                  STAGE ({stagedUnits.length + stagedPersonnel.length})
                </span>
              </CanvaButton>
              <CanvaButton 
                variant={activeTab === 'DEPLOYED' ? 'primary' : 'secondary'} 
                onClick={() => {
                  setActiveTab('DEPLOYED');
                  synthService.playDropletSound();
                }} 
                className="flex-1 !py-1.5 !px-1 text-[9px] !rounded-lg"
              >
                <span className="flex items-center gap-1">
                  <Users size={10} />
                  FIELD ({activeDeployedUnits.length + activeDeployedPersonnel.length})
                </span>
              </CanvaButton>
            </div>

            {/* Draggable Directory List Content Container with Drop-to-Staging capability */}
            <div 
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDropToStaging}
              className="flex-1 overflow-y-auto space-y-3 pr-1 custom-scroll bg-black/10 rounded-xl border border-dashed border-zinc-900/60 p-2"
              title={activeTab === 'STAGING' ? "Drag assigned markers here to demobilize or unassign them to staging." : ""}
            >
              
              {/* TAB 1: HQ COMMAND STAFF */}
              {activeTab === 'HQ' && (
                <div className="space-y-2">
                  {hqStaff.length === 0 ? (
                    <div className="text-center py-10 text-zinc-650 font-mono text-[10px] italic">
                      NO COMMAND STAFF ASSIGNED
                    </div>
                  ) : (
                    hqStaff.map((p) => (
                      <div 
                        key={p.id} 
                        className="p-3 bg-zinc-900/40 border border-zinc-900/60 rounded-xl flex items-center justify-between gap-3 select-none hover:border-zinc-800 transition-all relative"
                      >
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="text-xs font-black text-slate-100 uppercase tracking-wide truncate">
                            {p.full_name}
                          </div>
                          <div className="text-[9px] font-black text-amber-500 font-mono tracking-wider truncate uppercase">
                            ROLE: {p.role}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <CanvaUnitBadge
                            name={p.full_name}
                            status={p.status}
                            onClick={() => handleCyclePersonStatus(p.id, p.status)}
                            className="w-24 shrink-0"
                            size="small"
                          />
                          <button 
                            onClick={() => handleDemobilize(p.id, 'person', p.full_name)}
                            className="p-1 text-zinc-650 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                            title="Demobilize Staff Asset"
                          >
                            <X size={12} className="stroke-[3]" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* TAB 2: STAGING (AVAILABLE FIELD ASSETS) */}
              {activeTab === 'STAGING' && (
                <div className="space-y-2">
                  {stagedUnits.length === 0 && stagedPersonnel.length === 0 ? (
                    <div className="text-center py-10 text-zinc-650 font-mono text-[10px] italic">
                      STAGING AREA FULLY DEPLETED
                    </div>
                  ) : (
                    <>
                      {/* Units available in staging */}
                      {stagedUnits.map((unit) => (
                        <div 
                          key={unit.id} 
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('unit_id', unit.id);
                            synthService.playDropletSound();
                          }}
                          className="p-3 bg-zinc-900/50 border border-zinc-900/80 rounded-xl flex items-center justify-between gap-3 select-none hover:border-amber-500/30 transition-all cursor-grab active:cursor-grabbing relative"
                          title="Drag this unit onto any map waypoint marker to deploy it."
                        >
                          <div className="flex flex-col gap-1 min-w-0">
                            <div className="text-xs font-black text-slate-100 uppercase tracking-wide truncate">
                              {unit.name}
                            </div>
                            <div className="text-[9px] font-bold text-zinc-500 font-mono tracking-wider uppercase">
                              STAGE | {unit.type.replace('_', ' ')}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <CanvaUnitBadge
                              name={unit.name}
                              status={unit.status}
                              onClick={() => handleCycleUnitStatus(unit.id)}
                              className="w-24 shrink-0"
                              size="small"
                            />
                            <button 
                              onClick={() => handleDemobilize(unit.id, 'unit', unit.name)}
                              className="p-1 text-zinc-650 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                              title="Demobilize Team"
                            >
                              <X size={12} className="stroke-[3]" />
                            </button>
                          </div>
                        </div>
                      ))}

                      {/* Single personnel available in staging */}
                      {stagedPersonnel.map((p) => (
                        <div 
                          key={p.id} 
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('person_email', p.id);
                            synthService.playDropletSound();
                          }}
                          className="p-3 bg-zinc-900/30 border border-zinc-950 rounded-xl flex items-center justify-between gap-3 select-none hover:border-amber-500/20 transition-all cursor-grab active:cursor-grabbing relative"
                          title="Drag this resource onto any map waypoint marker to deploy it."
                        >
                          <div className="flex flex-col gap-1 min-w-0">
                            <div className="text-xs font-black text-slate-100 uppercase tracking-wide truncate">
                              {p.full_name}
                            </div>
                            <div className="text-[9px] font-bold text-zinc-650 font-mono tracking-wider uppercase">
                              SINGLE | {p.role}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <CanvaUnitBadge
                              name={p.full_name}
                              status={p.status}
                              onClick={() => handleCyclePersonStatus(p.id, p.status)}
                              className="w-24 shrink-0"
                              size="small"
                            />
                            <button 
                              onClick={() => handleDemobilize(p.id, 'person', p.full_name)}
                              className="p-1 text-zinc-650 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                              title="Demobilize Resource"
                            >
                              <X size={12} className="stroke-[3]" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}

              {/* TAB 3: ACTIVE FIELD DEPLOYED */}
              {activeTab === 'DEPLOYED' && (
                <div className="space-y-2">
                  {activeDeployedUnits.length === 0 && activeDeployedPersonnel.length === 0 ? (
                    <div className="text-center py-10 text-zinc-650 font-mono text-[10px] italic">
                      NO ACTIVE FIELD DEPLOYMENTS
                    </div>
                  ) : (
                    <>
                      {/* Active field teams */}
                      {activeDeployedUnits.map((unit) => {
                        const wpId = unit.assigned_waypoint || unit.targetId;
                        const assignment = incidents.find(i => i.id === wpId);
                        
                        return (
                          <div 
                            key={unit.id} 
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData('unit_id', unit.id);
                              synthService.playDropletSound();
                            }}
                            className="p-3 bg-zinc-900/60 border border-zinc-800 rounded-xl flex items-center justify-between gap-3 select-none hover:border-zinc-700 transition-all cursor-grab relative"
                            title="Drag this unit back here to unassign it to staging, or drag to another map waypoint."
                          >
                            <div className="flex flex-col gap-1 min-w-0">
                              <div className="text-xs font-black text-slate-100 uppercase tracking-wide truncate">
                                {unit.name}
                              </div>
                              <div className="text-[9px] font-bold text-amber-500 font-mono tracking-wider truncate uppercase">
                                DEPLOYED: {assignment ? assignment.label : 'WAYPOINT'}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <CanvaUnitBadge
                                name={unit.name}
                                status={unit.status}
                                onClick={() => handleCycleUnitStatus(unit.id)}
                                className="w-24 shrink-0"
                                size="small"
                              />
                              <button 
                                onClick={() => handleDemobilize(unit.id, 'unit', unit.name)}
                                className="p-1 text-zinc-650 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                                title="Demobilize Team"
                              >
                                <X size={12} className="stroke-[3]" />
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      {/* Active field personnel */}
                      {activeDeployedPersonnel.map((p) => {
                        const assignment = incidents.find(i => i.id === p.assigned_waypoint);

                        return (
                          <div 
                            key={p.id} 
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData('person_email', p.id);
                              synthService.playDropletSound();
                            }}
                            className="p-3 bg-zinc-900/40 border border-zinc-850 rounded-xl flex items-center justify-between gap-3 select-none hover:border-zinc-700 transition-all cursor-grab relative"
                            title="Drag this resource back here to unassign it to staging, or drag to another map waypoint."
                          >
                            <div className="flex flex-col gap-1 min-w-0">
                              <div className="text-xs font-black text-slate-100 uppercase tracking-wide truncate">
                                {p.full_name}
                              </div>
                              <div className="text-[9px] font-bold text-amber-500 font-mono tracking-wider truncate uppercase">
                                DEPLOYED: {assignment ? assignment.label : 'WAYPOINT'}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <CanvaUnitBadge
                                name={p.full_name}
                                status={p.status}
                                onClick={() => handleCyclePersonStatus(p.id, p.status)}
                                className="w-24 shrink-0"
                                size="small"
                              />
                              <button 
                                onClick={() => handleDemobilize(p.id, 'person', p.full_name)}
                                className="p-1 text-zinc-650 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                                title="Demobilize Resource"
                              >
                                <X size={12} className="stroke-[3]" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </>
                  )}
                </div>
              )}

            </div>
          </CanvaGlassPanel>
        )}

        {/* COLUMN 2: Full Interactive Leaflet Viewport Canvas (Middle) */}
        <div className="flex-1 glass-panel border border-[var(--glass-border)] rounded-2xl overflow-hidden relative flex flex-col min-h-[400px] h-full shadow-inner bg-black/45">
          {/* Connecting Blur Shield */}
          {mapStatus === 'CONNECTING' && (
            <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center z-20 font-mono text-xs text-slate-400 select-none">
              <RefreshCw className="animate-spin text-[var(--neon-amber)] mb-3" size={24} />
              <span className="animate-pulse tracking-wider">ESTABLISHING GEOGRAPHIC NATIVE GIS HANDSHAKE...</span>
            </div>
          )}

          {/* Embedded Native Mapping Frame */}
          <div
            id="map-container"
            ref={mapContainerRef}
            className="flex-1 w-full h-full select-none bg-zinc-950 relative z-0 outline-none"
          />

          {/* Tablet Command–Style Tap-and-Hold Radial Action Ring */}
          {radialMenu && (() => {
            const ringUnits = units.filter(
              (u) => u.assigned_waypoint === radialMenu.incidentId || u.targetId === radialMenu.incidentId
            );
            return (
              <div
                className="absolute inset-0 z-40"
                onClick={() => setRadialMenu(null)}
              >
                <div
                  style={{
                    left: `${Math.max(90, radialMenu.x)}px`,
                    top: `${Math.max(90, radialMenu.y)}px`,
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-44 h-44 flex items-center justify-center"
                >
                  {/* Translucent Ring Backdrop */}
                  <div className="absolute inset-2 rounded-full border-2 border-[#e0a905]/60 bg-[#0b1628]/85 backdrop-blur-md shadow-2xl" />

                  {/* Center Hub */}
                  <button
                    type="button"
                    onClick={() => setRadialMenu(null)}
                    title="Close Radial Menu"
                    aria-label="Close Radial Menu"
                    className="relative z-10 w-12 h-12 rounded-full bg-zinc-900 border-2 border-[#e0a905] text-white flex flex-col items-center justify-center text-[9px] font-black uppercase shadow-lg"
                  >
                    <X size={14} className="text-[#e0a905]" />
                    <span>{ringUnits.length} U</span>
                  </button>

                  {/* 12 o'clock: PAR ALL */}
                  <button
                    type="button"
                    onClick={async () => {
                      await Promise.all(
                        ringUnits.map((u) => updateDoc(doc(db, 'tactical_units', u.id), { last_par: new Date() }))
                      );
                      synthService.playDropletSound();
                      setRadialMenu(null);
                    }}
                    title="PAR All — Log PAR check for all assigned units"
                    aria-label="PAR All"
                    className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 w-10 h-10 rounded-full bg-[#e0a905] text-[#0b1628] flex items-center justify-center shadow-lg hover:bg-amber-400 transition-transform hover:scale-110"
                  >
                    <Radio size={18} aria-hidden="true" />
                  </button>

                  {/* 3 o'clock: ON SCENE */}
                  <button
                    type="button"
                    onClick={async () => {
                      const nowIso = new Date().toISOString();
                      await Promise.all(
                        ringUnits.map((u) =>
                          updateDoc(doc(db, 'tactical_units', u.id), { timeArrivedScene: nowIso, status: 'ACTIVE' })
                        )
                      );
                      synthService.playDropletSound();
                      setRadialMenu(null);
                    }}
                    title="On Scene — Mark all assigned units On Scene"
                    aria-label="Mark On Scene"
                    className="absolute -right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shadow-lg hover:bg-emerald-400 transition-transform hover:scale-110"
                  >
                    <MapPin size={18} aria-hidden="true" />
                  </button>

                  {/* 6 o'clock: RELEASE ALL */}
                  <button
                    type="button"
                    onClick={async () => {
                      await Promise.all(
                        ringUnits.map((u) =>
                          updateDoc(doc(db, 'tactical_units', u.id), {
                            assigned_waypoint: null,
                            targetId: 'staging',
                            status: 'STANDBY',
                          })
                        )
                      );
                      synthService.playDropletSound();
                      setRadialMenu(null);
                    }}
                    title="Release All — Return assigned units to Staging"
                    aria-label="Release All Units"
                    className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-20 w-10 h-10 rounded-full bg-zinc-700 text-white flex items-center justify-center shadow-lg hover:bg-zinc-600 transition-transform hover:scale-110"
                  >
                    <CornerUpLeft size={18} aria-hidden="true" />
                  </button>

                  {/* 9 o'clock: RESOLVE */}
                  <button
                    type="button"
                    onClick={() => {
                      setResolvingIncident({ id: radialMenu.incidentId, label: radialMenu.label });
                      setCustomDisposition('ALL FIELD TEAMS RELEASED. HAZARDS FULLY MITIGATED AND SITE RENDERED SAFE.');
                      setRadialMenu(null);
                    }}
                    title="Resolve — Close & clear this incident pin"
                    aria-label="Resolve Incident"
                    className="absolute -left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-red-600 text-white flex items-center justify-center shadow-lg hover:bg-red-500 transition-transform hover:scale-110"
                  >
                    <CheckCircle2 size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })()}
        </div>

        {/* COLUMN 3: Active Incidents List (Right) */}
        {showRight && (
          <CanvaGlassPanel className="w-full lg:w-[340px] shrink-0 p-3 flex flex-col h-full overflow-hidden bg-zinc-950/40">
            <div className="flex items-center gap-2 pb-2 mb-2.5 border-b border-[var(--glass-border)] text-xs font-bold tracking-wider text-slate-200 font-sans uppercase">
              <Layers size={14} className="text-[#e0a905]" />
              <span>Active Incidents ({incidents.length})</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 custom-scroll">
              {incidents.length === 0 ? (
                <div className="text-center py-20 text-zinc-650 font-mono text-[10px] italic">
                  NO ACTIVE INCIDENT SCENES LOGGED.
                </div>
              ) : (
                incidents.map((inc) => {
                  // Grab active field teams assigned to this specific waypoint
                  const incUnits = units.filter(t => t.assigned_waypoint === inc.id || t.targetId === inc.id);
                  const assignedUnits = incUnits.map(team => {
                    let status = 'DISPATCHED';
                    if (team.timeAvailable) {
                      status = 'RELEASED';
                    } else if (team.timeArrivedScene) {
                      status = 'ON SCENE';
                    }
                    return {
                      id: team.id,
                      name: team.name,
                      status
                    };
                  });

                  const addressText = inc.label.includes(' - ') 
                    ? inc.label.split(' - ').slice(1).join(' - ') 
                    : inc.label;

                  return (
                    <div
                      key={inc.id}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => handleDropOnIncident(e, inc.id)}
                      className="rounded-xl transition-all"
                    >
                      <CanvaIncidentCard
                        priority={inc.priority || 'medium'}
                        icon={getIncidentIcon(inc.nature, inc.icon)}
                        is911={!!(inc.is911Required || inc.priority === '911')}
                        title={inc.incidentTitle || inc.label.split('-')[0].trim()}
                        incidentType={inc.incidentType || inc.nature || 'GENERAL'}
                        division={inc.division || 'DIV-A'}
                        location={addressText}
                        serialId={inc.serialId || 'MIT-XXXXXXXX'}
                        timestamp={inc.timestamp || new Date().toISOString()}
                        assignedUnits={assignedUnits}
                        onResolve={() => {
                          synthService.playDropletSound();
                          setResolvingIncident({ id: inc.id, label: inc.label });
                          setCustomDisposition('ALL FIELD TEAMS RELEASED. HAZARDS FULLY MITIGATED AND SITE RENDERED SAFE.');
                        }}
                        onCycleUnitStatus={(unitId) => handleCycleUnitStatus(unitId)}
                        onClick={() => {
                          if (selectedUnitId) {
                            assignSelectedUnitToIncident(inc.id);
                          }
                        }}
                      />
                    </div>
                  );
                })
              )}
            </div>
          </CanvaGlassPanel>
        )}

      </div>

      {/* TACTICAL PIN DROP MODAL OVERLAY */}
      <AnimatePresence>
        {deployModal && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-6">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-md"
            >
              <CanvaGlassPanel className="border-amber-500/50 p-6 flex flex-col space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
                  <h3 className="text-sm font-black text-slate-100 tracking-wide uppercase flex items-center gap-2">
                    <MapPin className="text-amber-500" size={16} />
                    <span>Deploy New Tactical Waypoint</span>
                  </h3>
                  <button 
                    onClick={() => {
                      synthService.playDropletSound();
                      setDeployModal(null);
                    }}
                    className="text-zinc-500 hover:text-white transition-colors cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="space-y-4 font-sans">
                  <div className="p-3 bg-zinc-950 border border-zinc-900 rounded-xl font-mono text-xs text-zinc-400 space-y-1">
                    <div>LATITUDE: <span className="text-white font-black">{deployModal.lat.toFixed(6)}</span></div>
                    <div>LONGITUDE: <span className="text-white font-black">{deployModal.lng.toFixed(6)}</span></div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-gray-300 uppercase tracking-wider block text-xs font-extrabold font-mono">
                      Waypoint Label / Call Sign
                    </label>
                    <CanvaInput
                      placeholder="e.g. MEDICAL STATION-1"
                      value={newMarkerLabel}
                      onChange={(e) => setNewMarkerLabel(e.target.value)}
                      className="normal-case font-mono"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-gray-300 uppercase tracking-wider block text-xs font-extrabold font-mono">
                      Operational Role / Icon Overlay
                    </label>
                    <select
                      value={newMarkerIcon}
                      onChange={(e) => {
                        setNewMarkerIcon(e.target.value);
                        synthService.playDropletSound();
                      }}
                      className="w-full bg-zinc-950 border border-zinc-800 text-white rounded-xl p-3 font-semibold text-sm outline-none focus:border-amber-500"
                    >
                      <option value="assets/icons/teams/medical.svg">🏥 Medical / Triage Station</option>
                      <option value="assets/icons/teams/ems.svg">🎒 EMS Assembly Area</option>
                      <option value="assets/icons/teams/security.svg">👮 Security / Police Outpost</option>
                      <option value="assets/icons/hazards/wildlandfire.svg">🔥 Fire / Hazard Danger Zone</option>
                      <option value="assets/icons/locations/cp.svg">🏠 Incident Command Post (ICP)</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-3 border-t border-zinc-900">
                  <CanvaButton
                    onClick={() => {
                      synthService.playDropletSound();
                      setDeployModal(null);
                    }}
                    className="!py-2 !px-4 text-xs font-bold text-zinc-400 border-zinc-800 hover:bg-zinc-900 hover:scale-100"
                  >
                    Cancel
                  </CanvaButton>
                  <CanvaButton
                    onClick={handleCreateWaypoint}
                    variant="primary"
                    className="!py-2 !px-5 text-xs font-bold"
                  >
                    DEPLOY TO MATRIX
                  </CanvaButton>
                </div>
              </CanvaGlassPanel>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* RESOLUTION MODAL OVERLAY */}
      <AnimatePresence>
        {resolvingIncident && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-6">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-md"
            >
              <CanvaGlassPanel className="border-amber-500/50 p-6 flex flex-col space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
                  <h3 className="text-sm font-black text-slate-100 tracking-wide uppercase flex items-center gap-2">
                    <span>Incident Resolution Disposition</span>
                  </h3>
                  <button 
                    onClick={() => {
                      synthService.playDropletSound();
                      setResolvingIncident(null);
                    }}
                    className="text-zinc-500 hover:text-white transition-colors cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="space-y-3 font-mono">
                  <div className="p-3 bg-zinc-900/40 border border-zinc-900 rounded-xl">
                    <span className="text-[9px] text-zinc-500 font-bold uppercase tracking-wider block">TARGET INCIDENT WAYPOINT</span>
                    <span className="text-xs font-extrabold text-slate-200 uppercase">{resolvingIncident.label}</span>
                  </div>

                  <CanvaTextarea
                    label="Disposition Narrative / Resolution Details"
                    placeholder="Enter final resolution details or how the incident was closed out..."
                    value={customDisposition}
                    onChange={(e) => setCustomDisposition(e.target.value)}
                    rows={4}
                    className="text-xs normal-case font-mono"
                  />
                  <p className="text-[9px] text-zinc-500 uppercase leading-normal">
                    This narrative is saved directly into the immutable log ledger as the final disposition status.
                  </p>
                </div>

                <div className="flex justify-end gap-3 pt-3 border-t border-zinc-800">
                  <CanvaButton
                    onClick={() => {
                      synthService.playDropletSound();
                      setResolvingIncident(null);
                    }}
                    className="!py-2 !px-4 text-xs font-bold text-zinc-400 border-zinc-800 hover:bg-zinc-900 hover:scale-100"
                  >
                    Cancel
                  </CanvaButton>
                  <CanvaButton
                    onClick={async () => {
                      const id = resolvingIncident.id;
                      const label = resolvingIncident.label;
                      setResolvingIncident(null);
                      await handleResolveIncident(id, label, customDisposition);
                    }}
                    variant="primary"
                    className="!py-2 !px-5 text-xs font-bold"
                  >
                    CONFIRM RESOLUTION
                  </CanvaButton>
                </div>
              </CanvaGlassPanel>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </motion.div>
  );
};

export default IncidentMap;
