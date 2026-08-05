import React, { useState } from 'react';
import { 
  Building2, Phone, ShieldAlert, Radio, ExternalLink, 
  Search, Truck, Copy, Check, Navigation, Filter, BookOpen, Shield,
  ChevronDown, ChevronUp
} from 'lucide-react';

export interface MedicalAsset {
  id: string;
  name: string;
  category: 'Hospital' | 'Air Medevac' | 'SAR Aviation' | 'Mobile EOC / Utility';
  traumaLevel?: string;
  location: string;
  county: string;
  region: 'Puget Sound' | 'Central WA' | 'Eastern WA' | 'Statewide';
  edPhone: string;
  transferPhone: string;
  radioFreq?: string;
  address: string;
  status: 'OPERATIONAL' | 'WILDFIRE SURGE' | 'ON-CALL' | 'READY' | 'ACTIVE DISPATCH';
  notes: string;
}

export interface RadioChannel {
  id: string;
  callSignHeader: string;
  channelName: string;
  frequency: string;
  rxTxPair?: string;
  tone: string;
  bandwidth: string;
  power?: string;
  band: 'VHF' | 'UHF' | '700/800 MHz' | 'HF' | '915 MHz ISM';
  serviceCategory: 'CEM Licensed' | 'VHF Mutual Aid' | 'UHF Interop' | 'Volunteer (GMRS/MURS)' | 'LoRa Mesh' | 'Marine VHF' | 'HF SHARES';
  nifogPageRef: string;
  primaryUsers: string;
  usageNotes: string;
}

export const ResourceCenter: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'seoc' | 'assets' | 'comms'>('seoc');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [commsServiceFilter, setCommsServiceFilter] = useState<string>('ALL');
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [expandedChannels, setExpandedChannels] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpandedChannels(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(text);
    setTimeout(() => setCopiedText(null), 1800);
  };

  const seocPods = [
    { name: 'Alert & Warning Center (AWC 24/7)', phone: '(253) 912-4901 / (800) 258-5990', email: 'Dutyofficer@mil.wa.gov', role: 'Statewide Emergency Alert & Warning Dispatch' },
    { name: 'EOC Supervisor / Policy Room', phone: '(253) 512-7040 / (253) 912-4997', email: 'seoc.policy@mil.wa.gov', role: 'Executive Command & Policy Operations' },
    { name: 'POD 1 - Public Information (PIO)', phone: '(253) 912-4982', email: 'seoc.pio@mil.wa.gov', role: 'ESF-15 External Affairs & Public Alerts' },
    { name: 'POD 2 - Planning Section', phone: '(253) 512-7018', email: 'seoc.planning@mil.wa.gov', role: 'Incident Action Plan (IAP) & SITREP Creation' },
    { name: 'POD 4 - Health & Agriculture', phone: '(253) 512-7026', email: 'seoc.esf8@mil.wa.gov', role: 'ESF-8 Public Health & ESF-11 Agriculture' },
    { name: 'POD 5 - Recovery & Mass Care', phone: '(253) 512-7031', email: 'seoc.esf6@mil.wa.gov', role: 'ESF-6 Sheltering & Human Services' },
    { name: 'POD 6 - Planning / GIS Mapping', phone: '(253) 512-7035', email: 'seoc.gis@mil.wa.gov', role: 'GIS Mapping & Airborne InfraRed Tracking' },
    { name: 'POD 9 - Operations Section (OSC)', phone: '(253) 912-4999 / (253) 512-7045', email: 'seoc.ops@mil.wa.gov', role: 'Tactical Resource Push & Field Ops' },
    { name: 'POD 10 - Logistics Section', phone: '(253) 512-7060', email: 'seoc.logistics@mil.wa.gov', role: 'ESF-7 Supply Chain & ISB Cross-Docking' },
    { name: 'POD 12 - Critical Infrastructure', phone: '(253) 912-4980 / (253) 912-4989', email: 'seoc.esf2@mil.wa.gov', role: 'ESF-2 Communications & Radio Interop' },
    { name: 'WA Guard Joint Operations (JOC)', phone: '(253) 512-8773 / (253) 512-8201', email: 'joc@mil.wa.gov', role: 'JTF Steelhead / Aviation / 10th CST' },
  ];

  const airAndMedicalAssets: MedicalAsset[] = [
    {
      id: 'hosp-01',
      name: 'Harborview Medical Center',
      category: 'Hospital',
      traumaLevel: 'Level 1 Trauma & Burn Center',
      location: 'Seattle, WA',
      county: 'King County',
      region: 'Puget Sound',
      edPhone: '(206) 744-3000',
      transferPhone: '(206) 744-4300',
      radioFreq: 'HEAR 155.340 MHz / PSERN 700MHz',
      address: '325 9th Ave, Seattle, WA 98104',
      status: 'OPERATIONAL',
      notes: 'Statewide adult & pediatric Level 1 trauma hub; disaster burn surge center.'
    },
    {
      id: 'hosp-02',
      name: 'Providence Sacred Heart Medical Center',
      category: 'Hospital',
      traumaLevel: 'Level 1 Adult & Pediatric Trauma',
      location: 'Spokane, WA',
      county: 'Spokane County',
      region: 'Eastern WA',
      edPhone: '(509) 474-3131',
      transferPhone: '(509) 474-3040',
      radioFreq: 'HEAR 155.340 MHz',
      address: '101 W 8th Ave, Spokane, WA 99204',
      status: 'OPERATIONAL',
      notes: 'Primary Level 1 regional trauma center for Inland Northwest & Eastern WA.'
    },
    {
      id: 'hosp-03',
      name: 'Confluence Health Central Washington Hospital',
      category: 'Hospital',
      traumaLevel: 'Level 3 Regional Surge Center',
      location: 'Wenatchee, WA',
      county: 'Chelan County',
      region: 'Central WA',
      edPhone: '(509) 662-1511',
      transferPhone: '(509) 663-3311',
      radioFreq: 'HEAR 155.340 MHz / Chelan EOC Interop',
      address: '1201 S Miller St, Wenatchee, WA 98801',
      status: 'WILDFIRE SURGE',
      notes: 'North Central WA regional hospital hub; wildfire smoke & burn surge protocols.'
    },
    {
      id: 'hosp-04',
      name: 'Kadlec Regional Medical Center',
      category: 'Hospital',
      traumaLevel: 'Level 3 Regional Trauma',
      location: 'Richland, WA',
      county: 'Benton County',
      region: 'Eastern WA',
      edPhone: '(509) 946-4611',
      transferPhone: '(509) 942-2626',
      radioFreq: 'HEAR 155.340 MHz',
      address: '888 Swift Blvd, Richland, WA 99352',
      status: 'OPERATIONAL',
      notes: 'Tri-Cities regional trauma and radiation response coordination center.'
    },
    {
      id: 'hosp-05',
      name: 'MultiCare Tacoma General Hospital',
      category: 'Hospital',
      traumaLevel: 'Level 2 Regional Trauma Center',
      location: 'Tacoma, WA',
      county: 'Pierce County',
      region: 'Puget Sound',
      edPhone: '(253) 403-1000',
      transferPhone: '(253) 403-1050',
      radioFreq: 'HEAR 155.340 MHz / PSERN',
      address: '315 Martin Luther King Jr Way, Tacoma, WA 98405',
      status: 'OPERATIONAL',
      notes: 'South Puget Sound trauma center & Mary Bridge Pediatric Hospital.'
    },
    {
      id: 'hosp-06',
      name: 'PeaceHealth St. Joseph Medical Center',
      category: 'Hospital',
      traumaLevel: 'Level 2 Regional Trauma',
      location: 'Bellingham, WA',
      county: 'Whatcom County',
      region: 'Puget Sound',
      edPhone: '(360) 734-5400',
      transferPhone: '(360) 788-6330',
      radioFreq: 'HEAR 155.340 MHz / Whatcom 800MHz',
      address: '2901 Squalicum Pkwy, Bellingham, WA 98225',
      status: 'OPERATIONAL',
      notes: 'Northwest WA regional trauma center & border emergency support.'
    },
    {
      id: 'air-01',
      name: 'Airlift Northwest (UW Medicine Aviation)',
      category: 'Air Medevac',
      location: 'Seattle / Bellingham / Arlington / Wenatchee',
      county: 'Statewide Dispatch',
      region: 'Statewide',
      edPhone: '(800) 426-2433 (24/7 Dispatch)',
      transferPhone: '(206) 329-2569 (Operations)',
      radioFreq: '123.025 MHz Air / 155.340 MHz HEAR / SatComm',
      address: 'Boeing Field / Regional Hangers',
      status: 'ON-CALL',
      notes: 'Fixed wing and rotary ICU air ambulance fleet for mountain & island evacuations.'
    },
    {
      id: 'air-02',
      name: 'Life Flight Network Air Ambulance',
      category: 'Air Medevac',
      location: 'Spokane / Moses Lake / Tri-Cities',
      county: 'Eastern WA & Regional',
      region: 'Eastern WA',
      edPhone: '(800) 232-0911 (24/7 Dispatch)',
      transferPhone: '(503) 678-4364 (Transfer)',
      radioFreq: '155.340 MHz HEAR / 123.075 MHz Aviation',
      address: 'Spokane Intl / Moses Lake Bases',
      status: 'ON-CALL',
      notes: 'Critical care transport for inter-facility transfer and scene response.'
    },
    {
      id: 'air-03',
      name: 'NAS Whidbey Island Search & Rescue (SAR)',
      category: 'SAR Aviation',
      location: 'NAS Whidbey Island, Oak Harbor',
      county: 'Island County',
      region: 'Puget Sound',
      edPhone: '(360) 257-2681 (Duty Officer)',
      transferPhone: '(360) 257-2211 (NAS Ops)',
      radioFreq: '123.100 MHz SAR / 282.800 MHz UHF Guard',
      address: 'NAS Whidbey Island, WA 98278',
      status: 'READY',
      notes: 'MH-60S Knighthawk high-altitude hoist SAR for Cascades & Olympics.'
    },
    {
      id: 'air-04',
      name: 'Snohomish County SnoHawk 10 Rescue',
      category: 'SAR Aviation',
      location: 'Paine Field, Everett, WA',
      county: 'Snohomish County',
      region: 'Puget Sound',
      edPhone: '(425) 388-3393 (SCSO SAR Desk)',
      transferPhone: '911 / SnoCOM Dispatch',
      radioFreq: '155.160 MHz SAR / SnoHawk Tactical',
      address: 'Paine Field Airport, Everett, WA',
      status: 'READY',
      notes: 'UH-1H wilderness hoist rescue helicopter for North Cascades missions.'
    },
    {
      id: 'air-05',
      name: 'WA DNR Wildfire Fire Boss Scoopers',
      category: 'SAR Aviation',
      location: 'Deer Park / Moses Lake Airport',
      county: 'Statewide Wildfire Staging',
      region: 'Central WA',
      edPhone: '(360) 902-1300 (DNR Dispatch)',
      transferPhone: '(800) 562-6010 (DNR HQ)',
      radioFreq: 'VAG1 122.925 MHz / Air Guard 168.625 MHz',
      address: 'Deer Park Airport / Moses Lake Air Tanker Base',
      status: 'ACTIVE DISPATCH',
      notes: 'AT-802F amphibious water scoopers (800 gal capacity) for initial attack.'
    },
    {
      id: 'util-01',
      name: 'FirstNet AT&T Deployable COWs',
      category: 'Mobile EOC / Utility',
      location: 'Statewide Staging Pools',
      county: 'Statewide',
      region: 'Statewide',
      edPhone: '(800) 574-7000 (FirstNet Response)',
      transferPhone: 'ESF-2 Desk Request',
      radioFreq: 'FirstNet Band 14 LTE / Satellite Backhaul',
      address: 'Deployable Storage Staging Hubs',
      status: 'READY',
      notes: 'Cell-on-Wheels (COWs) & SatCOLTs for disaster area cellular & data coverage.'
    }
  ];

  // Official Cascadia Emergency Management Licensed Frequencies & NIFOG Interop Directory
  const radioChannels: RadioChannel[] = [
    // ---------------------------------------------------------
    // CASCADIA EMERGENCY MANAGEMENT LICENSED CHANNELS (WQZX896)
    // ---------------------------------------------------------
    {
      id: 'cem-ops-1',
      callSignHeader: 'FCC CALL SIGN: WQZX896',
      channelName: 'CEM OPS 1',
      frequency: '451.8000 MHz',
      tone: '136.5 Hz (4Z)',
      bandwidth: '12.5 kHz (11K2F3E)',
      power: '40 Watts (ERP 40W)',
      band: 'UHF',
      serviceCategory: 'CEM Licensed',
      nifogPageRef: 'FCC License WQZX896 / PMRS IG',
      primaryUsers: 'Cascadia EM Command & Incident Response',
      usageNotes: 'Primary conventional simplex UHF ops channel 1. Licensed for Continental US (South of Line A / West of Line C).'
    },
    {
      id: 'cem-ops-2',
      callSignHeader: 'FCC CALL SIGN: WQZX896',
      channelName: 'CEM OPS 2',
      frequency: '451.8125 MHz',
      tone: '136.5 Hz (4Z)',
      bandwidth: '12.5 kHz (11K2F3E)',
      power: '40 Watts (ERP 40W)',
      band: 'UHF',
      serviceCategory: 'CEM Licensed',
      nifogPageRef: 'FCC License WQZX896 / PMRS IG',
      primaryUsers: 'Cascadia EM Operations & Tactical Staging',
      usageNotes: 'Secondary conventional UHF ops channel 2 for tactical team coordination.'
    },
    {
      id: 'cem-ops-3',
      callSignHeader: 'FCC CALL SIGN: WQZX896',
      channelName: 'CEM OPS 3',
      frequency: '456.8000 MHz',
      tone: '136.5 Hz (4Z)',
      bandwidth: '12.5 kHz (11K2F3E)',
      power: '40 Watts (ERP 40W)',
      band: 'UHF',
      serviceCategory: 'CEM Licensed',
      nifogPageRef: 'FCC License WQZX896 / PMRS IG',
      primaryUsers: 'Cascadia EM Logistics & Field Teams',
      usageNotes: 'UHF tactical ops channel 3 / Repeater 1 transmit pair.'
    },
    {
      id: 'cem-ops-4',
      callSignHeader: 'FCC CALL SIGN: WQZX896',
      channelName: 'CEM OPS 4',
      frequency: '456.8125 MHz',
      tone: '136.5 Hz (4Z)',
      bandwidth: '12.5 kHz (11K2F3E)',
      power: '40 Watts (ERP 40W)',
      band: 'UHF',
      serviceCategory: 'CEM Licensed',
      nifogPageRef: 'FCC License WQZX896 / PMRS IG',
      primaryUsers: 'Cascadia EM Safety & Field Logistics',
      usageNotes: 'UHF tactical ops channel 4 / Repeater 2 transmit pair.'
    },
    {
      id: 'cem-ops-5',
      callSignHeader: 'FCC CALL SIGN: WQZX896',
      channelName: 'CEM OPS 5',
      frequency: '464.5000 MHz',
      tone: '136.5 Hz (4Z)',
      bandwidth: '12.5 kHz (11K2F3E)',
      power: '35 Watts (ERP 35W)',
      band: 'UHF',
      serviceCategory: 'CEM Licensed',
      nifogPageRef: 'FCC License WQZX896 / PMRS IG',
      primaryUsers: 'Cascadia EM Event & Medical Support',
      usageNotes: 'UHF conventional business/industrial ops channel 5.'
    },
    {
      id: 'cem-ops-6',
      callSignHeader: 'FCC CALL SIGN: WQZX896',
      channelName: 'CEM OPS 6',
      frequency: '464.5500 MHz',
      tone: '136.5 Hz (4Z)',
      bandwidth: '12.5 kHz (11K2F3E)',
      power: '35 Watts (ERP 35W)',
      band: 'UHF',
      serviceCategory: 'CEM Licensed',
      nifogPageRef: 'FCC License WQZX896 / PMRS IG',
      primaryUsers: 'Cascadia EM Auxiliary & Base Operations',
      usageNotes: 'UHF conventional ops channel 6.'
    },
    {
      id: 'cem-ops-7',
      callSignHeader: 'FCC CALL SIGN: WQZX896',
      channelName: 'CEM OPS 7',
      frequency: '469.5000 MHz',
      tone: '136.5 Hz (4Z)',
      bandwidth: '12.5 kHz (11K2F3E)',
      power: '35 Watts (ERP 35W)',
      band: 'UHF',
      serviceCategory: 'CEM Licensed',
      nifogPageRef: 'FCC License WQZX896 / PMRS IG',
      primaryUsers: 'Cascadia EM Mobile Transport & Supply',
      usageNotes: 'UHF mobile ops channel 7.'
    },
    {
      id: 'cem-ops-8',
      callSignHeader: 'FCC CALL SIGN: WQZX896',
      channelName: 'CEM OPS 8',
      frequency: '469.5500 MHz',
      tone: '136.5 Hz (4Z)',
      bandwidth: '12.5 kHz (11K2F3E)',
      power: '35 Watts (ERP 35W)',
      band: 'UHF',
      serviceCategory: 'CEM Licensed',
      nifogPageRef: 'FCC License WQZX896 / PMRS IG',
      primaryUsers: 'Cascadia EM Mobile Command Net',
      usageNotes: 'UHF mobile ops channel 8.'
    },
    {
      id: 'cem-rep-1',
      callSignHeader: 'FCC CALL SIGN: WQZX896',
      channelName: 'REPEATER 1',
      frequency: '451.8000 MHz (RX)',
      rxTxPair: 'RX: 451.8000 MHz | TX: 456.8000 MHz',
      tone: 'PL 173.8 Hz',
      bandwidth: '12.5 kHz (11K2F3E)',
      power: '40 Watts',
      band: 'UHF',
      serviceCategory: 'CEM Licensed',
      nifogPageRef: 'FCC License WQZX896 / Repeater Pair 1',
      primaryUsers: 'Cascadia EM Regional Repeater Coverage',
      usageNotes: 'Tactical duplex repeater 1 (RX 451.8000 / TX 456.8000 PL 173.8).'
    },
    {
      id: 'cem-rep-2',
      callSignHeader: 'FCC CALL SIGN: WQZX896',
      channelName: 'REPEATER 2',
      frequency: '451.8125 MHz (RX)',
      rxTxPair: 'RX: 451.8125 MHz | TX: 456.8125 MHz',
      tone: 'PL 173.8 Hz',
      bandwidth: '12.5 kHz (11K2F3E)',
      power: '40 Watts',
      band: 'UHF',
      serviceCategory: 'CEM Licensed',
      nifogPageRef: 'FCC License WQZX896 / Repeater Pair 2',
      primaryUsers: 'Cascadia EM Regional Repeater Coverage',
      usageNotes: 'Tactical duplex repeater 2 (RX 451.8125 / TX 456.8125 PL 173.8).'
    },

    // ---------------------------------------------------------
    // VHF PUBLIC SAFETY MUTUAL AID (PRIMARY PNW INTEROP)
    // ---------------------------------------------------------
    {
      id: 'nifog-vcall10',
      callSignHeader: 'NIFOG INTEROP: VCALL10',
      channelName: 'VCALL10 (VHF Mutual Aid Calling)',
      frequency: '155.1600 MHz',
      tone: 'CSQ (Rx) / PL 156.7 Hz (Tx)',
      bandwidth: '12.5 kHz (NFM)',
      band: 'VHF',
      serviceCategory: 'VHF Mutual Aid',
      nifogPageRef: 'NIFOG v2.0 Section 2, Page 12',
      primaryUsers: 'Statewide SAR, Sheriff, EOC Mutual Aid',
      usageNotes: 'Primary Washington State VHF Search & Rescue calling frequency. Inter-agency initial contact.'
    },
    {
      id: 'nifog-vtac11',
      callSignHeader: 'NIFOG INTEROP: VTAC11',
      channelName: 'VTAC11 (VHF Tactical 11)',
      frequency: '156.0000 MHz',
      tone: 'PL 156.7 Hz',
      bandwidth: '12.5 kHz (NFM)',
      band: 'VHF',
      serviceCategory: 'VHF Mutual Aid',
      nifogPageRef: 'NIFOG v2.0 Section 2, Page 13',
      primaryUsers: 'Multi-Agency On-Scene Tactical Units',
      usageNotes: 'VHF tactical scene coordination channel.'
    },
    {
      id: 'nifog-vfire21',
      callSignHeader: 'NIFOG INTEROP: VFIRE21',
      channelName: 'VFIRE21 (Mutual Aid Fire Ground)',
      frequency: '154.2800 MHz',
      tone: 'PL 156.7 Hz',
      bandwidth: '12.5 kHz (NFM)',
      band: 'VHF',
      serviceCategory: 'VHF Mutual Aid',
      nifogPageRef: 'NIFOG v2.0 Section 2, Page 14',
      primaryUsers: 'Fire Strike Teams, DNR, Wildfire Support',
      usageNotes: 'Statewide fire ground mutual aid tactical frequency.'
    },
    {
      id: 'nifog-vag1',
      callSignHeader: 'NIFOG INTEROP: VAG1 AIR-TO-GROUND',
      channelName: 'VAG1 (Air-to-Ground Water Drop)',
      frequency: '122.9250 MHz',
      tone: 'AM Carrier',
      bandwidth: '25.0 kHz (AM)',
      band: 'VHF',
      serviceCategory: 'VHF Mutual Aid',
      nifogPageRef: 'NIFOG v2.0 Section 2, Page 16',
      primaryUsers: 'Ground Spotters, DNR Fire Boss, Guard Chinooks',
      usageNotes: 'Primary air-to-ground tactical frequency for water drops and SAR aerial recon.'
    },
    {
      id: 'nifog-vmed28',
      callSignHeader: 'NIFOG INTEROP: VMED28 (HEAR)',
      channelName: 'VMED28 (HEAR Emergency Hospital)',
      frequency: '155.3400 MHz',
      tone: 'PL 156.7 Hz',
      bandwidth: '12.5 kHz (NFM)',
      band: 'VHF',
      serviceCategory: 'VHF Mutual Aid',
      nifogPageRef: 'NIFOG v2.0 Section 2, Page 17',
      primaryUsers: 'EMS Ambulances, Harborview, Sacred Heart, EDs',
      usageNotes: 'Hospital Emergency Administrative Radio (HEAR) for ambulance-to-ED reports.'
    },

    // ---------------------------------------------------------
    // VOLUNTEER & AUXILIARY (GMRS / MURS / MESH / MARINE)
    // ---------------------------------------------------------
    {
      id: 'vol-gmrs-ch1',
      callSignHeader: 'VOLUNTEER AUXCOMM: GMRS CH 1-7',
      channelName: 'GMRS Channel 1 (Shared CERT & AuxComm)',
      frequency: '462.5625 MHz',
      tone: 'CSQ / User Defined',
      bandwidth: '12.5 kHz / 20 kHz',
      band: 'UHF',
      serviceCategory: 'Volunteer (GMRS/MURS)',
      nifogPageRef: 'FCC Part 95E / Volunteer AuxComm',
      primaryUsers: 'CERT Volunteers, Neighborhood Watch, EOC AuxComm',
      usageNotes: 'Volunteer ground coordination and neighborhood damage assessment.'
    },
    {
      id: 'vol-gmrs-rep15',
      callSignHeader: 'VOLUNTEER AUXCOMM: GMRS REPEATER 15R',
      channelName: 'GMRS Repeater 15R (462.550 / 467.550)',
      frequency: '462.5500 MHz (RX)',
      rxTxPair: 'RX: 462.5500 MHz | TX: 467.5500 MHz',
      tone: 'PL 141.3 Hz (Common Area PL)',
      bandwidth: '20.0 kHz (Wide)',
      band: 'UHF',
      serviceCategory: 'Volunteer (GMRS/MURS)',
      nifogPageRef: 'FCC Part 95E / Regional AuxComm',
      primaryUsers: 'Community Emergency Responders & AuxComm',
      usageNotes: 'Long-range community GMRS repeater for volunteer emergency communications.'
    },
    {
      id: 'vol-gmrs-rep20',
      callSignHeader: 'VOLUNTEER AUXCOMM: GMRS REPEATER 20R',
      channelName: 'GMRS Repeater 20R (Emergency Travel / Evac)',
      frequency: '462.6750 MHz (RX)',
      rxTxPair: 'RX: 462.6750 MHz | TX: 467.6750 MHz',
      tone: 'PL 141.3 Hz (Travel Tone)',
      bandwidth: '20.0 kHz (Wide)',
      band: 'UHF',
      serviceCategory: 'Volunteer (GMRS/MURS)',
      nifogPageRef: 'FCC Part 95E / National Travel Net',
      primaryUsers: 'Evacuees, CERT Patrols, AuxComm Liaison',
      usageNotes: 'Nationwide standard GMRS emergency travel repeater pair.'
    },
    {
      id: 'vol-murs-ch1',
      callSignHeader: 'VOLUNTEER AUXCOMM: MURS CH 1',
      channelName: 'MURS Channel 1 (VHF Off-Grid)',
      frequency: '151.8200 MHz',
      tone: 'CSQ / User Defined',
      bandwidth: '11.25 kHz (NFM)',
      band: 'VHF',
      serviceCategory: 'Volunteer (GMRS/MURS)',
      nifogPageRef: 'FCC Part 95J / MURS Unlicensed',
      primaryUsers: 'Off-Grid Volunteers, Shelter Perimeter Teams',
      usageNotes: 'No license required VHF 2-Watt handheld communications for shelter perimeter.'
    },
    {
      id: 'vol-murs-ch2',
      callSignHeader: 'VOLUNTEER AUXCOMM: MURS CH 2',
      channelName: 'MURS Channel 2 (VHF Off-Grid)',
      frequency: '151.8800 MHz',
      tone: 'CSQ / User Defined',
      bandwidth: '11.25 kHz (NFM)',
      band: 'VHF',
      serviceCategory: 'Volunteer (GMRS/MURS)',
      nifogPageRef: 'FCC Part 95J / MURS Unlicensed',
      primaryUsers: 'Ground Logistics, CERT Staging',
      usageNotes: 'VHF license-free ground logistics channel 2.'
    },
    {
      id: 'vol-murs-ch3',
      callSignHeader: 'VOLUNTEER AUXCOMM: MURS CH 3',
      channelName: 'MURS Channel 3 (VHF Off-Grid)',
      frequency: '151.9400 MHz',
      tone: 'CSQ / User Defined',
      bandwidth: '11.25 kHz (NFM)',
      band: 'VHF',
      serviceCategory: 'Volunteer (GMRS/MURS)',
      nifogPageRef: 'FCC Part 95J / MURS Unlicensed',
      primaryUsers: 'Ground Medical & Supply Point',
      usageNotes: 'VHF license-free ground logistics channel 3.'
    },
    {
      id: 'vol-mesh-915',
      callSignHeader: 'OFF-GRID MESH: 915 MHz LORA',
      channelName: 'Meshtastic LongFast (915 MHz ISM)',
      frequency: '915.0000 MHz',
      tone: 'LoRa Modem Preset: LongFast',
      bandwidth: '125 kHz LoRa',
      band: '915 MHz ISM',
      serviceCategory: 'LoRa Mesh',
      nifogPageRef: 'AuxComm Tactical Off-Grid Data p. 48',
      primaryUsers: 'Volunteer AuxComm, Field Recon, GPS Trackers',
      usageNotes: 'Encrypted or open off-grid text messaging, GPS location beacons, and solar repeaters.'
    },
    {
      id: 'marine-ch16',
      callSignHeader: 'MARITIME INTEROP: VHF CH 16',
      channelName: 'Marine VHF Channel 16 (Distress & Safety Calling)',
      frequency: '156.8000 MHz',
      tone: 'CSQ (Open Carrier)',
      bandwidth: '25.0 kHz (FM)',
      band: 'VHF',
      serviceCategory: 'Marine VHF',
      nifogPageRef: 'NIFOG Section 6 Maritime, Page 38',
      primaryUsers: 'US Coast Guard, Vessel Ops, Marine Patrol',
      usageNotes: 'International distress, emergency calling, and maritime search liaison.'
    },
    {
      id: 'marine-ch13',
      callSignHeader: 'MARITIME INTEROP: VHF CH 13',
      channelName: 'Marine VHF Channel 13 (Bridge-to-Bridge Navigation)',
      frequency: '156.6500 MHz',
      tone: 'CSQ',
      bandwidth: '25.0 kHz (FM)',
      band: 'VHF',
      serviceCategory: 'Marine VHF',
      nifogPageRef: 'NIFOG Section 6 Maritime, Page 39',
      primaryUsers: 'Commercial Ships, Ferries, Tugs, Port Ops',
      usageNotes: 'Bridge-to-bridge navigation safety and commercial vessel maneuvering.'
    },
    {
      id: 'marine-ch22a',
      callSignHeader: 'MARITIME INTEROP: VHF CH 22A',
      channelName: 'Marine VHF Channel 22A (USCG Liaison & Safety)',
      frequency: '157.1000 MHz',
      tone: 'CSQ',
      bandwidth: '25.0 kHz (FM)',
      band: 'VHF',
      serviceCategory: 'Marine VHF',
      nifogPageRef: 'NIFOG Section 6 Maritime, Page 40',
      primaryUsers: 'US Coast Guard Auxiliary, Coastal EOCs',
      usageNotes: 'Coast Guard safety broadcasts, maritime incident coordination, and public liaison.'
    },
    {
      id: 'marine-ch68',
      callSignHeader: 'MARITIME INTEROP: VHF CH 68',
      channelName: 'Marine VHF Channel 68 (Non-Commercial Water Ops)',
      frequency: '156.4250 MHz',
      tone: 'CSQ',
      bandwidth: '25.0 kHz (FM)',
      band: 'VHF',
      serviceCategory: 'Marine VHF',
      nifogPageRef: 'NIFOG Section 6 Maritime, Page 41',
      primaryUsers: 'Volunteer Water Rescue, AuxComm, Marinas',
      usageNotes: 'Primary working channel for non-commercial vessels and volunteer water SAR ops.'
    },
    {
      id: 'marine-ch69',
      callSignHeader: 'MARITIME INTEROP: VHF CH 69',
      channelName: 'Marine VHF Channel 69 (Non-Commercial Water Ops)',
      frequency: '156.4750 MHz',
      tone: 'CSQ',
      bandwidth: '25.0 kHz (FM)',
      band: 'VHF',
      serviceCategory: 'Marine VHF',
      nifogPageRef: 'NIFOG Section 6 Maritime, Page 41',
      primaryUsers: 'Volunteer Water Rescue, Event Control',
      usageNotes: 'Secondary working channel for non-commercial vessels and water evacuation teams.'
    },
    {
      id: 'marine-ch06',
      callSignHeader: 'MARITIME INTEROP: VHF CH 06',
      channelName: 'Marine VHF Channel 06 (Inter-ship Safety Ops)',
      frequency: '156.3000 MHz',
      tone: 'CSQ',
      bandwidth: '25.0 kHz (FM)',
      band: 'VHF',
      serviceCategory: 'Marine VHF',
      nifogPageRef: 'NIFOG Section 6 Maritime, Page 42',
      primaryUsers: 'USCG, SAR Vessels, Search Boats',
      usageNotes: 'Inter-ship SAR search pattern coordination and safety operations.'
    },
    {
      id: 'marine-ch21a',
      callSignHeader: 'MARITIME INTEROP: VHF CH 21A',
      channelName: 'Marine VHF Channel 21A (USCG Tactical Ops)',
      frequency: '157.0500 MHz',
      tone: 'CSQ',
      bandwidth: '25.0 kHz (FM)',
      band: 'VHF',
      serviceCategory: 'Marine VHF',
      nifogPageRef: 'NIFOG Section 6 Maritime, Page 43',
      primaryUsers: 'US Coast Guard Surface & Air Units',
      usageNotes: 'US Coast Guard tactical operations and maritime law enforcement.'
    },
    {
      id: 'marine-ch83a',
      callSignHeader: 'MARITIME INTEROP: VHF CH 83A',
      channelName: 'Marine VHF Channel 83A (USCG Auxiliary Tactical)',
      frequency: '157.1750 MHz',
      tone: 'CSQ',
      bandwidth: '25.0 kHz (FM)',
      band: 'VHF',
      serviceCategory: 'Marine VHF',
      nifogPageRef: 'NIFOG Section 6 Maritime, Page 44',
      primaryUsers: 'USCG Auxiliary, Coastal EOC Patrols',
      usageNotes: 'US Coast Guard Auxiliary tactical patrols, safety watch, and coastal SAR.'
    },
    {
      id: 'marine-ch81a',
      callSignHeader: 'MARITIME INTEROP: VHF CH 81A',
      channelName: 'Marine VHF Channel 81A (Environmental & Pollution Ops)',
      frequency: '157.0750 MHz',
      tone: 'CSQ',
      bandwidth: '25.0 kHz (FM)',
      band: 'VHF',
      serviceCategory: 'Marine VHF',
      nifogPageRef: 'NIFOG Section 6 Maritime, Page 45',
      primaryUsers: 'EPA, Dept of Ecology, Marine Safety Units',
      usageNotes: 'Marine environmental emergency response, oil spill containment, and hazmat ops.'
    },

    // ---------------------------------------------------------
    // HF SHARES & OFF-GRID NETWORKS
    // ---------------------------------------------------------
    {
      id: 'hf-shares-5211',
      callSignHeader: 'HF SHARES NET: 5.211 MHz',
      channelName: 'SHARES HF Channel 5211 (Winlink VARA)',
      frequency: '5.2110 MHz (USB)',
      tone: 'USB Carrier / VARA HF Digital',
      bandwidth: '2.8 kHz (USB)',
      band: 'HF',
      serviceCategory: 'HF SHARES',
      nifogPageRef: 'SHARES HF National Plan Section 4',
      primaryUsers: 'FEMA Region 10, WA SEOC, County EOCs',
      usageNotes: 'Federal SHARES HF nationwide emergency email and ICS-213 message transport when internet/cellular fail.'
    }
  ];

  const liveFeeds = [
    { title: 'WA SEOC Situation Report', url: 'https://experience.arcgis.com/experience/66636c38766c4fb4aca16976d79b0527/page/Home-Page-%2F-Situation-Report', type: 'ArcGIS Dashboard' },
    { title: 'WA DNR Wildfire Incident Map', url: 'https://experience.arcgis.com/experience/6cdda73cf6c4fb4aca16976d79b0527', type: 'DNR Wildfire GIS' },
    { title: 'EPA AirNow Fire & Smoke Map', url: 'https://fire.airnow.gov/#7.6/47.823/-119.727', type: 'PM2.5 AQI Sensors' },
    { title: 'Watch Duty Real-Time Wildfires', url: 'https://app.watchduty.org/', type: 'Perimeter & Radio Recon' },
    { title: 'PulsePoint Web 911 Dispatch', url: 'https://web.pulsepoint.org/', type: 'Live 911 CAD Stream' },
  ];

  const filteredPods = seocPods.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.role.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.phone.includes(searchTerm)
  );

  const filteredAssets = airAndMedicalAssets.filter(asset => {
    const matchesSearch = 
      asset.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.county.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (asset.traumaLevel && asset.traumaLevel.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesCategory = categoryFilter === 'ALL' || asset.category === categoryFilter;
    const matchesRegion = regionFilter === 'ALL' || asset.region === regionFilter;

    return matchesSearch && matchesCategory && matchesRegion;
  });

  const filteredChannels = radioChannels.filter(channel => {
    const matchesSearch = 
      channel.callSignHeader.toLowerCase().includes(searchTerm.toLowerCase()) ||
      channel.channelName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      channel.frequency.toLowerCase().includes(searchTerm.toLowerCase()) ||
      channel.primaryUsers.toLowerCase().includes(searchTerm.toLowerCase()) ||
      channel.nifogPageRef.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesService = commsServiceFilter === 'ALL' || channel.serviceCategory === commsServiceFilter;

    return matchesSearch && matchesService;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 text-[#1a1c1c] dark:text-[#f1f1f1]">
      
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-neutral-300 dark:border-neutral-700 pb-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Building2 className="w-7 h-7 text-amber-500" />
            Emergency Resource Center & Radio Directory
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            NIMS SEOC PODs, Hospital Trauma Depts, Cascadia EM FCC License (WQZX896), NIFOG & Volunteer Radio Frequencies
          </p>
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 absolute left-3 top-3 text-neutral-400" />
          <input
            type="text"
            placeholder="Search frequencies, WQZX896, NIFOG, EDs..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-neutral-300 dark:border-neutral-700 space-x-4">
        <button
          onClick={() => setActiveTab('seoc')}
          className={`pb-3 text-sm font-semibold flex items-center gap-2 border-b-2 transition-colors ${activeTab === 'seoc' ? 'border-amber-500 text-amber-600 dark:text-amber-400' : 'border-transparent text-neutral-500 hover:text-neutral-800'}`}
        >
          <Building2 className="w-4 h-4" /> Official WA SEOC PODs ({seocPods.length})
        </button>
        <button
          onClick={() => setActiveTab('assets')}
          className={`pb-3 text-sm font-semibold flex items-center gap-2 border-b-2 transition-colors ${activeTab === 'assets' ? 'border-amber-500 text-amber-600 dark:text-amber-400' : 'border-transparent text-neutral-500 hover:text-neutral-800'}`}
        >
          <Truck className="w-4 h-4" /> Hospitals & Air Assets ({airAndMedicalAssets.length})
        </button>
        <button
          onClick={() => setActiveTab('comms')}
          className={`pb-3 text-sm font-semibold flex items-center gap-2 border-b-2 transition-colors ${activeTab === 'comms' ? 'border-amber-500 text-amber-600 dark:text-amber-400' : 'border-transparent text-neutral-500 hover:text-neutral-800'}`}
        >
          <Radio className="w-4 h-4" /> Communications ({radioChannels.length})
        </button>
      </div>

      {/* Tab 1: SEOC PODs */}
      {activeTab === 'seoc' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPods.map((pod, idx) => (
            <div key={idx} className="p-4 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-sm space-y-2">
              <div className="flex justify-between items-start">
                <h3 className="font-bold text-base text-neutral-900 dark:text-white flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-red-600" /> {pod.name}
                </h3>
                <span className="text-xs px-2 py-0.5 rounded font-mono bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-300">24/7 ACTIVE</span>
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-400">{pod.role}</p>
              <div className="pt-2 text-xs font-mono space-y-1 text-neutral-700 dark:text-neutral-300 border-t border-neutral-100 dark:border-neutral-800">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-neutral-500" /> {pod.phone}
                  </div>
                  <button 
                    onClick={() => copyToClipboard(pod.phone)}
                    className="p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded text-neutral-500"
                    title="Copy Phone"
                  >
                    {copiedText === pod.phone ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <div className="flex items-center gap-2"><Building2 className="w-3.5 h-3.5 text-neutral-500" /> {pod.email}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 2: Hospital Roster & Air Assets */}
      {activeTab === 'assets' && (
        <div className="space-y-4">
          
          {/* Pull-down Selectors Bar */}
          <div className="p-4 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-neutral-600 dark:text-neutral-400">
              <Filter className="w-4 h-4 text-amber-500" />
              <span>Filter Directory:</span>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              
              <div className="flex items-center gap-2">
                <label className="text-xs text-neutral-500 font-medium">Category:</label>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-neutral-900 dark:text-neutral-100"
                >
                  <option value="ALL">All Categories ({airAndMedicalAssets.length})</option>
                  <option value="Hospital">Hospitals & Trauma Centers</option>
                  <option value="Air Medevac">Air Medevac / ICU Transport</option>
                  <option value="SAR Aviation">Search & Rescue Aviation</option>
                  <option value="Mobile EOC / Utility">Mobile EOC & Infrastructure</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs text-neutral-500 font-medium">Region:</label>
                <select
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-neutral-900 dark:text-neutral-100"
                >
                  <option value="ALL">All WA Regions</option>
                  <option value="Puget Sound">Puget Sound / Western WA</option>
                  <option value="Central WA">Central Washington</option>
                  <option value="Eastern WA">Eastern Washington</option>
                  <option value="Statewide">Statewide Deployable</option>
                </select>
              </div>

            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredAssets.map((asset) => (
              <div key={asset.id} className="p-5 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-sm space-y-3">
                
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <h3 className="font-bold text-base text-neutral-900 dark:text-white flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-amber-500 shrink-0" />
                      {asset.name}
                    </h3>
                    {asset.traumaLevel && (
                      <span className="inline-block text-xs font-semibold text-amber-600 dark:text-amber-400 mt-0.5">
                        {asset.traumaLevel}
                      </span>
                    )}
                  </div>
                  <span className={`text-[10px] px-2.5 py-1 rounded-full font-extrabold font-mono shrink-0 ${
                    asset.status === 'OPERATIONAL' ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' :
                    asset.status === 'WILDFIRE SURGE' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' :
                    'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                  }`}>
                    {asset.status}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-xs text-neutral-500">
                  <span className="flex items-center gap-1"><Navigation className="w-3 h-3" /> {asset.location}</span>
                  <span>•</span>
                  <span>{asset.county}</span>
                  <span>•</span>
                  <span className="font-semibold text-amber-500">{asset.region}</span>
                </div>

                <div className="p-3 bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-lg space-y-1.5 font-mono text-xs text-neutral-800 dark:text-neutral-200">
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-500 font-sans">Emergency Dept / ED:</span>
                    <div className="flex items-center gap-2 font-bold text-amber-600 dark:text-amber-400">
                      <span>{asset.edPhone}</span>
                      <button 
                        onClick={() => copyToClipboard(asset.edPhone)}
                        className="p-1 hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded text-neutral-400 hover:text-neutral-200"
                        title="Copy ED Phone"
                      >
                        {copiedText === asset.edPhone ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-neutral-500 font-sans">Transfer / Ops Desk:</span>
                    <div className="flex items-center gap-2">
                      <span>{asset.transferPhone}</span>
                      <button 
                        onClick={() => copyToClipboard(asset.transferPhone)}
                        className="p-1 hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded text-neutral-400 hover:text-neutral-200"
                        title="Copy Transfer Phone"
                      >
                        {copiedText === asset.transferPhone ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {asset.radioFreq && (
                    <div className="flex items-center justify-between pt-1 border-t border-neutral-200 dark:border-neutral-800/80">
                      <span className="text-neutral-500 font-sans">Radio / Interop Freq:</span>
                      <span className="text-xs text-green-600 dark:text-green-400 font-bold">{asset.radioFreq}</span>
                    </div>
                  )}
                </div>

                <div className="text-xs space-y-1 text-neutral-600 dark:text-neutral-400 pt-1">
                  <p><span className="font-semibold text-neutral-800 dark:text-neutral-200">Address:</span> {asset.address}</p>
                  <p><span className="font-semibold text-neutral-800 dark:text-neutral-200">NIMS Profile:</span> {asset.notes}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: FCC License (WQZX896) & NIFOG Radio Directory */}
      {activeTab === 'comms' && (
        <div className="space-y-6">
          
          {/* Top Filter Bar for Radio Channels */}
          <div className="p-4 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-neutral-600 dark:text-neutral-400">
              <Filter className="w-4 h-4 text-amber-500" />
              <span>Filter Radio Service:</span>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <select
                value={commsServiceFilter}
                onChange={(e) => setCommsServiceFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-neutral-900 dark:text-neutral-100 w-full sm:w-auto"
              >
                <option value="ALL">All Radio Services ({radioChannels.length})</option>
                <option value="CEM Licensed">Cascadia EM FCC License (WQZX896)</option>
                <option value="VHF Mutual Aid">VHF Mutual Aid (VCALL/VTAC/VFIRE)</option>
                <option value="Volunteer (GMRS/MURS)">Volunteer AuxComm (GMRS / MURS)</option>
                <option value="LoRa Mesh">915 MHz Off-Grid LoRa Mesh</option>
                <option value="Marine VHF">Marine VHF (Ch 16 / 22A Coast Guard)</option>
                <option value="HF SHARES">SHARES HF Net (5.211 MHz Winlink)</option>
              </select>
            </div>
          </div>

          {/* Radio Channels Collapsible List View with Group Separators */}
          <div className="space-y-2">
            {filteredChannels.map((channel, index) => {
              const isCemLicensed = channel.serviceCategory === 'CEM Licensed';
              const isExpanded = !!expandedChannels[channel.id];
              const showGroupHeader = index === 0 || filteredChannels[index - 1].serviceCategory !== channel.serviceCategory;
              const nifogPdfUrl = isCemLicensed 
                ? 'https://wireless2.fcc.gov/UlsApp/UlsSearch/license.jsp?licKey=3953453&__newWindow=false'
                : 'https://www.cisa.gov/sites/default/files/2024-12/NIFOG%202.02_508%20FINAL%20VERSION%2012%2003%202024.pdf';

              const getGroupTitle = (cat: string) => {
                switch (cat) {
                  case 'CEM Licensed': return '📡 CASCADIA EMERGENCY MANAGEMENT FCC LICENSE (WQZX896)';
                  case 'VHF Mutual Aid': return '🚨 VHF PUBLIC SAFETY MUTUAL AID CHANNELS (NIFOG SEC. 2)';
                  case 'Volunteer (GMRS/MURS)': return '👥 VOLUNTEER & COMMUNITY AUXCOMM (GMRS / MURS)';
                  case 'LoRa Mesh': return '🌐 OFF-GRID 915 MHz LORA MESH (MESHTASTIC)';
                  case 'Marine VHF': return '🚢 MARITIME INTEROPERABILITY & USCG CHANNELS (NIFOG SEC. 6)';
                  case 'HF SHARES': return '📻 HIGH FREQUENCY (HF) SHARES EMERGENCY NETWORKS';
                  default: return cat.toUpperCase();
                }
              };

              return (
                <React.Fragment key={channel.id}>
                  {/* Group Header Separator */}
                  {showGroupHeader && (
                    <div className="pt-5 pb-2 first:pt-1 flex items-center justify-between border-b-2 border-neutral-300 dark:border-neutral-800 mb-2 select-none">
                      <h3 className="text-xs font-mono font-black tracking-wider text-amber-600 dark:text-amber-400 uppercase flex items-center gap-2">
                        <Radio className="w-4 h-4 text-amber-500" />
                        <span>{getGroupTitle(channel.serviceCategory)}</span>
                      </h3>
                      <span className="text-[10px] font-mono text-neutral-500 font-extrabold uppercase px-2 py-0.5 bg-neutral-200 dark:bg-neutral-800 rounded">
                        {filteredChannels.filter(c => c.serviceCategory === channel.serviceCategory).length} CHANNELS
                      </span>
                    </div>
                  )}

                  <div 
                    className={`rounded-xl border transition-all duration-200 overflow-hidden ${
                      isCemLicensed 
                        ? 'bg-amber-500/5 border-amber-500/30 hover:border-amber-500/60 dark:bg-neutral-900/90' 
                        : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 hover:border-neutral-600'
                    }`}
                  >
                  {/* Collapsed Header Bar (Click to Toggle Expand) */}
                  <div 
                    onClick={() => toggleExpand(channel.id)}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer select-none"
                  >
                    {/* Left: Shield Icon + Call Sign Tag + Channel Name */}
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg shrink-0 ${
                        isCemLicensed ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' :
                        channel.serviceCategory === 'VHF Mutual Aid' ? 'bg-red-500/10 text-red-500 border border-red-500/20' :
                        'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                      }`}>
                        <Shield className="w-4 h-4" />
                      </div>

                      <div>
                        <div className="text-[10px] font-mono font-black text-amber-600 dark:text-amber-400 tracking-wider uppercase flex items-center gap-1.5">
                          {channel.callSignHeader}
                        </div>
                        <h3 className="font-bold text-sm text-neutral-900 dark:text-white mt-0.5">
                          {channel.channelName}
                        </h3>
                      </div>
                    </div>

                    {/* Right: Frequency Box + Copy + Band Badge + Chevron */}
                    <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                      
                      {/* Frequency Badge with Copy */}
                      <div className="flex items-center gap-2 px-3 py-1 bg-neutral-950 text-neutral-100 rounded-lg border border-neutral-800 font-mono text-xs">
                        <span className="font-black text-amber-400 text-sm tracking-wider">{channel.frequency}</span>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            copyToClipboard(channel.frequency);
                          }}
                          className="p-1 hover:bg-neutral-800 rounded text-neutral-400 hover:text-neutral-200"
                          title="Copy Frequency"
                        >
                          {copiedText === channel.frequency ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      {/* Band Badge */}
                      <span className={`text-[10px] px-2.5 py-1 rounded-md font-extrabold font-mono uppercase ${
                        isCemLicensed ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30' :
                        channel.serviceCategory === 'VHF Mutual Aid' ? 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20' :
                        'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                      }`}>
                        {channel.band}
                      </span>

                      {/* Expand / Collapse Indicator */}
                      <div className="text-neutral-500 hover:text-neutral-300">
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-amber-500" /> : <ChevronDown className="w-4 h-4" />}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Detailed Specs (Tight, sleek layout with no wasted empty space) */}
                  {isExpanded && (
                    <div className="px-4 pb-3 pt-2 border-t border-neutral-200 dark:border-neutral-800/80 space-y-2.5 bg-neutral-50 dark:bg-neutral-950/60">
                      
                      {/* Specs Row */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-xs p-2.5 bg-neutral-950 rounded-lg text-neutral-300 border border-neutral-800">
                        <div><span className="text-neutral-500 font-sans">Tone / PL:</span> <span className="text-amber-400 font-bold">{channel.tone}</span></div>
                        <div><span className="text-neutral-500 font-sans">Bandwidth:</span> <span className="text-neutral-200">{channel.bandwidth}</span></div>
                        {channel.power && <div><span className="text-neutral-500 font-sans">Power:</span> <span className="text-neutral-200">{channel.power}</span></div>}
                        {channel.rxTxPair && <div className="sm:col-span-3 text-amber-300 pt-1 border-t border-neutral-800/80"><span className="text-neutral-500 font-sans">Repeater Offset:</span> {channel.rxTxPair}</div>}
                      </div>

                      {/* NIFOG Reference Box + Direct Link Button (User Annotated "PLACE LINK TO NIFOG HERE") */}
                      <div className="p-3 bg-neutral-900 border border-neutral-800 rounded-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                        
                        <div className="space-y-1 text-neutral-300 max-w-xl">
                          <div className="flex items-center gap-1.5 text-neutral-100 font-bold">
                            <BookOpen className="w-4 h-4 text-amber-500 shrink-0" />
                            <span>{channel.nifogPageRef}</span>
                          </div>
                          <p><span className="font-semibold text-neutral-400">Users:</span> {channel.primaryUsers}</p>
                          <p className="text-[11px] text-neutral-400 italic">{channel.usageNotes}</p>
                        </div>

                        {/* Direct NIFOG PDF / License Link Button */}
                        <a
                          href={nifogPdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/40 text-amber-400 hover:text-amber-300 rounded-lg font-mono text-xs font-bold flex items-center gap-1.5 transition-all shrink-0 cursor-pointer shadow-sm"
                          title="Open NIFOG / License Reference Document"
                        >
                          <span>{isCemLicensed ? 'FCC License Doc' : 'NIFOG PDF Ref'}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>

                      </div>

                    </div>
                  )}

                </div>
              </React.Fragment>
            );
          })}
          </div>

          {filteredChannels.length === 0 && (
            <div className="p-12 text-center bg-neutral-900 border border-neutral-800 rounded-xl space-y-2">
              <Radio className="w-8 h-8 text-neutral-600 mx-auto" />
              <p className="text-sm font-bold text-neutral-400">No radio channels match your filter search.</p>
              <p className="text-xs text-neutral-600">Try adjusting your Radio Service selection or search query.</p>
            </div>
          )}

          {/* Live External Dashboards Footer */}
          <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
            <h3 className="text-xs font-bold uppercase text-neutral-500 tracking-wider">Live Incident Feeds & Dashboards</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {liveFeeds.map((feed, idx) => (
                <a key={idx} href={feed.url} target="_blank" rel="noopener noreferrer" className="p-3 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl hover:border-amber-500 transition-colors shadow-sm flex items-center justify-between group text-xs">
                  <div>
                    <h4 className="font-bold text-neutral-900 dark:text-white group-hover:text-amber-500 flex items-center gap-1.5">
                      {feed.title}
                    </h4>
                    <p className="text-[10px] text-neutral-500 mt-0.5">{feed.type}</p>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-neutral-400 group-hover:text-amber-500" />
                </a>
              ))}
            </div>
          </div>

        </div>
      )}

    </div>
  );
};
