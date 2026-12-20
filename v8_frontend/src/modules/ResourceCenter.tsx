import React, { useState } from 'react';
import { 
  Building2, Warehouse, Phone, ShieldAlert, Radio, ExternalLink, 
  Search, Copy, Check, Filter, BookOpen, Shield,
  ChevronDown, ChevronUp, Plane, Flame, Landmark, Globe
} from 'lucide-react';

export interface MedicalAsset {
  id: string;
  name: string;
  category: 'Hospital' | 'Air Medevac' | 'SAR Aviation' | 'Mobile EOC / Utility';
  traumaLevel?: string;
  location: string;
  county: string;
  region: 'Puget Sound' | 'Central WA' | 'Eastern WA' | 'Southwest WA' | 'Olympic Peninsula' | 'Statewide';
  edPhone: string;
  transferPhone: string;
  radioFreq?: string;
  address: string;
  status: 'OPERATIONAL' | 'WILDFIRE SURGE' | 'ON-CALL' | 'READY' | 'ACTIVE DISPATCH';
  notes: string;
}

export interface EmergencyManagementAsset {
  id: string;
  name: string;
  category: 'County EOC' | 'State EOC' | 'Federal / FEMA' | 'Tribal Emergency Management' | 'Municipal EOC';
  jurisdiction: string;
  county: string;
  region: 'Puget Sound' | 'Central WA' | 'Eastern WA' | 'Southwest WA' | 'Olympic Peninsula' | 'Statewide';
  phone24h: string;
  altPhone: string;
  primaryRadio: string;
  address: string;
  notes: string;
}

export interface FireAgencyAsset {
  id: string;
  name: string;
  category: 'Regional Fire Authority (RFA)' | 'Municipal Fire Dept' | 'Fire Protection District' | 'Wildland & DNR Fire';
  city: string;
  stations: string;
  coverageArea: string;
  county: string;
  region: 'Puget Sound' | 'Central WA' | 'Eastern WA' | 'Southwest WA' | 'Olympic Peninsula' | 'Statewide';
  uasiZone: string;
  dispatchPhone: string;
  adminPhone?: string;
  website?: string;
  primaryRadio: string;
  hqAddress: string;
  notes: string;
}

export interface LawEnforcementAsset {
  id: string;
  name: string;
  category: 'State Patrol (WSP)' | 'County Sheriff Office' | 'Municipal Police Dept' | 'Tribal Police Dept' | 'Port / Transit Police' | 'University Police' | 'State / Federal Agency';
  city: string;
  jurisdiction: string;
  county: string;
  region: 'Puget Sound' | 'Central WA' | 'Eastern WA' | 'Southwest WA' | 'Olympic Peninsula' | 'Statewide';
  uasiZone: string;
  dispatchPhone: string;
  adminPhone?: string;
  website?: string;
  primaryRadio: string;
  hqAddress: string;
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
  const [activeTab, setActiveTab] = useState<'seoc' | 'hospitals' | 'aviation' | 'fire' | 'police' | 'eoc' | 'comms' | 'feeds'>('hospitals');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [commsServiceFilter, setCommsServiceFilter] = useState<string>('ALL');
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [expandedChannels, setExpandedChannels] = useState<Record<string, boolean>>({});
  const [expandedPolice, setExpandedPolice] = useState<Record<string, boolean>>({});
  const [expandedFire, setExpandedFire] = useState<Record<string, boolean>>({});
  const [expandedSeoc, setExpandedSeoc] = useState<Record<string, boolean>>({});
  const [expandedHospitals, setExpandedHospitals] = useState<Record<string, boolean>>({});
  const [expandedAviation, setExpandedAviation] = useState<Record<string, boolean>>({});
  const [expandedEoc, setExpandedEoc] = useState<Record<string, boolean>>({});

  const toggleExpandPolice = (id: string) => {
    setExpandedPolice(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleExpandFire = (id: string) => {
    setExpandedFire(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleExpandSeoc = (name: string) => {
    setExpandedSeoc(prev => ({ ...prev, [name]: !prev[name] }));
  };

  const toggleExpandHospitals = (id: string) => {
    setExpandedHospitals(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleExpandAviation = (id: string) => {
    setExpandedAviation(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleExpandEoc = (id: string) => {
    setExpandedEoc(prev => ({ ...prev, [id]: !prev[id] }));
  };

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
    // ---------------------------------------------------------
    // PUGET SOUND & SEATTLE METRO REGION
    // ---------------------------------------------------------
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
      id: 'hosp-07',
      name: 'VMFH St. Anthony Hospital (Gig Harbor)',
      category: 'Hospital',
      traumaLevel: 'Level 4 Trauma Center',
      location: 'Gig Harbor, WA',
      county: 'Pierce County',
      region: 'Puget Sound',
      edPhone: '(253) 530-2000',
      transferPhone: '(253) 530-2050',
      radioFreq: 'HEAR 155.340 MHz / PSERN 700MHz',
      address: '11567 Canterwood Blvd NW, Gig Harbor, WA 98332',
      status: 'OPERATIONAL',
      notes: 'Key Gig Harbor peninsula acute care & emergency center; 24/7 ED & helipad.'
    },
    {
      id: 'hosp-08',
      name: 'VMFH St. Elizabeth Hospital (Enumclaw)',
      category: 'Hospital',
      traumaLevel: 'Level 4 Trauma & Critical Access',
      location: 'Enumclaw, WA',
      county: 'King County',
      region: 'Puget Sound',
      edPhone: '(360) 802-8800',
      transferPhone: '(360) 802-8820',
      radioFreq: 'HEAR 155.340 MHz / ValleyCom 800MHz',
      address: '1450 Mountain View Dr, Enumclaw, WA 98022',
      status: 'OPERATIONAL',
      notes: 'Cascade foothill emergency surge hospital & Plateau disaster receiving site.'
    },
    {
      id: 'hosp-09',
      name: 'VMFH St. Joseph Medical Center',
      category: 'Hospital',
      traumaLevel: 'Level 2 Regional Trauma Center',
      location: 'Tacoma, WA',
      county: 'Pierce County',
      region: 'Puget Sound',
      edPhone: '(253) 426-4101',
      transferPhone: '(253) 426-6680',
      radioFreq: 'HEAR 155.340 MHz / PSERN',
      address: '1717 S J St, Tacoma, WA 98405',
      status: 'OPERATIONAL',
      notes: 'Major South Sound trauma hub, cardiac center & 24/7 emergency services.'
    },
    {
      id: 'hosp-10',
      name: 'VMFH St. Francis Hospital',
      category: 'Hospital',
      traumaLevel: 'Level 4 Trauma Center',
      location: 'Federal Way, WA',
      county: 'King County',
      region: 'Puget Sound',
      edPhone: '(253) 944-4000',
      transferPhone: '(253) 944-4110',
      radioFreq: 'HEAR 155.340 MHz / PSERN',
      address: '34515 9th Ave S, Federal Way, WA 98003',
      status: 'OPERATIONAL',
      notes: 'South King County emergency hospital & surgical facility.'
    },
    {
      id: 'hosp-11',
      name: 'VMFH St. Clare Hospital',
      category: 'Hospital',
      traumaLevel: 'Level 4 Trauma Center',
      location: 'Lakewood, WA',
      county: 'Pierce County',
      region: 'Puget Sound',
      edPhone: '(253) 985-6100',
      transferPhone: '(253) 985-6120',
      radioFreq: 'HEAR 155.340 MHz / PSERN',
      address: '11315 Bridgeport Way SW, Lakewood, WA 98499',
      status: 'OPERATIONAL',
      notes: 'Lakewood community acute care & Joint Base Lewis-McChord emergency liaison.'
    },
    {
      id: 'hosp-12',
      name: "Seattle Children's Hospital",
      category: 'Hospital',
      traumaLevel: 'Level 1 Pediatric Trauma Center',
      location: 'Seattle, WA',
      county: 'King County',
      region: 'Puget Sound',
      edPhone: '(206) 987-2000',
      transferPhone: '(206) 987-8888',
      radioFreq: 'HEAR 155.340 MHz / PSERN',
      address: '4800 Sand Point Way NE, Seattle, WA 98105',
      status: 'OPERATIONAL',
      notes: 'Primary regional pediatric trauma, PICU & disaster receiving facility.'
    },
    {
      id: 'hosp-13',
      name: 'UW Medical Center - Montlake',
      category: 'Hospital',
      traumaLevel: 'Tertiary Academic Medical Center',
      location: 'Seattle, WA',
      county: 'King County',
      region: 'Puget Sound',
      edPhone: '(206) 598-4000',
      transferPhone: '(206) 598-4300',
      radioFreq: 'HEAR 155.340 MHz / PSERN',
      address: '1959 NE Pacific St, Seattle, WA 98195',
      status: 'OPERATIONAL',
      notes: 'Statewide tertiary referral hub, organ transplant & specialized surgical center.'
    },
    {
      id: 'hosp-14',
      name: 'UW Medical Center - Northwest',
      category: 'Hospital',
      traumaLevel: 'Level 4 Trauma Center',
      location: 'Seattle, WA',
      county: 'King County',
      region: 'Puget Sound',
      edPhone: '(206) 668-3300',
      transferPhone: '(206) 668-3000',
      radioFreq: 'HEAR 155.340 MHz / PSERN',
      address: '1550 N 115th St, Seattle, WA 98133',
      status: 'OPERATIONAL',
      notes: 'North Seattle community acute care & disaster overflow facility.'
    },
    {
      id: 'hosp-15',
      name: 'Swedish Medical Center - First Hill',
      category: 'Hospital',
      traumaLevel: 'Level 2 Regional Trauma Center',
      location: 'Seattle, WA',
      county: 'King County',
      region: 'Puget Sound',
      edPhone: '(206) 386-6000',
      transferPhone: '(206) 386-2500',
      radioFreq: 'HEAR 155.340 MHz / PSERN',
      address: '747 Broadway, Seattle, WA 98122',
      status: 'OPERATIONAL',
      notes: 'Major urban medical center, high-risk obstetrics & oncology hub.'
    },
    {
      id: 'hosp-16',
      name: 'Swedish Medical Center - Cherry Hill',
      category: 'Hospital',
      traumaLevel: 'Specialized Neuro & Cardiac Center',
      location: 'Seattle, WA',
      county: 'King County',
      region: 'Puget Sound',
      edPhone: '(206) 320-2000',
      transferPhone: '(206) 320-2100',
      radioFreq: 'HEAR 155.340 MHz / PSERN',
      address: '500 17th Ave, Seattle, WA 98122',
      status: 'OPERATIONAL',
      notes: 'Regional Neuroscience Institute, stroke hub & cardiovascular emergency care.'
    },
    {
      id: 'hosp-17',
      name: 'Swedish Medical Center - Edmonds',
      category: 'Hospital',
      traumaLevel: 'Level 4 Trauma Center',
      location: 'Edmonds, WA',
      county: 'Snohomish County',
      region: 'Puget Sound',
      edPhone: '(425) 640-4000',
      transferPhone: '(425) 640-4350',
      radioFreq: 'HEAR 155.340 MHz / Sno911 800MHz',
      address: '21601 76th Ave W, Edmonds, WA 98026',
      status: 'OPERATIONAL',
      notes: 'South Snohomish acute care hospital & 24/7 emergency department.'
    },
    {
      id: 'hosp-18',
      name: 'Providence Regional Medical Center Everett',
      category: 'Hospital',
      traumaLevel: 'Level 2 Regional Trauma Center',
      location: 'Everett, WA',
      county: 'Snohomish County',
      region: 'Puget Sound',
      edPhone: '(425) 261-2000',
      transferPhone: '(425) 261-3000',
      radioFreq: 'HEAR 155.340 MHz / Sno911 800MHz',
      address: '1700 13th St, Everett, WA 98201',
      status: 'OPERATIONAL',
      notes: 'North Puget Sound primary trauma center & disaster surge facility.'
    },
    {
      id: 'hosp-19',
      name: 'Overlake Medical Center & Clinics',
      category: 'Hospital',
      traumaLevel: 'Level 3 Trauma Center',
      location: 'Bellevue, WA',
      county: 'King County',
      region: 'Puget Sound',
      edPhone: '(425) 688-7000',
      transferPhone: '(425) 688-7111',
      radioFreq: 'HEAR 155.340 MHz / PSERN',
      address: '1035 116th Ave NE, Bellevue, WA 98004',
      status: 'OPERATIONAL',
      notes: 'Eastside Bellevue regional trauma center & cardiac emergency hub.'
    },
    {
      id: 'hosp-20',
      name: 'EvergreenHealth Medical Center',
      category: 'Hospital',
      traumaLevel: 'Level 3 Trauma Center',
      location: 'Kirkland, WA',
      county: 'King County',
      region: 'Puget Sound',
      edPhone: '(425) 899-1000',
      transferPhone: '(425) 899-3000',
      radioFreq: 'HEAR 155.340 MHz / PSERN',
      address: '12040 NE 128th St, Kirkland, WA 98034',
      status: 'OPERATIONAL',
      notes: 'North Eastside regional hospital, critical care & epidemic surge center.'
    },
    {
      id: 'hosp-21',
      name: 'Valley Medical Center (UW Medicine)',
      category: 'Hospital',
      traumaLevel: 'Level 3 Regional Trauma Center',
      location: 'Renton, WA',
      county: 'King County',
      region: 'Puget Sound',
      edPhone: '(425) 228-3450',
      transferPhone: '(425) 656-4000',
      radioFreq: 'HEAR 155.340 MHz / ValleyCom',
      address: '400 S 43rd St, Renton, WA 98055',
      status: 'OPERATIONAL',
      notes: 'South King County largest public hospital district & trauma center.'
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
      id: 'hosp-22',
      name: 'MultiCare Good Samaritan Hospital',
      category: 'Hospital',
      traumaLevel: 'Level 3 Trauma Center',
      location: 'Puyallup, WA',
      county: 'Pierce County',
      region: 'Puget Sound',
      edPhone: '(253) 697-4000',
      transferPhone: '(253) 697-4100',
      radioFreq: 'HEAR 155.340 MHz / PSERN',
      address: '401 15th Ave SE, Puyallup, WA 98372',
      status: 'OPERATIONAL',
      notes: 'East Pierce County primary hospital & emergency disaster receiving hub.'
    },
    {
      id: 'hosp-23',
      name: 'MultiCare Auburn Medical Center',
      category: 'Hospital',
      traumaLevel: 'Level 4 Trauma Center',
      location: 'Auburn, WA',
      county: 'King County',
      region: 'Puget Sound',
      edPhone: '(253) 833-7711',
      transferPhone: '(253) 545-2000',
      radioFreq: 'HEAR 155.340 MHz / ValleyCom',
      address: '202 N Division St, Auburn, WA 98001',
      status: 'OPERATIONAL',
      notes: 'Auburn community emergency hospital & vascular surgery center.'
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

    // ---------------------------------------------------------
    // OLYMPIC PENINSULA & KITSAP REGION
    // ---------------------------------------------------------
    {
      id: 'hosp-24',
      name: 'St. Michael Medical Center (VMFH)',
      category: 'Hospital',
      traumaLevel: 'Level 3 Regional Trauma Center',
      location: 'Silverdale, WA',
      county: 'Kitsap County',
      region: 'Olympic Peninsula',
      edPhone: '(360) 744-1000',
      transferPhone: '(360) 744-1150',
      radioFreq: 'HEAR 155.340 MHz / Kitsap 800MHz',
      address: '1800 NW Myhre Rd, Silverdale, WA 98383',
      status: 'OPERATIONAL',
      notes: 'Primary regional acute care hub for Kitsap Peninsula & Naval Base Kitsap.'
    },
    {
      id: 'hosp-25',
      name: 'Olympic Medical Center',
      category: 'Hospital',
      traumaLevel: 'Level 3 Regional Trauma Center',
      location: 'Port Angeles, WA',
      county: 'Clallam County',
      region: 'Olympic Peninsula',
      edPhone: '(360) 417-7000',
      transferPhone: '(360) 417-7300',
      radioFreq: 'HEAR 155.340 MHz / PenCom VHF',
      address: '939 Caroline St, Port Angeles, WA 98362',
      status: 'OPERATIONAL',
      notes: 'North Olympic Peninsula sole acute hospital & emergency trauma hub.'
    },
    {
      id: 'hosp-26',
      name: 'Jefferson Healthcare Hospital',
      category: 'Hospital',
      traumaLevel: 'Level 4 Critical Access Hospital',
      location: 'Port Townsend, WA',
      county: 'Jefferson County',
      region: 'Olympic Peninsula',
      edPhone: '(360) 385-2200',
      transferPhone: '(360) 385-2200 ext 2100',
      radioFreq: 'HEAR 155.340 MHz / JeffCom',
      address: '834 Sheridan St, Port Townsend, WA 98368',
      status: 'OPERATIONAL',
      notes: 'East Jefferson County emergency care & coastal disaster response facility.'
    },
    {
      id: 'hosp-27',
      name: 'Forks Community Hospital',
      category: 'Hospital',
      traumaLevel: 'Level 4 Critical Access Hospital',
      location: 'Forks, WA',
      county: 'Clallam County',
      region: 'Olympic Peninsula',
      edPhone: '(360) 374-6271',
      transferPhone: '(360) 374-6271 ext 120',
      radioFreq: 'HEAR 155.340 MHz / PenCom VHF',
      address: '530 Bogachiel Way, Forks, WA 98331',
      status: 'OPERATIONAL',
      notes: 'West End Olympic Coast remote critical access hospital & helipad.'
    },
    {
      id: 'hosp-28',
      name: 'WhidbeyHealth Medical Center',
      category: 'Hospital',
      traumaLevel: 'Level 4 Trauma Center',
      location: 'Coupeville, WA',
      county: 'Island County',
      region: 'Puget Sound',
      edPhone: '(360) 678-5111',
      transferPhone: '(360) 678-7656',
      radioFreq: 'HEAR 155.340 MHz / ICOM 800MHz',
      address: '101 N Main St, Coupeville, WA 98239',
      status: 'OPERATIONAL',
      notes: 'Whidbey Island primary public hospital & NAS Whidbey Island emergency support.'
    },

    // ---------------------------------------------------------
    // SOUTHWEST WASHINGTON REGION
    // ---------------------------------------------------------
    {
      id: 'hosp-29',
      name: 'Providence St. Peter Hospital',
      category: 'Hospital',
      traumaLevel: 'Level 2 Regional Trauma Center',
      location: 'Olympia, WA',
      county: 'Thurston County',
      region: 'Southwest WA',
      edPhone: '(360) 491-9480',
      transferPhone: '(360) 493-7289',
      radioFreq: 'HEAR 155.340 MHz / TCOMM 800MHz',
      address: '413 Lilly Rd NE, Olympia, WA 98506',
      status: 'OPERATIONAL',
      notes: 'Capital region primary Level 2 trauma center & cardiac/stroke hub.'
    },
    {
      id: 'hosp-30',
      name: 'MultiCare Capital Medical Center',
      category: 'Hospital',
      traumaLevel: 'Level 4 Trauma Center',
      location: 'Olympia, WA',
      county: 'Thurston County',
      region: 'Southwest WA',
      edPhone: '(360) 754-3584',
      transferPhone: '(360) 956-2500',
      radioFreq: 'HEAR 155.340 MHz / TCOMM',
      address: '3900 Capital Mall Dr SW, Olympia, WA 98502',
      status: 'OPERATIONAL',
      notes: 'West Olympia acute community hospital & surgical facility.'
    },
    {
      id: 'hosp-31',
      name: 'PeaceHealth Southwest Medical Center',
      category: 'Hospital',
      traumaLevel: 'Level 2 Regional Trauma Center',
      location: 'Vancouver, WA',
      county: 'Clark County',
      region: 'Southwest WA',
      edPhone: '(360) 514-2000',
      transferPhone: '(360) 514-2222',
      radioFreq: 'HEAR 155.340 MHz / CRESA 800MHz',
      address: '400 NE Mother Joseph Way, Vancouver, WA 98664',
      status: 'OPERATIONAL',
      notes: 'Southwest Washington primary regional trauma center & emergency hub.'
    },
    {
      id: 'hosp-32',
      name: 'Legacy Salmon Creek Medical Center',
      category: 'Hospital',
      traumaLevel: 'Level 3 Trauma Center',
      location: 'Vancouver, WA',
      county: 'Clark County',
      region: 'Southwest WA',
      edPhone: '(360) 487-1000',
      transferPhone: '(360) 487-1800',
      radioFreq: 'HEAR 155.340 MHz / CRESA',
      address: '2211 NE 139th St, Vancouver, WA 98686',
      status: 'OPERATIONAL',
      notes: 'North Clark County acute emergency care & pediatric facility.'
    },
    {
      id: 'hosp-33',
      name: 'Providence Centralia Hospital',
      category: 'Hospital',
      traumaLevel: 'Level 4 Trauma Center',
      location: 'Centralia, WA',
      county: 'Lewis County',
      region: 'Southwest WA',
      edPhone: '(360) 736-2803',
      transferPhone: '(360) 330-8500',
      radioFreq: 'HEAR 155.340 MHz / Lewis E911',
      address: '914 S Scheuber Rd, Centralia, WA 98531',
      status: 'OPERATIONAL',
      notes: 'I-5 corridor Lewis County emergency receiving hospital & flood surge center.'
    },
    {
      id: 'hosp-34',
      name: 'PeaceHealth St. John Medical Center',
      category: 'Hospital',
      traumaLevel: 'Level 3 Trauma Center',
      location: 'Longview, WA',
      county: 'Cowlitz County',
      region: 'Southwest WA',
      edPhone: '(360) 414-2000',
      transferPhone: '(360) 414-7400',
      radioFreq: 'HEAR 155.340 MHz / Cowlitz 911',
      address: '1615 Delaware St, Longview, WA 98632',
      status: 'OPERATIONAL',
      notes: 'Cowlitz County primary acute hospital & Columbia River emergency response.'
    },

    // ---------------------------------------------------------
    // CENTRAL WASHINGTON REGION
    // ---------------------------------------------------------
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
      id: 'hosp-35',
      name: 'MultiCare Yakima Memorial Hospital',
      category: 'Hospital',
      traumaLevel: 'Level 3 Regional Trauma Center',
      location: 'Yakima, WA',
      county: 'Yakima County',
      region: 'Central WA',
      edPhone: '(509) 575-8000',
      transferPhone: '(509) 575-8100',
      radioFreq: 'HEAR 155.340 MHz / SunComm',
      address: '2811 Tieton Dr, Yakima, WA 98902',
      status: 'OPERATIONAL',
      notes: 'Yakima Valley regional trauma center & agricultural emergency response.'
    },
    {
      id: 'hosp-36',
      name: 'Kittitas Valley Healthcare Hospital',
      category: 'Hospital',
      traumaLevel: 'Level 4 Critical Access Hospital',
      location: 'Ellensburg, WA',
      county: 'Kittitas County',
      region: 'Central WA',
      edPhone: '(509) 962-9841',
      transferPhone: '(509) 962-7360',
      radioFreq: 'HEAR 155.340 MHz / KITTCOM',
      address: '603 S Chestnut St, Ellensburg, WA 98926',
      status: 'OPERATIONAL',
      notes: 'I-90 Snoqualmie Pass corridor emergency receiving & CWU campus support.'
    },
    {
      id: 'hosp-37',
      name: 'Samaritan Healthcare',
      category: 'Hospital',
      traumaLevel: 'Level 3 Regional Trauma Center',
      location: 'Moses Lake, WA',
      county: 'Grant County',
      region: 'Central WA',
      edPhone: '(509) 765-5606',
      transferPhone: '(509) 793-1000',
      radioFreq: 'HEAR 155.340 MHz / MACC 911',
      address: '801 E Wheeler Rd, Moses Lake, WA 98837',
      status: 'OPERATIONAL',
      notes: 'Columbia Basin primary trauma center & Grant County emergency hub.'
    },
    {
      id: 'hosp-38',
      name: 'Lake Chelan Health',
      category: 'Hospital',
      traumaLevel: 'Level 4 Critical Access Hospital',
      location: 'Chelan, WA',
      county: 'Chelan County',
      region: 'Central WA',
      edPhone: '(509) 682-3300',
      transferPhone: '(509) 682-3300 ext 220',
      radioFreq: 'HEAR 155.340 MHz / RiverCom',
      address: '110 S Apple Blossom Dr, Chelan, WA 98816',
      status: 'OPERATIONAL',
      notes: 'Lake Chelan valley tourism & wildfire evacuation emergency hospital.'
    },

    // ---------------------------------------------------------
    // EASTERN WASHINGTON REGION
    // ---------------------------------------------------------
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
      id: 'hosp-39',
      name: 'MultiCare Deaconess Hospital',
      category: 'Hospital',
      traumaLevel: 'Level 2 Regional Trauma Center',
      location: 'Spokane, WA',
      county: 'Spokane County',
      region: 'Eastern WA',
      edPhone: '(509) 473-7000',
      transferPhone: '(509) 473-7100',
      radioFreq: 'HEAR 155.340 MHz / SREC',
      address: '800 W 5th Ave, Spokane, WA 99204',
      status: 'OPERATIONAL',
      notes: 'Spokane downtown Level 2 trauma center & maternal-fetal care hub.'
    },
    {
      id: 'hosp-40',
      name: 'MultiCare Valley Hospital',
      category: 'Hospital',
      traumaLevel: 'Level 3 Trauma Center',
      location: 'Spokane Valley, WA',
      county: 'Spokane County',
      region: 'Eastern WA',
      edPhone: '(509) 924-6650',
      transferPhone: '(509) 473-5000',
      radioFreq: 'HEAR 155.340 MHz / SREC',
      address: '12606 E Mission Ave, Spokane Valley, WA 99216',
      status: 'OPERATIONAL',
      notes: 'Spokane Valley emergency hospital & I-90 corridor surge facility.'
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
      id: 'hosp-41',
      name: 'Trios Southridge Hospital',
      category: 'Hospital',
      traumaLevel: 'Level 3 Trauma Center',
      location: 'Kennewick, WA',
      county: 'Benton County',
      region: 'Eastern WA',
      edPhone: '(509) 221-7000',
      transferPhone: '(509) 221-7700',
      radioFreq: 'HEAR 155.340 MHz / BCES',
      address: '3700 Plaza Way, Kennewick, WA 99338',
      status: 'OPERATIONAL',
      notes: 'Kennewick primary emergency hospital & Hanford site interop liaison.'
    },
    {
      id: 'hosp-42',
      name: 'Providence St. Mary Medical Center',
      category: 'Hospital',
      traumaLevel: 'Level 3 Trauma Center',
      location: 'Walla Walla, WA',
      county: 'Walla Walla County',
      region: 'Eastern WA',
      edPhone: '(509) 897-2500',
      transferPhone: '(509) 897-3000',
      radioFreq: 'HEAR 155.340 MHz / WAPSO',
      address: '401 W Poplar St, Walla Walla, WA 99362',
      status: 'OPERATIONAL',
      notes: 'Southeast Washington primary acute hospital & regional trauma hub.'
    },
    {
      id: 'hosp-43',
      name: 'Pullman Regional Hospital',
      category: 'Hospital',
      traumaLevel: 'Level 4 Critical Access Hospital',
      location: 'Pullman, WA',
      county: 'Whitman County',
      region: 'Eastern WA',
      edPhone: '(509) 332-2541',
      transferPhone: '(509) 336-7519',
      radioFreq: 'HEAR 155.340 MHz / WhitCom',
      address: '835 SE Bishop Blvd, Pullman, WA 99163',
      status: 'OPERATIONAL',
      notes: 'Palouse region hospital & Washington State University emergency support.'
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

  // ---------------------------------------------------------
  // EMERGENCY OPERATIONS CENTERS & EMERGENCY MANAGEMENT AGENCIES
  // ---------------------------------------------------------
  const eocAssets: EmergencyManagementAsset[] = [
    {
      id: 'eoc-state',
      name: 'WA Emergency Management Division (SEOC)',
      category: 'State EOC',
      jurisdiction: 'Statewide Washington',
      county: 'Pierce County',
      region: 'Statewide',
      phone24h: '(253) 912-4901',
      altPhone: '(800) 258-5990',
      primaryRadio: 'WA State EMD Net / HF SHARES 5.211 MHz',
      address: 'Building 20, Camp Murray, WA 98430',
      notes: 'State Emergency Operations Center (SEOC) & 24/7 Alert & Warning Center.'
    },
    {
      id: 'eoc-fema',
      name: 'FEMA Region 10 Response Center (RRCC)',
      category: 'Federal / FEMA',
      jurisdiction: 'WA, OR, ID, AK (Region 10)',
      county: 'King County',
      region: 'Puget Sound',
      phone24h: '(425) 487-4600',
      altPhone: '(425) 487-4660',
      primaryRadio: 'FEMA National Radio Net / FNARS',
      address: '130 228th St SW, Bothell, WA 98021',
      notes: 'Federal Regional Response Coordination Center for Pacific Northwest disaster declarations.'
    },
    {
      id: 'eoc-joc',
      name: 'WA Guard Joint Operations Center (JOC)',
      category: 'State EOC',
      jurisdiction: 'Statewide Military Support (ESF-13)',
      county: 'Pierce County',
      region: 'Statewide',
      phone24h: '(253) 512-8773',
      altPhone: '(253) 512-8201',
      primaryRadio: 'JTF Steelhead Tactical Net / 800MHz',
      address: 'Building 33, Camp Murray, WA 98430',
      notes: 'Joint Task Force Steelhead command hub for National Guard defense support to civil authorities (DSCA).'
    },
    {
      id: 'eoc-king',
      name: 'King County Emergency Management (Renton EOC)',
      category: 'County EOC',
      jurisdiction: 'King County (39 Cities)',
      county: 'King County',
      region: 'Puget Sound',
      phone24h: '(206) 296-3830',
      altPhone: '(206) 296-3830',
      primaryRadio: 'PSERN 700MHz / HEAR 155.340 MHz',
      address: '3505 SE 12th St, Renton, WA 98055',
      notes: 'King County regional Emergency Operations Center & regional Coordination Center.'
    },
    {
      id: 'eoc-seattle',
      name: 'Seattle Office of Emergency Management (OEM EOC)',
      category: 'Municipal EOC',
      jurisdiction: 'City of Seattle',
      county: 'King County',
      region: 'Puget Sound',
      phone24h: '(206) 233-5000',
      altPhone: '(206) 684-5000',
      primaryRadio: 'PSERN 700MHz / Seattle OEM Net',
      address: '105 5th Ave S, Suite 300, Seattle, WA 98104',
      notes: 'Seattle municipal Emergency Operations Center & citywide disaster coordination.'
    },
    {
      id: 'eoc-pierce',
      name: 'Pierce County Department of Emergency Management',
      category: 'County EOC',
      jurisdiction: 'Pierce County',
      county: 'Pierce County',
      region: 'Puget Sound',
      phone24h: '(253) 798-7470',
      altPhone: '(253) 798-7470',
      primaryRadio: 'PSERN 700MHz / Pierce EOC Net',
      address: '2501 S 35th St, Suite D, Tacoma, WA 98409',
      notes: 'Pierce County EOC, Mount Rainier volcanic hazard coordination & West Sound interop.'
    },
    {
      id: 'eoc-snohomish',
      name: 'Snohomish County Dept of Emergency Management',
      category: 'County EOC',
      jurisdiction: 'Snohomish County',
      county: 'Snohomish County',
      region: 'Puget Sound',
      phone24h: '(425) 388-5060',
      altPhone: '(425) 388-5060',
      primaryRadio: 'Sno911 800MHz / Sno-EOC VHF',
      address: '720 80th St SW, Everett, WA 98203',
      notes: 'Snohomish County EOC, flood warning operations & Glacier Peak hazard management.'
    },
    {
      id: 'eoc-whatcom',
      name: 'Whatcom County Division of Emergency Management',
      category: 'County EOC',
      jurisdiction: 'Whatcom County',
      county: 'Whatcom County',
      region: 'Puget Sound',
      phone24h: '(360) 778-7160',
      altPhone: '(360) 676-6681',
      primaryRadio: 'Whatcom 800MHz / Border Interop',
      address: '311 Grand Ave, Suite 108, Bellingham, WA 98225',
      notes: 'Whatcom County EOC, Mount Baker volcanic response & US-Canada border emergency coordination.'
    },
    {
      id: 'eoc-kitsap',
      name: 'Kitsap County Department of Emergency Management',
      category: 'County EOC',
      jurisdiction: 'Kitsap County & Naval Base Kitsap',
      county: 'Kitsap County',
      region: 'Olympic Peninsula',
      phone24h: '(360) 307-5871',
      altPhone: '(360) 307-5871',
      primaryRadio: 'Kitsap 800MHz / Naval Base Interop',
      address: '911 Carver St, Bremerton, WA 98312',
      notes: 'Kitsap Peninsula EOC & Naval Base Kitsap civil-military emergency coordination.'
    },
    {
      id: 'eoc-clallam',
      name: 'Clallam County Emergency Management',
      category: 'County EOC',
      jurisdiction: 'Clallam County',
      county: 'Clallam County',
      region: 'Olympic Peninsula',
      phone24h: '(360) 417-2484',
      altPhone: '(360) 417-2000',
      primaryRadio: 'PenCom VHF Interop / 155.340 MHz',
      address: '223 E 4th St, Port Angeles, WA 98362',
      notes: 'North Olympic Coast EOC, Cascadia subduction tsunami warning & Straits maritime response.'
    },
    {
      id: 'eoc-clark',
      name: 'Clark County Emergency Services Agency (CRESA EOC)',
      category: 'County EOC',
      jurisdiction: 'Clark County',
      county: 'Clark County',
      region: 'Southwest WA',
      phone24h: '(360) 737-1911',
      altPhone: '(360) 992-6270',
      primaryRadio: 'CRESA 800MHz / Regional Interop',
      address: '710 W 13th St, Vancouver, WA 98660',
      notes: 'Clark County combined 911 dispatch center & regional Emergency Operations Center.'
    },
    {
      id: 'eoc-thurston',
      name: 'Thurston County Emergency Management',
      category: 'County EOC',
      jurisdiction: 'Thurston County',
      county: 'Thurston County',
      region: 'Southwest WA',
      phone24h: '(360) 867-2800',
      altPhone: '(360) 867-2800',
      primaryRadio: 'TCOMM 800MHz / State Interop',
      address: '950 Lakeridge Dr SW, Olympia, WA 98502',
      notes: 'Thurston County EOC & State Capitol complex emergency response liaison.'
    },
    {
      id: 'eoc-chelan',
      name: 'Chelan County Emergency Management',
      category: 'County EOC',
      jurisdiction: 'Chelan & Douglas Counties',
      county: 'Chelan County',
      region: 'Central WA',
      phone24h: '(509) 667-6863',
      altPhone: '(509) 667-6864',
      primaryRadio: 'RiverCom 800MHz / DNR Wildfire Net',
      address: '400 Douglas St, Wenatchee, WA 98801',
      notes: 'North Central WA regional EOC & wildfire evacuation command.'
    },
    {
      id: 'eoc-yakima',
      name: 'Yakima County Office of Emergency Management',
      category: 'County EOC',
      jurisdiction: 'Yakima County',
      county: 'Yakima County',
      region: 'Central WA',
      phone24h: '(509) 574-1900',
      altPhone: '(509) 574-1900',
      primaryRadio: 'SunComm 800MHz / WA-YAK Net',
      address: '2408 S 1st St, Yakima, WA 98903',
      notes: 'Yakima Valley EOC, agricultural hazardous material & flood emergency ops.'
    },
    {
      id: 'eoc-spokane',
      name: 'Spokane County Emergency Management',
      category: 'County EOC',
      jurisdiction: 'Spokane County & Inland Northwest',
      county: 'Spokane County',
      region: 'Eastern WA',
      phone24h: '(509) 477-2204',
      altPhone: '(509) 477-2204',
      primaryRadio: 'SREC 800MHz / Eastern WA Interop',
      address: '1121 W Gardner Ave, Spokane, WA 99201',
      notes: 'Spokane regional EOC & Inland Northwest inter-state disaster coordination.'
    },
    {
      id: 'eoc-benton',
      name: 'Benton County Emergency Management',
      category: 'County EOC',
      jurisdiction: 'Benton & Franklin Counties',
      county: 'Benton County',
      region: 'Eastern WA',
      phone24h: '(509) 628-2600',
      altPhone: '(509) 628-2600',
      primaryRadio: 'BCES 800MHz / Hanford Site Interop',
      address: '7122 W Okanogan Pl, Kennewick, WA 99336',
      notes: 'Tri-Cities EOC & US Department of Energy Hanford Site nuclear emergency response.'
    },
    {
      id: 'eoc-puyallup',
      name: 'Puyallup Tribe Emergency Management',
      category: 'Tribal Emergency Management',
      jurisdiction: 'Puyallup Tribal Reservation',
      county: 'Pierce County',
      region: 'Puget Sound',
      phone24h: '(253) 573-7901',
      altPhone: '(253) 573-7800',
      primaryRadio: 'Tribal EOC Net / PSERN Interop',
      address: '3004 E 31st St, Tacoma, WA 98404',
      notes: 'Puyallup Tribe EOC & Commencement Bay maritime disaster coordination.'
    },
    {
      id: 'eoc-yakama',
      name: 'Yakama Nation Emergency Management',
      category: 'Tribal Emergency Management',
      jurisdiction: 'Yakama Nation Reservation',
      county: 'Yakima County',
      region: 'Central WA',
      phone24h: '(509) 865-5121',
      altPhone: '(509) 865-5121 ext 4600',
      primaryRadio: 'Yakama Tribal Net / BIA Fire Net',
      address: '401 Fort Rd, Toppenish, WA 98948',
      notes: 'Yakama Nation EOC, timber resource wildfire & Columbia River emergency response.'
    }
  ];

  // ---------------------------------------------------------
  // FIRE DEPARTMENTS & REGIONAL FIRE AUTHORITIES (RFAs)
  // ---------------------------------------------------------
  const fireAssets: FireAgencyAsset[] = [
    {
      id: 'fire-sfd',
      name: 'Seattle Fire Department (SFD HQ)',
      category: 'Municipal Fire Dept',
      city: 'Seattle',
      stations: '34 Fire Stations & Medic 1',
      coverageArea: 'City of Seattle (84 sq mi)',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(206) 386-1400',
      adminPhone: '(206) 386-1495',
      website: 'https://seattle.gov/fire',
      primaryRadio: 'PSERN 700MHz / SFD Dispatch Channel 1',
      hqAddress: '301 2nd Ave S, Seattle, WA 98104',
      notes: 'Primary metropolitan fire & rescue department, Medic 1 paramedic program & Hazmat 1.'
    },
    {
      id: 'fire-tfd',
      name: 'Tacoma Fire Department (TFD)',
      category: 'Municipal Fire Dept',
      city: 'Tacoma',
      stations: '16 Fire Stations',
      coverageArea: 'Tacoma, Fife, Fircrest (63 sq mi)',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 591-5737',
      adminPhone: '(253) 591-5700',
      website: 'https://cityoftacoma.org/fire',
      primaryRadio: 'PSERN 700MHz / TFD Dispatch',
      hqAddress: '901 Fawcett Ave, Tacoma, WA 98402',
      notes: 'South Sound urban fire, Port of Tacoma marine fireboats & Technical Rescue Team.'
    },
    {
      id: 'fire-puget-sound-rfa',
      name: 'Puget Sound Regional Fire Authority',
      category: 'Regional Fire Authority (RFA)',
      city: 'Kent',
      stations: '15 Fire Stations',
      coverageArea: 'Kent, Covington, SeaTac (120 sq mi)',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 852-2121',
      adminPhone: '(253) 856-4300',
      website: 'https://pugetsoundfire.org',
      primaryRadio: 'PSERN 700MHz / ValleyCom Dispatch',
      hqAddress: '24611 116th Ave SE, Kent, WA 98030',
      notes: 'Major South King County RFA, Seattle-Tacoma International Airport ARFF rescue support.'
    },
    {
      id: 'fire-south-king-rfa',
      name: 'South King Fire & Rescue (RFA)',
      category: 'Regional Fire Authority (RFA)',
      city: 'Federal Way',
      stations: '8 Fire Stations',
      coverageArea: 'Federal Way & Des Moines (54 sq mi)',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 839-2100',
      adminPhone: '(253) 839-2100',
      website: 'https://southkingfire.org',
      primaryRadio: 'PSERN 700MHz / ValleyCom',
      hqAddress: '31617 1st Ave S, Federal Way, WA 98003',
      notes: 'Coastal Puget Sound fire protection, Marine Rescue 68 & Heavy Rescue Battalion.'
    },
    {
      id: 'fire-valley-rfa',
      name: 'Valley Regional Fire Authority (VRFA)',
      category: 'Regional Fire Authority (RFA)',
      city: 'Auburn',
      stations: '5 Fire Stations',
      coverageArea: 'Auburn, Algona, Pacific (37 sq mi)',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 288-5800',
      adminPhone: '(253) 288-5800',
      website: 'https://vrfa.org',
      primaryRadio: 'ValleyCom / PSERN 700MHz',
      hqAddress: '1101 D St NE, Auburn, WA 98002',
      notes: 'Green River valley fire district, Swiftwater Rescue & hazardous chemical response.'
    },
    {
      id: 'fire-south-county-rfa',
      name: 'South County Fire (Snohomish RFA)',
      category: 'Regional Fire Authority (RFA)',
      city: 'Everett',
      stations: '14 Fire Stations',
      coverageArea: 'Edmonds, Lynnwood, Mountlake Terrace (50 sq mi)',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(425) 771-1201',
      adminPhone: '(425) 551-1200',
      website: 'https://southsnofire.org',
      primaryRadio: 'Sno911 800MHz Dispatch',
      hqAddress: '12425 28th Dr SE, Everett, WA 98208',
      notes: 'South Snohomish largest fire authority, Disaster Medical Team & Technical Rescue.'
    },
    {
      id: 'fire-snohomish-rfa',
      name: 'Snohomish Regional Fire & Rescue',
      category: 'Regional Fire Authority (RFA)',
      city: 'Lake Stevens',
      stations: '11 Fire Stations',
      coverageArea: 'Monroe, Lake Stevens, Clearview (140 sq mi)',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 794-7666',
      adminPhone: '(360) 794-7666',
      website: 'https://srfr.org',
      primaryRadio: 'Sno911 800MHz',
      hqAddress: '1605 13th St, Lake Stevens, WA 98258',
      notes: 'East Snohomish County fire protection, wildland urban interface & river rescue.'
    },
    {
      id: 'fire-spokane',
      name: 'Spokane Fire Department (SFD)',
      category: 'Municipal Fire Dept',
      city: 'Spokane',
      stations: '16 Fire Stations',
      coverageArea: 'City of Spokane (69.5 sq mi)',
      county: 'Spokane County',
      region: 'Eastern WA',
      uasiZone: 'Spokane UASI / Region 9',
      dispatchPhone: '(509) 625-7000',
      adminPhone: '(509) 625-7000',
      website: 'https://my.spokanecity.org/fire/',
      primaryRadio: 'SREC 800MHz Dispatch',
      hqAddress: '44 W Riverside Ave, Spokane, WA 99201',
      notes: 'Inland Northwest primary fire department, Urban Search & Rescue Task Force 1.'
    },
    {
      id: 'fire-vancouver',
      name: 'Vancouver Fire Department (Clark FD 5)',
      category: 'Municipal Fire Dept',
      city: 'Vancouver',
      stations: '11 Fire Stations',
      coverageArea: 'City of Vancouver & Clark County (90 sq mi)',
      county: 'Clark County',
      region: 'Southwest WA',
      uasiZone: 'Southwest Homeland Security Region 4',
      dispatchPhone: '(360) 487-7200',
      adminPhone: '(360) 487-7200',
      website: 'https://cityofvancouver.us/fire',
      primaryRadio: 'CRESA 800MHz Dispatch',
      hqAddress: '711 H St, Vancouver, WA 98660',
      notes: 'Columbia River fire department, Marine Fireboat 1 & Technical Rescue Unit.'
    },
    {
      id: 'fire-dnr',
      name: 'WA Dept of Natural Resources Wildfire Division',
      category: 'Wildland & DNR Fire',
      city: 'Olympia',
      stations: 'Statewide Air & Engine Bases',
      coverageArea: '13 Million Acres State Forest Land',
      county: 'Statewide',
      region: 'Statewide',
      uasiZone: 'Statewide Homeland Security Region 5',
      dispatchPhone: '(800) 562-6010',
      adminPhone: '(360) 902-1300',
      website: 'https://dnr.wa.gov/wildfire',
      primaryRadio: 'DNR Red Net / Air Guard 168.625 MHz',
      hqAddress: '1111 Washington St SE, Olympia, WA 98504',
      notes: 'State wildfire suppression agency, Air Attack fleet & heavy engine strike teams.'
    }
  ];

  // ---------------------------------------------------------
  // LAW ENFORCEMENT, STATE PATROL & ALL 39 COUNTY SHERIFF OFFICES
  // ---------------------------------------------------------
  // ---------------------------------------------------------
  // LAW ENFORCEMENT, STATE PATROL & ALL 39 COUNTY SHERIFF OFFICES
  // ---------------------------------------------------------
  const policeAssets: LawEnforcementAsset[] = [
    // --- STATE LAW ENFORCEMENT & WSP DISTRICTS ---
    {
      id: 'police-wsp-hq',
      name: 'Washington State Patrol (General HQ)',
      category: 'State Patrol (WSP)',
      city: 'Olympia',
      jurisdiction: 'Statewide Washington Highways',
      county: 'Thurston County',
      region: 'Statewide',
      uasiZone: 'Statewide Homeland Security Region 5',
      dispatchPhone: '(360) 596-4000',
      adminPhone: '(360) 596-4000',
      website: 'https://wsp.wa.gov',
      primaryRadio: 'WSP Statewide Interop / 700MHz',
      hqAddress: '106 11th Ave SW, Olympia, WA 98504',
      notes: 'State law enforcement agency, SWAT Team, Bomb Squad & State Fire Marshal.'
    },
    {
      id: 'police-wsp-d1',
      name: 'WSP District 1 (Pierce & Thurston)',
      category: 'State Patrol (WSP)',
      city: 'Tacoma',
      jurisdiction: 'I-5 Corridor, SR-16, SR-512, SR-167',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 538-3240',
      adminPhone: '(253) 538-3240',
      website: 'https://wsp.wa.gov/district-1/',
      primaryRadio: 'WSP Dist 1 Net / PSERN 700MHz',
      hqAddress: '2502 112th St E, Tacoma, WA 98445',
      notes: 'South Sound highway patrol, Tac 1 dispatch & commercial vehicle scales.'
    },
    {
      id: 'police-wsp-d2',
      name: 'WSP District 2 (King & Snohomish)',
      category: 'State Patrol (WSP)',
      city: 'Bellevue',
      jurisdiction: 'I-5, I-90, I-405, SR-520 Corridors',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(425) 401-7788',
      adminPhone: '(425) 401-7788',
      website: 'https://wsp.wa.gov/district-2/',
      primaryRadio: 'WSP Dist 2 Net / PSERN 700MHz',
      hqAddress: '2803 156th Ave SE, Bellevue, WA 98007',
      notes: 'Puget Sound metropolitan interstate highway patrol & Commercial Vehicle Enforcement.'
    },
    {
      id: 'police-wsp-d3',
      name: 'WSP District 3 (Yakima, Tri-Cities, Walla Walla)',
      category: 'State Patrol (WSP)',
      city: 'Union Gap',
      jurisdiction: 'I-82, US-12, US-97 Corridors',
      county: 'Yakima County',
      region: 'Central WA',
      uasiZone: 'Homeland Security Region 8',
      dispatchPhone: '(509) 575-2320',
      adminPhone: '(509) 575-2320',
      website: 'https://wsp.wa.gov/district-3/',
      primaryRadio: 'WSP Dist 3 Net / SunComm',
      hqAddress: '2715 Rudkin Rd, Union Gap, WA 98903',
      notes: 'Central Washington highway enforcement, mountain pass safety & K9 drug interdiction.'
    },
    {
      id: 'police-wsp-d4',
      name: 'WSP District 4 (Spokane, Stevens, Whitman)',
      category: 'State Patrol (WSP)',
      city: 'Spokane',
      jurisdiction: 'I-90, US-2, US-195, US-395 Corridors',
      county: 'Spokane County',
      region: 'Eastern WA',
      uasiZone: 'Spokane UASI / Region 9',
      dispatchPhone: '(509) 227-6500',
      adminPhone: '(509) 227-6500',
      website: 'https://wsp.wa.gov/district-4/',
      primaryRadio: 'WSP Dist 4 Net / SREC 800MHz',
      hqAddress: '6403 N Regulus Rd, Spokane, WA 99224',
      notes: 'Inland Empire highway patrol & Idaho state border interdiction.'
    },
    {
      id: 'police-wsp-d5',
      name: 'WSP District 5 (Clark, Cowlitz, Lewis)',
      category: 'State Patrol (WSP)',
      city: 'Vancouver',
      jurisdiction: 'I-5 South Corridor, US-12, SR-14',
      county: 'Clark County',
      region: 'Southwest WA',
      uasiZone: 'Southwest Homeland Security Region 4',
      dispatchPhone: '(360) 449-7999',
      adminPhone: '(360) 449-7999',
      website: 'https://wsp.wa.gov/district-5/',
      primaryRadio: 'WSP Dist 5 Net / CRESA 800MHz',
      hqAddress: '11018 NE 51st Cir, Vancouver, WA 98682',
      notes: 'Southwest Washington Columbia River corridor highway patrol & Oregon border interop.'
    },
    {
      id: 'police-wsp-d6',
      name: 'WSP District 6 (Chelan, Douglas, Grant, Okanogan)',
      category: 'State Patrol (WSP)',
      city: 'Wenatchee',
      jurisdiction: 'US-2, US-97, I-90 Snoqualmie/Vantage',
      county: 'Chelan County',
      region: 'Central WA',
      uasiZone: 'Homeland Security Region 7',
      dispatchPhone: '(509) 663-9721',
      adminPhone: '(509) 663-9721',
      website: 'https://wsp.wa.gov/district-6/',
      primaryRadio: 'WSP Dist 6 Net / RiverCom',
      hqAddress: '2822 Euclid Ave, Wenatchee, WA 98801',
      notes: 'Cascade Mountain Pass highway enforcement & North Central WA patrol.'
    },
    {
      id: 'police-wsp-d7',
      name: 'WSP District 7 (Whatcom, Skagit, Island)',
      category: 'State Patrol (WSP)',
      city: 'Marysville',
      jurisdiction: 'I-5 North Corridor to Canadian Border',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 654-1200',
      adminPhone: '(360) 654-1200',
      website: 'https://wsp.wa.gov/district-7/',
      primaryRadio: 'WSP Dist 7 Net / Sno911',
      hqAddress: '2700 116th St NE, Marysville, WA 98271',
      notes: 'North Sound highway enforcement & US-Canada border commercial scales.'
    },
    {
      id: 'police-wsp-d8',
      name: 'WSP District 8 (Olympic Peninsula & Kitsap)',
      category: 'State Patrol (WSP)',
      city: 'Bremerton',
      jurisdiction: 'US-101 Loop, SR-16, SR-3, SR-104',
      county: 'Kitsap County',
      region: 'Olympic Peninsula',
      uasiZone: 'Olympic Homeland Security Region 2',
      dispatchPhone: '(360) 478-4646',
      adminPhone: '(360) 478-4646',
      website: 'https://wsp.wa.gov/district-8/',
      primaryRadio: 'WSP Dist 8 Net / PenCom',
      hqAddress: '4811 W Auto Center Way, Bremerton, WA 98312',
      notes: 'Olympic Peninsula highway enforcement & Hood Canal Bridge traffic control.'
    },
    {
      id: 'police-wdfw',
      name: 'WA Dept of Fish & Wildlife Police (WDFW Police)',
      category: 'State / Federal Agency',
      city: 'Olympia',
      jurisdiction: 'Statewide Wildlife & Environmental Protection',
      county: 'Thurston County',
      region: 'Statewide',
      uasiZone: 'Statewide Homeland Security Region 5',
      dispatchPhone: '(360) 902-2936',
      adminPhone: '(877) 945-3492',
      website: 'https://wdfw.wa.gov/enforcement',
      primaryRadio: 'WDFW VHF Net / MARSAR Interop',
      hqAddress: '1111 Washington St SE, Olympia, WA 98504',
      notes: 'State conservation officers, marine patrol boats, fish & wildlife law enforcement.'
    },

    // --- KING COUNTY AGENCIES ---
    {
      id: 'police-kcso',
      name: "King County Sheriff's Office (KCSO)",
      category: 'County Sheriff Office',
      city: 'Seattle',
      jurisdiction: 'Unincorporated King County & Contract Cities',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(206) 296-3311',
      adminPhone: '(206) 263-9133',
      website: 'https://kingcounty.gov/en/dept/sheriff',
      primaryRadio: 'PSERN 700MHz / KCSO Ops 1',
      hqAddress: '516 3rd Ave, W-116, Seattle, WA 98104',
      notes: 'Guardian One helicopter, Marine Patrol, Search & Rescue (SAR) & TAC 30 SWAT.'
    },
    {
      id: 'police-spd',
      name: 'Seattle Police Department (SPD HQ)',
      category: 'Municipal Police Dept',
      city: 'Seattle',
      jurisdiction: 'City of Seattle',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(206) 625-5011',
      adminPhone: '(206) 684-5577',
      website: 'https://seattle.gov/police',
      primaryRadio: 'PSERN 700MHz / SPD Citywide',
      hqAddress: '610 5th Ave, Seattle, WA 98104',
      notes: '5 Police Precincts, Harbor Patrol, SWAT Team, Arson & Bomb Squad.'
    },
    {
      id: 'police-algona-pd',
      name: 'Algona Police Department',
      category: 'Municipal Police Dept',
      city: 'Algona',
      jurisdiction: 'City of Algona',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 833-2743',
      adminPhone: '(253) 833-2743',
      website: 'https://algonawa.gov/city_hall/police',
      primaryRadio: 'PSERN 700MHz / Valley Com',
      hqAddress: '402 Warde St, Algona, WA 98001',
      notes: 'South King County municipal patrol & Valley Com 911 interop.'
    },
    {
      id: 'police-auburn-pd',
      name: 'Auburn Police Department',
      category: 'Municipal Police Dept',
      city: 'Auburn',
      jurisdiction: 'City of Auburn',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 288-2121',
      adminPhone: '(253) 931-3080',
      website: 'https://auburnwa.gov/city_hall/police',
      primaryRadio: 'PSERN 700MHz / Auburn Ops',
      hqAddress: '340 E Main St, Auburn, WA 98002',
      notes: 'South King/Pierce border police force & Green River valley flood interop.'
    },
    {
      id: 'police-bellevue-pd',
      name: 'Bellevue Police Department',
      category: 'Municipal Police Dept',
      city: 'Bellevue',
      jurisdiction: 'City of Bellevue',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(425) 452-6911',
      adminPhone: '(425) 452-6917',
      website: 'https://bellevuewa.gov/city-government/departments/police',
      primaryRadio: 'PSERN 700MHz / Bellevue Dispatch',
      hqAddress: '450 110th Ave NE, Bellevue, WA 98004',
      notes: 'Eastside tech corridor primary police department, Bomb Squad & SWAT.'
    },
    {
      id: 'police-black-diamond-pd',
      name: 'Black Diamond Police Department',
      category: 'Municipal Police Dept',
      city: 'Black Diamond',
      jurisdiction: 'City of Black Diamond',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 631-1012',
      adminPhone: '(360) 851-4450',
      website: 'https://blackdiamondwa.gov/police',
      primaryRadio: 'PSERN 700MHz',
      hqAddress: '25510 Lawson St, Black Diamond, WA 98010',
      notes: 'South Eastside foothill law enforcement & Valley Com interop.'
    },
    {
      id: 'police-bothell-pd',
      name: 'Bothell Police Department',
      category: 'Municipal Police Dept',
      city: 'Bothell',
      jurisdiction: 'City of Bothell (King/Snohomish)',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(425) 486-1254',
      adminPhone: '(425) 486-1254',
      website: 'https://bothellwa.gov/police',
      primaryRadio: 'PSERN / Sno911 Interop',
      hqAddress: '22008 98th Ave NE, Bothell, WA 98011',
      notes: 'Dual county border police department, UW Bothell liaison & K9.'
    },
    {
      id: 'police-burien-kcso',
      name: 'Burien Police Department (KCSO)',
      category: 'Municipal Police Dept',
      city: 'Burien',
      jurisdiction: 'City of Burien',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(206) 296-3311',
      adminPhone: '(206) 477-2200',
      website: 'https://burienwa.gov/city_hall/departments/police',
      primaryRadio: 'PSERN 700MHz / KCSO Ops',
      hqAddress: '14905 6th Ave SW, Burien, WA 98166',
      notes: 'Contract city police department operated by King County Sheriff Office.'
    },
    {
      id: 'police-des-moines-pd',
      name: 'Des Moines Police Department',
      category: 'Municipal Police Dept',
      city: 'Des Moines',
      jurisdiction: 'City of Des Moines',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(206) 878-3301',
      adminPhone: '(206) 878-3301',
      website: 'https://desmoineswa.gov/departments/police',
      primaryRadio: 'PSERN 700MHz / Valley Com',
      hqAddress: '21900 11th Ave S, Des Moines, WA 98198',
      notes: 'Des Moines Marina marine patrol & South King municipal police.'
    },
    {
      id: 'police-federal-way-pd',
      name: 'Federal Way Police Department',
      category: 'Municipal Police Dept',
      city: 'Federal Way',
      jurisdiction: 'City of Federal Way',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 835-6700',
      adminPhone: '(253) 835-6700',
      website: 'https://cityoffederalway.com/page/police-department',
      primaryRadio: 'PSERN 700MHz / FW Dispatch',
      hqAddress: '33325 8th Ave S, Federal Way, WA 98003',
      notes: 'I-5 corridor south municipal force, Traffic Unit & K9.'
    },
    {
      id: 'police-issaquah-pd',
      name: 'Issaquah Police Department',
      category: 'Municipal Police Dept',
      city: 'Issaquah',
      jurisdiction: 'City of Issaquah',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(425) 837-3200',
      adminPhone: '(425) 837-3200',
      website: 'https://issaquahwa.gov/police',
      primaryRadio: 'PSERN 700MHz / Eastside Net',
      hqAddress: '130 E Sunset Way, Issaquah, WA 98027',
      notes: 'I-90 East corridor municipal police force & mountain Search & Rescue liaison.'
    },
    {
      id: 'police-kent-pd',
      name: 'Kent Police Department',
      category: 'Municipal Police Dept',
      city: 'Kent',
      jurisdiction: 'City of Kent',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 852-2121',
      adminPhone: '(253) 856-5800',
      website: 'https://kentwa.gov/government/kent-police-department',
      primaryRadio: 'PSERN 700MHz / Valley Com Dispatch',
      hqAddress: '220 4th Ave S, Kent, WA 98032',
      notes: 'Valley Regional SWAT, K9 Unit, Traffic Enforcement & High-Density Commercial Patrol.'
    },
    {
      id: 'police-kirkland-pd',
      name: 'Kirkland Police Department',
      category: 'Municipal Police Dept',
      city: 'Kirkland',
      jurisdiction: 'City of Kirkland',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(425) 577-5656',
      adminPhone: '(425) 587-3400',
      website: 'https://kirklandwa.gov/Government/Departments/Police-Department',
      primaryRadio: 'PSERN 700MHz / Eastside Net',
      hqAddress: '11750 NE 118th St, Kirkland, WA 98034',
      notes: 'Lake Washington marine patrol, Traffic Unit & K9.'
    },
    {
      id: 'police-lake-forest-park-pd',
      name: 'Lake Forest Park Police Department',
      category: 'Municipal Police Dept',
      city: 'Lake Forest Park',
      jurisdiction: 'City of Lake Forest Park',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(206) 364-8216',
      adminPhone: '(206) 364-8216',
      website: 'https://cityoflfp.gov/155/Police-Department',
      primaryRadio: 'PSERN 700MHz',
      hqAddress: '17425 Ballinger Way NE, Lake Forest Park, WA 98155',
      notes: 'North Lake Washington municipal police department.'
    },
    {
      id: 'police-maple-valley-kcso',
      name: 'Maple Valley Police Department (KCSO)',
      category: 'Municipal Police Dept',
      city: 'Maple Valley',
      jurisdiction: 'City of Maple Valley',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(206) 296-3311',
      adminPhone: '(425) 413-5158',
      website: 'https://maplevalleywa.gov/departments/police',
      primaryRadio: 'PSERN 700MHz / KCSO Ops',
      hqAddress: '22017 SE Wax Rd, Maple Valley, WA 98038',
      notes: 'Contract city police department operated by King County Sheriff Office.'
    },
    {
      id: 'police-mercer-island-pd',
      name: 'Mercer Island Police Department',
      category: 'Municipal Police Dept',
      city: 'Mercer Island',
      jurisdiction: 'City of Mercer Island & Lake Washington Waters',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(425) 577-5656',
      adminPhone: '(206) 275-7663',
      website: 'https://mercerisland.gov/police',
      primaryRadio: 'PSERN 700MHz / Marine Net',
      hqAddress: '9611 SE 36th St, Mercer Island, WA 98040',
      notes: 'Lake Washington primary marine patrol unit & I-90 Floating Bridge security.'
    },
    {
      id: 'police-newcastle-kcso',
      name: 'Newcastle Police Department (KCSO)',
      category: 'Municipal Police Dept',
      city: 'Newcastle',
      jurisdiction: 'City of Newcastle',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(206) 296-3311',
      adminPhone: '(425) 649-4444',
      website: 'https://newcastlewa.gov/city_hall/departments/police',
      primaryRadio: 'PSERN 700MHz / KCSO Ops',
      hqAddress: '12835 SE 93rd St, Newcastle, WA 98056',
      notes: 'Contract city police department operated by King County Sheriff Office.'
    },
    {
      id: 'police-normandy-park-pd',
      name: 'Normandy Park Police Department',
      category: 'Municipal Police Dept',
      city: 'Normandy Park',
      jurisdiction: 'City of Normandy Park',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(206) 244-1234',
      adminPhone: '(206) 244-1234',
      website: 'https://normandyparkwa.gov/departments/police/',
      primaryRadio: 'PSERN 700MHz',
      hqAddress: '801 SW 174th St, Normandy Park, WA 98166',
      notes: 'Puget Sound waterfront municipal police department.'
    },
    {
      id: 'police-pacific-pd',
      name: 'Pacific Police Department',
      category: 'Municipal Police Dept',
      city: 'Pacific',
      jurisdiction: 'City of Pacific (King/Pierce)',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 929-1130',
      adminPhone: '(253) 929-1130',
      website: 'https://pacificwa.gov/city_hall/police',
      primaryRadio: 'PSERN 700MHz / Valley Com',
      hqAddress: '133 3rd Ave SE, Pacific, WA 98047',
      notes: 'King & Pierce dual-county border municipal police department.'
    },
    {
      id: 'police-redmond-pd',
      name: 'Redmond Police Department',
      category: 'Municipal Police Dept',
      city: 'Redmond',
      jurisdiction: 'City of Redmond',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(425) 556-2500',
      adminPhone: '(425) 556-2500',
      website: 'https://redmond.gov/229/Police',
      primaryRadio: 'PSERN 700MHz / Redmond Dispatch',
      hqAddress: '8701 160th Ave NE, Redmond, WA 98052',
      notes: 'Microsoft campus security liaison, K9 & Traffic Unit.'
    },
    {
      id: 'police-renton-pd',
      name: 'Renton Police Department',
      category: 'Municipal Police Dept',
      city: 'Renton',
      jurisdiction: 'City of Renton',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(425) 235-2121',
      adminPhone: '(425) 430-7500',
      website: 'https://rentonwa.gov/city_hall/police',
      primaryRadio: 'PSERN 700MHz / Renton Net',
      hqAddress: '1055 S Grady Way, Renton, WA 98057',
      notes: 'South King municipal force, Boeing Renton Plant liaison & K9.'
    },
    {
      id: 'police-sammamish-kcso',
      name: 'Sammamish Police Department (KCSO)',
      category: 'Municipal Police Dept',
      city: 'Sammamish',
      jurisdiction: 'City of Sammamish',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(206) 296-3311',
      adminPhone: '(425) 295-0770',
      website: 'https://sammamish.us/government/departments/police',
      primaryRadio: 'PSERN 700MHz / KCSO Ops',
      hqAddress: '801 228th Ave SE, Sammamish, WA 98075',
      notes: 'Contract city police department operated by King County Sheriff Office.'
    },
    {
      id: 'police-seatac-kcso',
      name: 'SeaTac Police Department (KCSO)',
      category: 'Municipal Police Dept',
      city: 'SeaTac',
      jurisdiction: 'City of SeaTac',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(206) 296-3311',
      adminPhone: '(206) 973-4900',
      website: 'https://seatacwa.gov/departments/police',
      primaryRadio: 'PSERN 700MHz / KCSO Ops',
      hqAddress: '4800 S 188th St, SeaTac, WA 98188',
      notes: 'Contract city police department operated by King County Sheriff Office near airport corridor.'
    },
    {
      id: 'police-shoreline-kcso',
      name: 'Shoreline Police Department (KCSO)',
      category: 'Municipal Police Dept',
      city: 'Shoreline',
      jurisdiction: 'City of Shoreline',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(206) 296-3311',
      adminPhone: '(206) 801-2710',
      website: 'https://shorelinewa.gov/government/departments/police',
      primaryRadio: 'PSERN 700MHz / KCSO Ops',
      hqAddress: '17500 Midvale Ave N, Shoreline, WA 98133',
      notes: 'Contract city police department operated by King County Sheriff Office.'
    },
    {
      id: 'police-tukwila-pd',
      name: 'Tukwila Police Department',
      category: 'Municipal Police Dept',
      city: 'Tukwila',
      jurisdiction: 'City of Tukwila',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(206) 241-2121',
      adminPhone: '(206) 433-1808',
      website: 'https://tukwilawa.gov/departments/police/',
      primaryRadio: 'PSERN 700MHz / Tukwila Net',
      hqAddress: '6200 Southcenter Blvd, Tukwila, WA 98188',
      notes: 'Southcenter commercial hub police, transit security liaison & K9.'
    },
    {
      id: 'police-woodinville-kcso',
      name: 'Woodinville Police Department (KCSO)',
      category: 'Municipal Police Dept',
      city: 'Woodinville',
      jurisdiction: 'City of Woodinville',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(206) 296-3311',
      adminPhone: '(425) 489-2700',
      website: 'https://ci.woodinville.wa.gov/162/Police',
      primaryRadio: 'PSERN 700MHz / KCSO Ops',
      hqAddress: '17301 133rd Ave NE, Woodinville, WA 98072',
      notes: 'Contract city police department operated by King County Sheriff Office.'
    },

    // --- TRIBAL, PORT & CAMPUS AGENCIES (KING & PUGET SOUND) ---
    {
      id: 'police-muckleshoot',
      name: 'Muckleshoot Tribal Police Department',
      category: 'Tribal Police Dept',
      city: 'Auburn',
      jurisdiction: 'Muckleshoot Indian Reservation',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 939-3311',
      adminPhone: '(253) 939-3311',
      website: 'https://muckleshoot.nsn.us',
      primaryRadio: 'PSERN 700MHz / Tribal Net',
      hqAddress: '39015 172nd Ave SE, Auburn, WA 98092',
      notes: 'Sovereign tribal law enforcement, reservation patrol & King County Sheriff liaison.'
    },
    {
      id: 'police-snoqualmie-tribe',
      name: 'Snoqualmie Tribal Police Department',
      category: 'Tribal Police Dept',
      city: 'Snoqualmie',
      jurisdiction: 'Snoqualmie Tribal Lands',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(425) 888-6551',
      adminPhone: '(425) 888-6551',
      website: 'https://snoqualmietribe.us',
      primaryRadio: 'PSERN 700MHz / Tribal Net',
      hqAddress: '37500 SE North Bend Way, Snoqualmie, WA 98065',
      notes: 'Sovereign tribal law enforcement & casino public safety liaison.'
    },
    {
      id: 'police-port-seattle',
      name: 'Port of Seattle Police Department',
      category: 'Port / Transit Police',
      city: 'Seattle',
      jurisdiction: 'SeaTac Airport & Port of Seattle Maritime Terminals',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(206) 787-5401',
      adminPhone: '(206) 787-5400',
      website: 'https://portseattle.org/page/port-seattle-police-department',
      primaryRadio: 'PSERN 700MHz / SeaTac Ops',
      hqAddress: '2400 S 170th St, SeaTac, WA 98158',
      notes: 'International airport security, maritime terminal patrol, K9 Explosive Detection & Bomb Squad.'
    },
    {
      id: 'police-sound-transit',
      name: 'Sound Transit Police & Security Services',
      category: 'Port / Transit Police',
      city: 'Seattle',
      jurisdiction: 'Link Light Rail, Sounder Trains & Regional Transit Facilities',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(206) 398-5000',
      adminPhone: '(206) 398-5000',
      website: 'https://soundtransit.org/ride-with-us/know-before-you-go/security-safety',
      primaryRadio: 'PSERN / Sno911 Transit Net',
      hqAddress: '401 S Jackson St, Seattle, WA 98104',
      notes: 'Regional mass transit security enforcement across King, Pierce & Snohomish counties.'
    },
    {
      id: 'police-uwpd',
      name: 'University of Washington Police (UWPD Seattle & Bothell)',
      category: 'University Police',
      city: 'Seattle',
      jurisdiction: 'UW Seattle Campus, Bothell Campus & UW Medicine',
      county: 'King County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(206) 543-9331',
      adminPhone: '(206) 543-0507',
      website: 'https://police.uw.edu',
      primaryRadio: 'PSERN 700MHz / UWPD Net',
      hqAddress: '3939 15th Ave NE, Seattle, WA 98105',
      notes: 'State university police, Husky Stadium event security & active shooter response.'
    },

    // --- PIERCE COUNTY MUNICIPALITIES & TRIBAL ---
    {
      id: 'police-pcsd',
      name: "Pierce County Sheriff's Department",
      category: 'County Sheriff Office',
      city: 'Tacoma',
      jurisdiction: 'Unincorporated Pierce County & Contract Cities',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 798-4721',
      adminPhone: '(253) 798-7530',
      website: 'https://piercecountywa.gov/sheriff',
      primaryRadio: 'PSERN 700MHz / PCSD Main',
      hqAddress: '930 Tacoma Ave S, Tacoma, WA 98402',
      notes: 'Pierce County law enforcement, Marine Unit, Mountain SAR & Metro SWAT.'
    },
    {
      id: 'police-tpd',
      name: 'Tacoma Police Department',
      category: 'Municipal Police Dept',
      city: 'Tacoma',
      jurisdiction: 'City of Tacoma',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 287-4455',
      adminPhone: '(253) 591-5900',
      website: 'https://cityoftacoma.org/government/city_departments/police',
      primaryRadio: 'PSERN 700MHz / TPD Main',
      hqAddress: '3701 S Pine St, Tacoma, WA 98409',
      notes: 'City of Tacoma primary law enforcement, Sector Patrols, K9 Unit & SWAT.'
    },
    {
      id: 'police-puyallup-pd',
      name: 'Puyallup Police Department',
      category: 'Municipal Police Dept',
      city: 'Puyallup',
      jurisdiction: 'City of Puyallup',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 841-5415',
      adminPhone: '(253) 841-5415',
      website: 'https://cityofpuyallup.org/168/Police-Department',
      primaryRadio: 'PSERN 700MHz / Puyallup Dispatch',
      hqAddress: '311 W Pioneer, Puyallup, WA 98371',
      notes: 'Puyallup Valley law enforcement, WA State Fair security lead & Metro SWAT.'
    },
    {
      id: 'police-gig-harbor-pd',
      name: 'Gig Harbor Police Department',
      category: 'Municipal Police Dept',
      city: 'Gig Harbor',
      jurisdiction: 'City of Gig Harbor & Peninsula',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 851-2236',
      adminPhone: '(253) 851-2236',
      website: 'https://gigharborwa.gov/152/Police-Department',
      primaryRadio: 'PSERN 700MHz / GHPD Net',
      hqAddress: '3510 Grandview St, Gig Harbor, WA 98335',
      notes: 'Key Peninsula municipal law enforcement, Gig Harbor Bay marine unit, Tacoma Narrows Bridge security & Metro SWAT.'
    },
    {
      id: 'police-fife-pd',
      name: 'Fife Police Department',
      category: 'Municipal Police Dept',
      city: 'Fife',
      jurisdiction: 'City of Fife',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 922-6633',
      adminPhone: '(253) 922-6633',
      website: 'https://cityoffife.org/166/Police-Department',
      primaryRadio: 'PSERN 700MHz / Fife Ops',
      hqAddress: '3737 Pacific Hwy E, Fife, WA 98424',
      notes: 'I-5 & Port of Tacoma corridor law enforcement & commercial enforcement.'
    },
    {
      id: 'police-lakewood-pd',
      name: 'Lakewood Police Department',
      category: 'Municipal Police Dept',
      city: 'Lakewood',
      jurisdiction: 'City of Lakewood',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 287-4455',
      adminPhone: '(253) 830-5000',
      website: 'https://cityoflakewood.us/lakewood-police/',
      primaryRadio: 'PSERN 700MHz / LPD Dispatch',
      hqAddress: '9401 Lakewood Dr SW, Lakewood, WA 98499',
      notes: 'JBLM military liaison, K9 Unit & Metro SWAT.'
    },
    {
      id: 'police-university-place-pcsd',
      name: 'University Place Police Department (PCSD)',
      category: 'Municipal Police Dept',
      city: 'University Place',
      jurisdiction: 'City of University Place',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 798-4721',
      adminPhone: '(253) 798-3141',
      website: 'https://cityofup.com/152/Police',
      primaryRadio: 'PSERN 700MHz / PCSD Ops',
      hqAddress: '3609 Market Pl W, Suite 201, University Place, WA 98466',
      notes: 'Contract city police department operated by Pierce County Sheriff.'
    },
    {
      id: 'police-bonney-lake-pd',
      name: 'Bonney Lake Police Department',
      category: 'Municipal Police Dept',
      city: 'Bonney Lake',
      jurisdiction: 'City of Bonney Lake',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 841-5415',
      adminPhone: '(253) 863-2218',
      website: 'https://ci.bonney-lake.wa.gov/government/departments/police',
      primaryRadio: 'PSERN 700MHz / Metro Net',
      hqAddress: '18421 Veterans Memorial Dr E, Bonney Lake, WA 98391',
      notes: 'East Pierce municipal police force & Lake Tapps water safety interop.'
    },
    {
      id: 'police-sumner-pd',
      name: 'Sumner Police Department',
      category: 'Municipal Police Dept',
      city: 'Sumner',
      jurisdiction: 'City of Sumner',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 841-5415',
      adminPhone: '(253) 863-6384',
      website: 'https://sumnerwa.gov/police',
      primaryRadio: 'PSERN 700MHz',
      hqAddress: '1104 Maple St, Sumner, WA 98390',
      notes: 'White River valley commercial corridor patrol & Metro SWAT.'
    },
    {
      id: 'police-milton-pd',
      name: 'Milton Police Department',
      category: 'Municipal Police Dept',
      city: 'Milton',
      jurisdiction: 'City of Milton (Pierce/King)',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 922-8735',
      adminPhone: '(253) 922-8735',
      website: 'https://cityofmilton.net/165/Police-Department',
      primaryRadio: 'PSERN 700MHz',
      hqAddress: '1000 Laurel St, Milton, WA 98354',
      notes: 'Dual-county municipal police department.'
    },
    {
      id: 'police-orting-pd',
      name: 'Orting Police Department',
      category: 'Municipal Police Dept',
      city: 'Orting',
      jurisdiction: 'City of Orting',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 841-5415',
      adminPhone: '(360) 893-3111',
      website: 'https://cityoforting.org/city-government/departments/police',
      primaryRadio: 'PSERN 700MHz',
      hqAddress: '401 Washington Ave SE, Orting, WA 98360',
      notes: 'Mount Rainier lahar hazard evacuation route law enforcement.'
    },
    {
      id: 'police-dupont-pd',
      name: 'DuPont Police Department',
      category: 'Municipal Police Dept',
      city: 'DuPont',
      jurisdiction: 'City of DuPont',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 287-4455',
      adminPhone: '(253) 964-7060',
      website: 'https://dupontwa.gov/112/Police-Department',
      primaryRadio: 'PSERN 700MHz',
      hqAddress: '1780 Civic Dr, DuPont, WA 98327',
      notes: 'JBLM North Gate security liaison & I-5 south corridor police.'
    },
    {
      id: 'police-ruston-pd',
      name: 'Ruston Police Department',
      category: 'Municipal Police Dept',
      city: 'Ruston',
      jurisdiction: 'Town of Ruston',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 287-4455',
      adminPhone: '(253) 759-3544',
      website: 'https://rustonwa.org/departments/police/',
      primaryRadio: 'PSERN 700MHz',
      hqAddress: '5117 N Winnifred St, Ruston, WA 98407',
      notes: 'Point Defiance waterfront municipal law enforcement.'
    },
    {
      id: 'police-roy-pd',
      name: 'Roy Police Department',
      category: 'Municipal Police Dept',
      city: 'Roy',
      jurisdiction: 'City of Roy',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 798-4721',
      adminPhone: '(253) 843-1186',
      website: 'https://cityofroywa.us/police',
      primaryRadio: 'PSERN 700MHz',
      hqAddress: '216 McNaught St S, Roy, WA 98580',
      notes: 'South Pierce rural municipal law enforcement.'
    },
    {
      id: 'police-eatonville-pd',
      name: 'Eatonville Police Department',
      category: 'Municipal Police Dept',
      city: 'Eatonville',
      jurisdiction: 'Town of Eatonville',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 798-4721',
      adminPhone: '(360) 832-6111',
      website: 'https://eatonvillewa.gov/police',
      primaryRadio: 'PSERN 700MHz',
      hqAddress: '201 Mashell Ave N, Eatonville, WA 98328',
      notes: 'Mount Rainier highway corridor municipal law enforcement.'
    },
    {
      id: 'police-puyallup-tribe',
      name: 'Puyallup Tribal Police Department',
      category: 'Tribal Police Dept',
      city: 'Tacoma',
      jurisdiction: 'Puyallup Indian Reservation',
      county: 'Pierce County',
      region: 'Puget Sound',
      uasiZone: 'Seattle-King-Pierce UASI Region 6',
      dispatchPhone: '(253) 680-5656',
      adminPhone: '(253) 680-5656',
      website: 'https://puyalluptribe-nsn.gov/police/',
      primaryRadio: 'PSERN 700MHz / Tribal Net',
      hqAddress: '3009 E Portland Ave, Tacoma, WA 98404',
      notes: 'Sovereign tribal law enforcement, reservation marine patrol & Tacoma PD liaison.'
    },

    // --- SNOHOMISH COUNTY MUNICIPALITIES & TRIBAL ---
    {
      id: 'police-scso',
      name: "Snohomish County Sheriff's Office",
      category: 'County Sheriff Office',
      city: 'Everett',
      jurisdiction: 'Unincorporated Snohomish County & Contract Cities',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(425) 407-3999',
      adminPhone: '(425) 388-3393',
      website: 'https://snohomishcountywa.gov/sheriff',
      primaryRadio: 'Sno911 800MHz',
      hqAddress: '3000 Rockefeller Ave, M/S 606, Everett, WA 98201',
      notes: 'SnoHawk 1 air rescue helicopter, Search & Rescue Unit & Violent Offender Task Force.'
    },
    {
      id: 'police-everett-pd',
      name: 'Everett Police Department',
      category: 'Municipal Police Dept',
      city: 'Everett',
      jurisdiction: 'City of Everett',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(425) 407-3999',
      adminPhone: '(425) 257-8700',
      website: 'https://everettwa.gov/police',
      primaryRadio: 'Sno911 800MHz',
      hqAddress: '3002 Wetmore Ave, Everett, WA 98201',
      notes: 'Snohomish County seat primary police force, Marine Unit & K9.'
    },
    {
      id: 'police-edmonds-pd',
      name: 'Edmonds Police Department',
      category: 'Municipal Police Dept',
      city: 'Edmonds',
      jurisdiction: 'City of Edmonds',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(425) 407-3999',
      adminPhone: '(425) 771-0200',
      website: 'https://edmondswa.gov/government/departments/police',
      primaryRadio: 'Sno911 800MHz',
      hqAddress: '250 5th Ave N, Edmonds, WA 98020',
      notes: 'Edmonds Ferry Terminal security liaison, marine unit & K9.'
    },
    {
      id: 'police-lynnwood-pd',
      name: 'Lynnwood Police Department',
      category: 'Municipal Police Dept',
      city: 'Lynnwood',
      jurisdiction: 'City of Lynnwood',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(425) 407-3999',
      adminPhone: '(425) 670-5600',
      website: 'https://lynnwoodwa.gov/Government/Departments/Police-Department',
      primaryRadio: 'Sno911 800MHz',
      hqAddress: '19321 44th Ave W, Lynnwood, WA 98036',
      notes: 'I-5/I-405 transit hub police, SWAT & Traffic Unit.'
    },
    {
      id: 'police-mountlake-terrace-pd',
      name: 'Mountlake Terrace Police Department',
      category: 'Municipal Police Dept',
      city: 'Mountlake Terrace',
      jurisdiction: 'City of Mountlake Terrace',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(425) 407-3999',
      adminPhone: '(425) 670-8260',
      website: 'https://cityofmlt.com/181/Police-Department',
      primaryRadio: 'Sno911 800MHz',
      hqAddress: '5900 219th St SW, Mountlake Terrace, WA 98043',
      notes: 'South Snohomish municipal police department.'
    },
    {
      id: 'police-marysville-pd',
      name: 'Marysville Police Department',
      category: 'Municipal Police Dept',
      city: 'Marysville',
      jurisdiction: 'City of Marysville',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(425) 407-3999',
      adminPhone: '(360) 363-8300',
      website: 'https://marysvillewa.gov/124/Police',
      primaryRadio: 'Sno911 800MHz',
      hqAddress: '501 Delta Ave, Marysville, WA 98270',
      notes: 'North Snohomish commercial corridor municipal police & SWAT.'
    },
    {
      id: 'police-arlington-pd',
      name: 'Arlington Police Department',
      category: 'Municipal Police Dept',
      city: 'Arlington',
      jurisdiction: 'City of Arlington',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(425) 407-3999',
      adminPhone: '(360) 403-3400',
      website: 'https://arlingtonwa.gov/153/Police',
      primaryRadio: 'Sno911 800MHz',
      hqAddress: '110 E 3rd St, Arlington, WA 98223',
      notes: 'Arlington Municipal Airport security liaison & Stillaguamish valley interop.'
    },
    {
      id: 'police-lake-stevens-pd',
      name: 'Lake Stevens Police Department',
      category: 'Municipal Police Dept',
      city: 'Lake Stevens',
      jurisdiction: 'City of Lake Stevens',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(425) 407-3999',
      adminPhone: '(425) 622-9400',
      website: 'https://lakestevenswa.gov/107/Police-Department',
      primaryRadio: 'Sno911 800MHz',
      hqAddress: '1818 Main St, Lake Stevens, WA 98258',
      notes: 'Lake Stevens marine patrol & municipal law enforcement.'
    },
    {
      id: 'police-monroe-pd',
      name: 'Monroe Police Department',
      category: 'Municipal Police Dept',
      city: 'Monroe',
      jurisdiction: 'City of Monroe',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(425) 407-3999',
      adminPhone: '(360) 794-6300',
      website: 'https://monroewa.gov/136/Police',
      primaryRadio: 'Sno911 800MHz',
      hqAddress: '818 W Main St, Monroe, WA 98272',
      notes: 'US-2 highway corridor police force & WA State Reformatory interop.'
    },
    {
      id: 'police-snohomish-pd',
      name: 'Snohomish Police Department (SCSO)',
      category: 'Municipal Police Dept',
      city: 'Snohomish',
      jurisdiction: 'City of Snohomish',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(425) 407-3999',
      adminPhone: '(360) 568-0868',
      website: 'https://snohomishwa.gov/124/Police',
      primaryRadio: 'Sno911 800MHz',
      hqAddress: '230 Maple Ave, Snohomish, WA 98290',
      notes: 'Contract city police department operated by Snohomish County Sheriff.'
    },
    {
      id: 'police-mill-creek-pd',
      name: 'Mill Creek Police Department',
      category: 'Municipal Police Dept',
      city: 'Mill Creek',
      jurisdiction: 'City of Mill Creek',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(425) 407-3999',
      adminPhone: '(425) 745-6175',
      website: 'https://cityofmillcreek.com/152/Police-Department',
      primaryRadio: 'Sno911 800MHz',
      hqAddress: '15728 Main St, Mill Creek, WA 98012',
      notes: 'SR-527 corridor municipal police department.'
    },
    {
      id: 'police-mukilteo-pd',
      name: 'Mukilteo Police Department',
      category: 'Municipal Police Dept',
      city: 'Mukilteo',
      jurisdiction: 'City of Mukilteo',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(425) 407-3999',
      adminPhone: '(425) 263-8100',
      website: 'https://mukilteowa.gov/departments/police/',
      primaryRadio: 'Sno911 800MHz',
      hqAddress: '10500 Mukilteo Speedway, Mukilteo, WA 98275',
      notes: 'Mukilteo-Clinton Ferry Terminal security liaison & marine unit.'
    },
    {
      id: 'police-stanwood-scso',
      name: 'Stanwood Police Department (SCSO)',
      category: 'Municipal Police Dept',
      city: 'Stanwood',
      jurisdiction: 'City of Stanwood',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(425) 407-3999',
      adminPhone: '(360) 629-2124',
      website: 'https://stanwoodwa.org/168/Police',
      primaryRadio: 'Sno911 800MHz',
      hqAddress: '10220 270th St NW, Stanwood, WA 98292',
      notes: 'Contract city police department operated by Snohomish County Sheriff.'
    },
    {
      id: 'police-brier-pd',
      name: 'Brier Police Department',
      category: 'Municipal Police Dept',
      city: 'Brier',
      jurisdiction: 'City of Brier',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(425) 407-3999',
      adminPhone: '(425) 775-5452',
      website: 'https://ci.brier.wa.us/cityhall/police.htm',
      primaryRadio: 'Sno911 800MHz',
      hqAddress: '23758 Brier Rd, Brier, WA 98036',
      notes: 'South Snohomish residential municipal police department.'
    },
    {
      id: 'police-granite-falls-scso',
      name: 'Granite Falls Police Department (SCSO)',
      category: 'Municipal Police Dept',
      city: 'Granite Falls',
      jurisdiction: 'City of Granite Falls',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(425) 407-3999',
      adminPhone: '(360) 691-7711',
      website: 'https://ci.granite-falls.wa.us/police',
      primaryRadio: 'Sno911 800MHz',
      hqAddress: '205 S Granite Ave, Granite Falls, WA 98252',
      notes: 'Contract city police department operated by Snohomish County Sheriff at Mountain Loop highway.'
    },
    {
      id: 'police-tulalip-tribe',
      name: 'Tulalip Tribal Police Department',
      category: 'Tribal Police Dept',
      city: 'Tulalip',
      jurisdiction: 'Tulalip Indian Reservation',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 716-4600',
      adminPhone: '(360) 716-4600',
      website: 'https://tulaliptribes-nsn.gov/Departments/Police',
      primaryRadio: 'Sno911 800MHz / Tribal Net',
      hqAddress: '6103 31st Ave NW, Tulalip, WA 98271',
      notes: 'Sovereign tribal law enforcement, reservation marine patrol & Snohomish Sheriff liaison.'
    },
    {
      id: 'police-stillaguamish-tribe',
      name: 'Stillaguamish Tribal Police Department',
      category: 'Tribal Police Dept',
      city: 'Arlington',
      jurisdiction: 'Stillaguamish Reservation Lands',
      county: 'Snohomish County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 652-7308',
      adminPhone: '(360) 652-7308',
      website: 'https://stillaguamish.com',
      primaryRadio: 'Sno911 800MHz / Tribal Net',
      hqAddress: '3322 236th St NE, Arlington, WA 98223',
      notes: 'Sovereign tribal law enforcement & Angel of the Winds public safety interop.'
    },

    // --- WHATCOM & SKAGIT MUNICIPALITIES & TRIBAL ---
    {
      id: 'police-whatcom-sheriff',
      name: "Whatcom County Sheriff's Office",
      category: 'County Sheriff Office',
      city: 'Bellingham',
      jurisdiction: 'Unincorporated Whatcom County',
      county: 'Whatcom County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 676-6711',
      adminPhone: '(360) 778-6600',
      website: 'https://whatcomcounty.us/sheriff',
      primaryRadio: 'Whatcom 800MHz / Border Interop',
      hqAddress: '311 Grand Ave, Bellingham, WA 98225',
      notes: 'Northern border law enforcement, Mount Baker Search & Rescue & Marine Patrol.'
    },
    {
      id: 'police-bellingham-pd',
      name: 'Bellingham Police Department',
      category: 'Municipal Police Dept',
      city: 'Bellingham',
      jurisdiction: 'City of Bellingham',
      county: 'Whatcom County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 778-8800',
      adminPhone: '(360) 778-8800',
      website: 'https://cob.org/gov/dept/police',
      primaryRadio: 'Whatcom 800MHz',
      hqAddress: '505 Grand Ave, Bellingham, WA 98225',
      notes: 'Whatcom County seat primary police force & Bellingham Bay harbor unit.'
    },
    {
      id: 'police-ferndale-pd',
      name: 'Ferndale Police Department',
      category: 'Municipal Police Dept',
      city: 'Ferndale',
      jurisdiction: 'City of Ferndale',
      county: 'Whatcom County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 676-6711',
      adminPhone: '(360) 384-3390',
      website: 'https://cityofferndale.org/police',
      primaryRadio: 'Whatcom 800MHz',
      hqAddress: '2007 Cherry St, Ferndale, WA 98248',
      notes: 'Nooksack River valley law enforcement & I-5 north corridor patrol.'
    },
    {
      id: 'police-lynden-pd',
      name: 'Lynden Police Department',
      category: 'Municipal Police Dept',
      city: 'Lynden',
      jurisdiction: 'City of Lynden',
      county: 'Whatcom County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 676-6711',
      adminPhone: '(360) 354-2828',
      website: 'https://lyndenwa.org/police',
      primaryRadio: 'Whatcom 800MHz / Border Net',
      hqAddress: '203 19th St, Lynden, WA 98264',
      notes: 'US-Canada international border crossing municipal police force.'
    },
    {
      id: 'police-blaine-pd',
      name: 'Blaine Police Department',
      category: 'Municipal Police Dept',
      city: 'Blaine',
      jurisdiction: 'City of Blaine',
      county: 'Whatcom County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 676-6711',
      adminPhone: '(360) 332-6769',
      website: 'https://ci.blaine.wa.us/128/Police-Department',
      primaryRadio: 'Whatcom 800MHz / US Border Patrol Interop',
      hqAddress: '322 H St, Blaine, WA 98230',
      notes: 'Peace Arch international border crossing police force & marine unit.'
    },
    {
      id: 'police-everson-pd',
      name: 'Everson Police Department',
      category: 'Municipal Police Dept',
      city: 'Everson',
      jurisdiction: 'City of Everson & Nooksack City',
      county: 'Whatcom County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 676-6711',
      adminPhone: '(360) 966-4212',
      website: 'https://ci.everson.wa.us/police',
      primaryRadio: 'Whatcom 800MHz',
      hqAddress: '108 W Main St, Everson, WA 98247',
      notes: 'Joint Everson-Nooksack municipal police department.'
    },
    {
      id: 'police-lummi-nation',
      name: 'Lummi Nation Police Department',
      category: 'Tribal Police Dept',
      city: 'Bellingham',
      jurisdiction: 'Lummi Indian Reservation',
      county: 'Whatcom County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 312-8200',
      adminPhone: '(360) 312-8200',
      website: 'https://lummi-nsn.gov/Police',
      primaryRadio: 'Whatcom 800MHz / Tribal Net',
      hqAddress: '2665 Kwina Rd, Bellingham, WA 98226',
      notes: 'Sovereign tribal law enforcement & reservation marine patrol boats.'
    },
    {
      id: 'police-nooksack-tribe',
      name: 'Nooksack Tribal Police Department',
      category: 'Tribal Police Dept',
      city: 'Deming',
      jurisdiction: 'Nooksack Tribal Lands',
      county: 'Whatcom County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 592-5180',
      adminPhone: '(360) 592-5180',
      website: 'https://nooksacktribe.org',
      primaryRadio: 'Whatcom 800MHz / Tribal Net',
      hqAddress: '4979 Deming Rd, Deming, WA 98244',
      notes: 'Sovereign tribal law enforcement & foothills patrol.'
    },
    {
      id: 'police-wwupd',
      name: 'Western Washington University Police (WWUPD)',
      category: 'University Police',
      city: 'Bellingham',
      jurisdiction: 'WWU Campus & Student Facilities',
      county: 'Whatcom County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 650-3555',
      adminPhone: '(360) 650-3555',
      website: 'https://police.wwu.edu',
      primaryRadio: 'Whatcom 800MHz / WWUPD Net',
      hqAddress: '516 High St, Bellingham, WA 98225',
      notes: 'State university campus law enforcement & emergency management.'
    },
    {
      id: 'police-skagit-sheriff',
      name: "Skagit County Sheriff's Office",
      category: 'County Sheriff Office',
      city: 'Mount Vernon',
      jurisdiction: 'Unincorporated Skagit County',
      county: 'Skagit County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 428-3211',
      adminPhone: '(360) 416-1911',
      website: 'https://skagitcounty.net/sheriff',
      primaryRadio: 'Skagit 911 / VHF Interop',
      hqAddress: '600 S 3rd St, Mount Vernon, WA 98273',
      notes: 'Skagit Valley law enforcement, marine patrol & wilderness search & rescue.'
    },
    {
      id: 'police-mount-vernon-pd',
      name: 'Mount Vernon Police Department',
      category: 'Municipal Police Dept',
      city: 'Mount Vernon',
      jurisdiction: 'City of Mount Vernon',
      county: 'Skagit County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 428-3211',
      adminPhone: '(360) 336-6271',
      website: 'https://mountvernonwa.gov/162/Police-Department',
      primaryRadio: 'Skagit 911',
      hqAddress: '1805 Continental Pl, Mount Vernon, WA 98273',
      notes: 'Skagit County seat primary police department & SWAT.'
    },
    {
      id: 'police-anacortes-pd',
      name: 'Anacortes Police Department',
      category: 'Municipal Police Dept',
      city: 'Anacortes',
      jurisdiction: 'City of Anacortes & Fidalgo Island',
      county: 'Skagit County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 428-3211',
      adminPhone: '(360) 293-4684',
      website: 'https://anacorteswa.gov/222/Police-Department',
      primaryRadio: 'Skagit 911 / Marine Net',
      hqAddress: '1218 24th St, Anacortes, WA 98221',
      notes: 'Anacortes San Juan Ferry Terminal security liaison & marine unit.'
    },
    {
      id: 'police-sedro-woolley-pd',
      name: 'Sedro-Woolley Police Department',
      category: 'Municipal Police Dept',
      city: 'Sedro-Woolley',
      jurisdiction: 'City of Sedro-Woolley',
      county: 'Skagit County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 428-3211',
      adminPhone: '(360) 855-0111',
      website: 'https://sedro-woolley.gov/departments/police',
      primaryRadio: 'Skagit 911',
      hqAddress: '325 Metcalf St, Sedro-Woolley, WA 98284',
      notes: 'North Cascades highway gateway municipal police force.'
    },
    {
      id: 'police-burlington-pd',
      name: 'Burlington Police Department',
      category: 'Municipal Police Dept',
      city: 'Burlington',
      jurisdiction: 'City of Burlington',
      county: 'Skagit County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 428-3211',
      adminPhone: '(360) 755-0921',
      website: 'https://burlingtonwa.gov/112/Police',
      primaryRadio: 'Skagit 911',
      hqAddress: '311 S Cedar St, Burlington, WA 98233',
      notes: 'I-5 & SR-20 junction commercial corridor police force.'
    },
    {
      id: 'police-swinomish-tribe',
      name: 'Swinomish Tribal Police Department',
      category: 'Tribal Police Dept',
      city: 'La Conner',
      jurisdiction: 'Swinomish Indian Reservation',
      county: 'Skagit County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 466-7237',
      adminPhone: '(360) 466-7237',
      website: 'https://swinomish-nsn.gov/government/departments/police',
      primaryRadio: 'Skagit 911 / Tribal Net',
      hqAddress: '17337 Reservation Rd, La Conner, WA 98257',
      notes: 'Sovereign tribal law enforcement & reservation marine patrol.'
    },

    // --- ISLAND & SAN JUAN COUNTY AGENCIES ---
    {
      id: 'police-island-sheriff',
      name: "Island County Sheriff's Office",
      category: 'County Sheriff Office',
      city: 'Coupeville',
      jurisdiction: 'Whidbey & Camano Islands',
      county: 'Island County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 678-4422',
      adminPhone: '(360) 678-4422',
      website: 'https://islandcountywa.gov/sheriff',
      primaryRadio: 'ICOM 911 / 800MHz',
      hqAddress: '101 NE 6th St, Coupeville, WA 98239',
      notes: 'Whidbey & Camano island law enforcement & NAS Whidbey naval interop.'
    },
    {
      id: 'police-oak-harbor-pd',
      name: 'Oak Harbor Police Department',
      category: 'Municipal Police Dept',
      city: 'Oak Harbor',
      jurisdiction: 'City of Oak Harbor',
      county: 'Island County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 679-9567',
      adminPhone: '(360) 279-4600',
      website: 'https://oakharbor.gov/police',
      primaryRadio: 'ICOM 911',
      hqAddress: '860 SE Barrington Dr, Oak Harbor, WA 98277',
      notes: 'NAS Whidbey Island primary municipal law enforcement liaison.'
    },
    {
      id: 'police-langley-pd',
      name: 'Langley Police Department',
      category: 'Municipal Police Dept',
      city: 'Langley',
      jurisdiction: 'City of Langley',
      county: 'Island County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 678-4422',
      adminPhone: '(360) 221-4340',
      website: 'https://langleywa.org/departments/police_department',
      primaryRadio: 'ICOM 911',
      hqAddress: '112 2nd St, Langley, WA 98260',
      notes: 'South Whidbey Island municipal police department.'
    },
    {
      id: 'police-san-juan-sheriff',
      name: "San Juan County Sheriff's Office (includes Friday Harbor Marshal)",
      category: 'County Sheriff Office',
      city: 'Friday Harbor',
      jurisdiction: 'San Juan Islands & Town of Friday Harbor',
      county: 'San Juan County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 378-4151',
      adminPhone: '(360) 378-4151',
      website: 'https://sanjuanco.com/sheriff',
      primaryRadio: 'San Juan 911 / VHF Interop',
      hqAddress: '96 Second St, Friday Harbor, WA 98250',
      notes: 'Island marine patrol boats, Town of Friday Harbor marshal duties & international border SAR.'
    },

    // --- SPOKANE COUNTY AGENCIES ---
    {
      id: 'police-spokane-sheriff',
      name: "Spokane County Sheriff's Office",
      category: 'County Sheriff Office',
      city: 'Spokane',
      jurisdiction: 'Unincorporated Spokane County & Contract Cities',
      county: 'Spokane County',
      region: 'Eastern WA',
      uasiZone: 'Spokane UASI / Region 9',
      dispatchPhone: '(509) 532-9266',
      adminPhone: '(509) 477-2240',
      website: 'https://spokanecounty.org/sheriff',
      primaryRadio: 'SREC 800MHz Dispatch',
      hqAddress: '1100 W Mallon Ave, Spokane, WA 99260',
      notes: 'Regional Air Support Unit (Air 1), SWAT & Inland Northwest law enforcement.'
    },
    {
      id: 'police-spokane-pd',
      name: 'Spokane Police Department',
      category: 'Municipal Police Dept',
      city: 'Spokane',
      jurisdiction: 'City of Spokane',
      county: 'Spokane County',
      region: 'Eastern WA',
      uasiZone: 'Spokane UASI / Region 9',
      dispatchPhone: '(509) 456-2233',
      adminPhone: '(509) 625-4100',
      website: 'https://my.spokanecity.org/police/',
      primaryRadio: 'SREC 800MHz Dispatch',
      hqAddress: '1100 W Mallon Ave, Spokane, WA 99260',
      notes: 'Inland Northwest municipal police, Downtown Precinct & Bomb Squad.'
    },

    // --- CLARK COUNTY AGENCIES ---
    {
      id: 'police-clark-sheriff',
      name: "Clark County Sheriff's Office",
      category: 'County Sheriff Office',
      city: 'Vancouver',
      jurisdiction: 'Unincorporated Clark County',
      county: 'Clark County',
      region: 'Southwest WA',
      uasiZone: 'Southwest Homeland Security Region 4',
      dispatchPhone: '(360) 693-3111',
      adminPhone: '(360) 397-2211',
      website: 'https://clark.wa.gov/sheriff',
      primaryRadio: 'CRESA 800MHz Dispatch',
      hqAddress: '707 W 13th St, Vancouver, WA 98660',
      notes: 'Southwest Washington primary county law enforcement & Marine Patrol.'
    },
    {
      id: 'police-vancouver-pd',
      name: 'Vancouver Police Department',
      category: 'Municipal Police Dept',
      city: 'Vancouver',
      jurisdiction: 'City of Vancouver',
      county: 'Clark County',
      region: 'Southwest WA',
      uasiZone: 'Southwest Homeland Security Region 4',
      dispatchPhone: '(360) 693-3111',
      adminPhone: '(360) 487-7400',
      website: 'https://cityofvancouver.us/police',
      primaryRadio: 'CRESA 800MHz Dispatch',
      hqAddress: '605 SE 25th Ave, Vancouver, WA 98661',
      notes: 'Southwest WA primary municipal force, East & West Precincts, SWAT.'
    },

    // --- WHATCOM COUNTY AGENCIES ---
    {
      id: 'police-whatcom-sheriff',
      name: "Whatcom County Sheriff's Office",
      category: 'County Sheriff Office',
      city: 'Bellingham',
      jurisdiction: 'Unincorporated Whatcom County',
      county: 'Whatcom County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 676-6711',
      adminPhone: '(360) 778-6600',
      website: 'https://whatcomcounty.us/sheriff',
      primaryRadio: 'Whatcom 800MHz / Border Interop',
      hqAddress: '311 Grand Ave, Bellingham, WA 98225',
      notes: 'Northern border law enforcement, Mount Baker Search & Rescue & Marine Patrol.'
    },
    {
      id: 'police-bellingham-pd',
      name: 'Bellingham Police Department',
      category: 'Municipal Police Dept',
      city: 'Bellingham',
      jurisdiction: 'City of Bellingham',
      county: 'Whatcom County',
      region: 'Puget Sound',
      uasiZone: 'North Sound Homeland Security Region 1',
      dispatchPhone: '(360) 778-8800',
      adminPhone: '(360) 778-8800',
      website: 'https://cob.org/gov/dept/police',
      primaryRadio: 'Whatcom 800MHz',
      hqAddress: '505 Grand Ave, Bellingham, WA 98225',
      notes: 'Whatcom County seat primary police force & Bellingham Bay harbor unit.'
    },

    // --- THURSTON COUNTY AGENCIES ---
    {
      id: 'police-thurston-sheriff',
      name: "Thurston County Sheriff's Office",
      category: 'County Sheriff Office',
      city: 'Olympia',
      jurisdiction: 'Unincorporated Thurston County',
      county: 'Thurston County',
      region: 'Southwest WA',
      uasiZone: 'Capital Homeland Security Region 3',
      dispatchPhone: '(360) 704-2740',
      adminPhone: '(360) 786-5500',
      website: 'https://thurstoncountywa.gov/departments/sheriff',
      primaryRadio: 'TCOMM 800MHz',
      hqAddress: '2000 Lakeridge Dr SW, Olympia, WA 98502',
      notes: 'Capital county sheriff enforcement, K9 unit & regional SWAT.'
    },
    {
      id: 'police-olympia-pd',
      name: 'Olympia Police Department',
      category: 'Municipal Police Dept',
      city: 'Olympia',
      jurisdiction: 'City of Olympia',
      county: 'Thurston County',
      region: 'Southwest WA',
      uasiZone: 'Capital Homeland Security Region 3',
      dispatchPhone: '(360) 704-2740',
      adminPhone: '(360) 753-8300',
      website: 'https://olympiawa.gov/city-services/police-department',
      primaryRadio: 'TCOMM 800MHz',
      hqAddress: '601 4th Ave E, Olympia, WA 98501',
      notes: 'State Capital municipal police department & Capitol campus liaison.'
    },

    // --- KITSAP COUNTY AGENCIES ---
    {
      id: 'police-kitsap-sheriff',
      name: "Kitsap County Sheriff's Office",
      category: 'County Sheriff Office',
      city: 'Port Orchard',
      jurisdiction: 'Unincorporated Kitsap County',
      county: 'Kitsap County',
      region: 'Olympic Peninsula',
      uasiZone: 'Olympic Homeland Security Region 2',
      dispatchPhone: '(360) 307-5800',
      adminPhone: '(360) 337-7101',
      website: 'https://kitsapgov.com/sheriff',
      primaryRadio: 'Kitsap 800MHz',
      hqAddress: '614 Division St, MS-37, Port Orchard, WA 98366',
      notes: 'Naval Base Kitsap civil interop, marine patrol & peninsula law enforcement.'
    },
    {
      id: 'police-bremerton-pd',
      name: 'Bremerton Police Department',
      category: 'Municipal Police Dept',
      city: 'Bremerton',
      jurisdiction: 'City of Bremerton',
      county: 'Kitsap County',
      region: 'Olympic Peninsula',
      uasiZone: 'Olympic Homeland Security Region 2',
      dispatchPhone: '(360) 307-5800',
      adminPhone: '(360) 473-5220',
      website: 'https://bremertonwa.gov/152/Police-Department',
      primaryRadio: 'Kitsap 800MHz',
      hqAddress: '1025 Burwell St, Bremerton, WA 98337',
      notes: 'Kitsap primary city police force & Puget Sound Naval Shipyard security interop.'
    },

    // --- YAKIMA COUNTY AGENCIES ---
    {
      id: 'police-yakima-sheriff',
      name: "Yakima County Sheriff's Office",
      category: 'County Sheriff Office',
      city: 'Yakima',
      jurisdiction: 'Unincorporated Yakima County',
      county: 'Yakima County',
      region: 'Central WA',
      uasiZone: 'Homeland Security Region 8',
      dispatchPhone: '(509) 574-2521',
      adminPhone: '(509) 574-2500',
      website: 'https://yakimacounty.us/234/Sheriff',
      primaryRadio: 'SunComm 800MHz',
      hqAddress: '1822 S 1st St, Yakima, WA 98903',
      notes: 'Yakima Valley agricultural law enforcement, Search & Rescue & ORV patrol.'
    },
    {
      id: 'police-yakima-pd',
      name: 'Yakima Police Department',
      category: 'Municipal Police Dept',
      city: 'Yakima',
      jurisdiction: 'City of Yakima',
      county: 'Yakima County',
      region: 'Central WA',
      uasiZone: 'Homeland Security Region 8',
      dispatchPhone: '(509) 575-6200',
      adminPhone: '(509) 575-6200',
      website: 'https://yakimapolice.org',
      primaryRadio: 'SunComm 800MHz',
      hqAddress: '200 S 3rd St, Yakima, WA 98901',
      notes: 'Yakima Valley primary municipal force, Gang Unit & SWAT.'
    },

    // --- BENTON COUNTY AGENCIES ---
    {
      id: 'police-benton-sheriff',
      name: "Benton County Sheriff's Office",
      category: 'County Sheriff Office',
      city: 'Kennewick',
      jurisdiction: 'Unincorporated Benton County',
      county: 'Benton County',
      region: 'Eastern WA',
      uasiZone: 'Homeland Security Region 8',
      dispatchPhone: '(509) 628-0333',
      adminPhone: '(509) 735-6555',
      website: 'https://co.benton.wa.us/pview.aspx?id=686',
      primaryRadio: 'BCES 800MHz',
      hqAddress: '7122 W Okanogan Pl, Suite A120, Kennewick, WA 99336',
      notes: 'Tri-Cities law enforcement, Hanford Nuclear Site security interop & Metro SWAT.'
    },
    {
      id: 'police-kennewick-pd',
      name: 'Kennewick Police Department',
      category: 'Municipal Police Dept',
      city: 'Kennewick',
      jurisdiction: 'City of Kennewick',
      county: 'Benton County',
      region: 'Eastern WA',
      uasiZone: 'Homeland Security Region 8',
      dispatchPhone: '(509) 628-0333',
      adminPhone: '(509) 585-4208',
      website: 'https://go2kennewick.com/199/Police-Department',
      primaryRadio: 'BCES 800MHz',
      hqAddress: '211 W 6th Ave, Kennewick, WA 99336',
      notes: 'Tri-Cities largest municipal police force & Tri-City Regional SWAT.'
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
    { title: 'WA SEOC Situation Report', url: 'https://experience.arcgis.com/experience/66636c38766c4fb4aca16976d79b0527/page/Home-Page-%2F-Situation-Report', type: 'ArcGIS Dashboard', agency: 'WA EMD / SEOC' },
    { title: 'WA DNR Wildfire Incident Map', url: 'https://experience.arcgis.com/experience/6cdda73cf6c4fb4aca16976d79b0527', type: 'DNR Wildfire GIS', agency: 'WA Dept of Natural Resources' },
    { title: 'Watch Duty Real-Time Wildfire Recon', url: 'https://app.watchduty.org/', type: 'Perimeter & Radio Recon', agency: 'Watch Duty Airborne & Recon' },
    { title: 'PulsePoint Web 911 CAD Dispatch', url: 'https://web.pulsepoint.org/', type: 'Live 911 CAD Stream', agency: 'PulsePoint Emergency CAD' },
    { title: 'EPA AirNow Fire & Smoke Map', url: 'https://fire.airnow.gov/#7.6/47.823/-119.727', type: 'PM2.5 Air Quality Sensors', agency: 'EPA / USFS / Interagency' },
    { title: 'NWCC Northwest Coordination Center', url: 'https://gacc.nifc.gov/nwcc/', type: 'Wildfire SITREP & Large Fires Map', agency: 'NIFC / NWCC Portland' },
    { title: 'USGS PNW Real-Time Earthquake Map', url: 'https://earthquake.usgs.gov/earthquakes/map/?currentFeatureId=uw61947842&extent=44.93369,-125.68359&extent=49.33948,-115.13672', type: 'Pacific Northwest Seismic Net', agency: 'USGS & PNSN Seismic Network' },
    { title: 'WSDOT Real-Time Travel & Pass Cameras', url: 'https://wsdot.com/Travel/Real-time/Map/', type: 'Pass Closures & Mountain Weather', agency: 'WA Dept of Transportation' },
    { title: 'NWS Radar Interactive Weather Stream', url: 'https://radar.weather.gov/', type: 'Doppler Radar & Severe Warnings', agency: 'NOAA / National Weather Service' },
    { title: 'USGS WA Water Gauges & Flood Stages', url: 'https://waterdata.usgs.gov/wa/nwis/rt', type: 'River Level & Streamflow Gauges', agency: 'USGS Water Resources' }
  ];

  const filteredPods = seocPods.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.role.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.phone.includes(searchTerm)
  );

  const hospitalAssets = airAndMedicalAssets.filter(asset => asset.category === 'Hospital');
  const aviationAssets = airAndMedicalAssets.filter(asset => asset.category !== 'Hospital');

  const filteredHospitals = hospitalAssets.filter(asset => {
    const matchesSearch = 
      asset.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.county.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (asset.traumaLevel && asset.traumaLevel.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesRegion = regionFilter === 'ALL' || asset.region === regionFilter;
    return matchesSearch && matchesRegion;
  });

  const filteredAviation = aviationAssets.filter(asset => {
    const matchesSearch = 
      asset.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.county.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesCategory = categoryFilter === 'ALL' || asset.category === categoryFilter;
    const matchesRegion = regionFilter === 'ALL' || asset.region === regionFilter;
    return matchesSearch && matchesCategory && matchesRegion;
  });

  const hospitalsByCounty = filteredHospitals.reduce((acc, asset: MedicalAsset) => {
    const c = asset.county || 'Statewide';
    if (!acc[c]) acc[c] = [];
    acc[c].push(asset);
    return acc;
  }, {} as Record<string, MedicalAsset[]>);

  const sortedHospitalCountyKeys = Object.keys(hospitalsByCounty).sort((a, b) => {
    if (a === 'Statewide') return -1;
    if (b === 'Statewide') return 1;
    return a.localeCompare(b);
  });

  const aviationByCounty = filteredAviation.reduce((acc, asset: MedicalAsset) => {
    const c = asset.county || 'Statewide';
    if (!acc[c]) acc[c] = [];
    acc[c].push(asset);
    return acc;
  }, {} as Record<string, MedicalAsset[]>);

  const sortedAviationCountyKeys = Object.keys(aviationByCounty).sort((a, b) => {
    if (a === 'Statewide') return -1;
    if (b === 'Statewide') return 1;
    return a.localeCompare(b);
  });

  const filteredEoc = eocAssets.filter(asset => {
    const matchesSearch = 
      asset.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.jurisdiction.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.county.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesRegion = regionFilter === 'ALL' || asset.region === regionFilter;
    return matchesSearch && matchesRegion;
  });

  const eocByCounty = filteredEoc.reduce((acc, asset) => {
    const c = asset.county || 'Statewide';
    if (!acc[c]) acc[c] = [];
    acc[c].push(asset);
    return acc;
  }, {} as Record<string, typeof eocAssets>);

  const sortedEocCountyKeys = Object.keys(eocByCounty).sort((a, b) => {
    if (a === 'Statewide') return -1;
    if (b === 'Statewide') return 1;
    return a.localeCompare(b);
  });

  const filteredFire = fireAssets.filter(asset => {
    const matchesSearch = 
      asset.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.city.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.coverageArea.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.county.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.uasiZone.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesRegion = regionFilter === 'ALL' || asset.region === regionFilter;
    return matchesSearch && matchesRegion;
  });

  const fireByCounty = filteredFire.reduce((acc, asset: FireAgencyAsset) => {
    const c = asset.county || 'Statewide';
    if (!acc[c]) acc[c] = [];
    acc[c].push(asset);
    return acc;
  }, {} as Record<string, FireAgencyAsset[]>);

  const sortedFireCountyKeys = Object.keys(fireByCounty).sort((a, b) => {
    if (a === 'Statewide') return -1;
    if (b === 'Statewide') return 1;
    return a.localeCompare(b);
  });

  const filteredPolice = policeAssets.filter(asset => {
    const matchesSearch = 
      asset.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.city.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.jurisdiction.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.county.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.uasiZone.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesRegion = regionFilter === 'ALL' || asset.region === regionFilter;
    return matchesSearch && matchesRegion;
  });

  const policeByCounty = filteredPolice.reduce((acc, asset) => {
    const c = asset.county || 'Statewide';
    if (!acc[c]) acc[c] = [];
    acc[c].push(asset);
    return acc;
  }, {} as Record<string, LawEnforcementAsset[]>);

  const sortedCountyKeys = Object.keys(policeByCounty).sort((a, b) => {
    if (a === 'Statewide') return -1;
    if (b === 'Statewide') return 1;
    return a.localeCompare(b);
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
    <div className="px-4 sm:px-6 pt-1 pb-6 max-w-7xl mx-auto space-y-6 text-[#1a1c1c] dark:text-[#f1f1f1]">
      
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-neutral-300 dark:border-neutral-700 pb-4">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-wider text-slate-900 dark:text-zinc-100 flex items-center gap-2.5">
            <Warehouse size={26} className="text-[#E0A905] shrink-0" aria-hidden="true" />
            <span>Emergency Resource Center &amp; Radio Directory</span>
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            NIMS SEOC PODs, Hospital Trauma Depts, Cascadia EM FCC License (WQZX896), NIFOG & Volunteer Radio Frequencies
          </p>
        </div>
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-3 text-neutral-400" />
          <input
            type="text"
            placeholder="Search across ALL tabs: agencies, cities, counties, frequencies..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-10 py-2 text-sm bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg focus:outline-none transition-colors"
            onFocus={e => (e.target.style.borderColor = 'var(--cem-gold)')}
            onBlur={e => (e.target.style.borderColor = '')}
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-2.5 text-neutral-400 hover:text-neutral-100 text-sm font-black leading-none cursor-pointer"
              title="Clear search"
            >✕</button>
          )}
        </div>
      </div>

      {/* ── CROSS-TAB SEARCH SUMMARY (visible only when searching) ── */}
      {searchTerm.trim() && (() => {
        const q = searchTerm.toLowerCase();
        const seocCount = seocPods.filter(p => p.name.toLowerCase().includes(q) || p.role.toLowerCase().includes(q) || p.phone.includes(searchTerm)).length;
        const hospCount = hospitalAssets.filter(a => a.name.toLowerCase().includes(q) || a.location.toLowerCase().includes(q) || a.county.toLowerCase().includes(q)).length;
        const aviCount = aviationAssets.filter(a => a.name.toLowerCase().includes(q) || a.location.toLowerCase().includes(q) || a.county.toLowerCase().includes(q)).length;
        const fireCount = fireAssets.filter(a => a.name.toLowerCase().includes(q) || a.city.toLowerCase().includes(q) || a.county.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)).length;
        const policeCount = policeAssets.filter(a => a.name.toLowerCase().includes(q) || a.city.toLowerCase().includes(q) || a.county.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)).length;
        const eocCount = eocAssets.filter(a => a.name.toLowerCase().includes(q) || a.jurisdiction.toLowerCase().includes(q) || a.county.toLowerCase().includes(q)).length;
        const commsCount = radioChannels.filter(c => c.channelName.toLowerCase().includes(q) || c.frequency.toLowerCase().includes(q) || c.primaryUsers.toLowerCase().includes(q) || c.callSignHeader.toLowerCase().includes(q)).length;
        const totalCount = seocCount + hospCount + aviCount + fireCount + policeCount + eocCount + commsCount;
        const tabs: Array<{ key: typeof activeTab; label: string; count: number }> = [
          { key: 'seoc', label: 'SEOC', count: seocCount },
          { key: 'hospitals', label: 'Hospitals', count: hospCount },
          { key: 'aviation', label: 'Aviation', count: aviCount },
          { key: 'fire', label: 'Fire/EMS', count: fireCount },
          { key: 'police', label: 'Law Enf.', count: policeCount },
          { key: 'eoc', label: 'EOCs', count: eocCount },
          { key: 'comms', label: 'Comms', count: commsCount },
        ];
        return (
          <div className="rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center gap-3" style={{ background: 'var(--cem-gold-subtle)', borderColor: 'rgba(224,169,5,0.3)' }}>
            <div className="flex items-center gap-2 shrink-0">
              <Search className="w-4 h-4" style={{ color: 'var(--cem-gold)' }} />
              <span className="text-xs font-mono font-black uppercase tracking-widest" style={{ color: 'var(--cem-gold)' }}>
                {totalCount} result{totalCount !== 1 ? 's' : ''} across all directories
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tabs.map(t => (
                <button
                  key={t.key}
                  onClick={() => setActiveTab(t.key)}
                  disabled={t.count === 0}
                  className={`px-2 py-1 rounded text-[10px] font-mono font-black uppercase tracking-wide border transition-all cursor-pointer ${
                    t.count === 0
                      ? 'bg-neutral-900 border-neutral-800 text-neutral-600 cursor-not-allowed'
                      : activeTab === t.key
                        ? 'border-[#e0a905] text-black' 
                        : 'bg-neutral-900 border-neutral-700 text-neutral-300 hover:border-[#e0a905]/60'
                  }`}
                  style={t.count > 0 && activeTab === t.key ? { background: 'var(--cem-gold)' } : {}}
                >
                  {t.label} {t.count > 0 ? `(${t.count})` : '—'}
                </button>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Tabs */}
      <div className="flex border-b border-neutral-300 dark:border-neutral-700 space-x-2 overflow-x-auto pb-1">
        <button
          onClick={() => setActiveTab('seoc')}
          className={`pb-3 text-sm font-semibold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${activeTab === 'seoc' ? 'border-amber-500 text-amber-600 dark:text-amber-400' : 'border-transparent text-neutral-500 hover:text-neutral-800'}`}
        >
          <Building2 className="w-4 h-4 shrink-0" /> SEOC ({seocPods.length})
        </button>
        <button
          onClick={() => setActiveTab('hospitals')}
          className={`pb-3 text-sm font-semibold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${activeTab === 'hospitals' ? 'border-amber-500 text-amber-600 dark:text-amber-400' : 'border-transparent text-neutral-500 hover:text-neutral-800'}`}
        >
          <Building2 className="w-4 h-4 text-amber-500 shrink-0" /> Hospitals ({hospitalAssets.length})
        </button>
        <button
          onClick={() => setActiveTab('aviation')}
          className={`pb-3 text-sm font-semibold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${activeTab === 'aviation' ? 'border-amber-500 text-amber-600 dark:text-amber-400' : 'border-transparent text-neutral-500 hover:text-neutral-800'}`}
        >
          <Plane className="w-4 h-4 text-sky-400 shrink-0" /> Aviation ({aviationAssets.length})
        </button>
        <button
          onClick={() => setActiveTab('fire')}
          className={`pb-3 text-sm font-semibold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${activeTab === 'fire' ? 'border-amber-500 text-amber-600 dark:text-amber-400' : 'border-transparent text-neutral-500 hover:text-neutral-800'}`}
        >
          <Flame className="w-4 h-4 text-red-500 shrink-0" /> Fire & EMS ({fireAssets.length})
        </button>
        <button
          onClick={() => setActiveTab('police')}
          className={`pb-3 text-sm font-semibold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${activeTab === 'police' ? 'border-amber-500 text-amber-600 dark:text-amber-400' : 'border-transparent text-neutral-500 hover:text-neutral-800'}`}
        >
          <Shield className="w-4 h-4 text-blue-500 shrink-0" /> Law Enforcement ({policeAssets.length})
        </button>
        <button
          onClick={() => setActiveTab('eoc')}
          className={`pb-3 text-sm font-semibold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${activeTab === 'eoc' ? 'border-amber-500 text-amber-600 dark:text-amber-400' : 'border-transparent text-neutral-500 hover:text-neutral-800'}`}
        >
          <Landmark className="w-4 h-4 text-emerald-500 shrink-0" /> EOCs ({eocAssets.length})
        </button>
        <button
          onClick={() => setActiveTab('comms')}
          className={`pb-3 text-sm font-semibold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${activeTab === 'comms' ? 'border-amber-500 text-amber-600 dark:text-amber-400' : 'border-transparent text-neutral-500 hover:text-neutral-800'}`}
        >
          <Radio className="w-4 h-4 shrink-0" /> Comms ({radioChannels.length})
        </button>
        <button
          onClick={() => setActiveTab('feeds')}
          className={`pb-3 text-sm font-semibold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${activeTab === 'feeds' ? 'border-amber-500 text-amber-600 dark:text-amber-400' : 'border-transparent text-neutral-500 hover:text-neutral-800'}`}
        >
          <Globe className="w-4 h-4 text-sky-400 shrink-0" /> Feeds ({liveFeeds.length})
        </button>
      </div>

      {/* Tab 1: SEOC PODs (2-Line Collapsible List View) */}
      {activeTab === 'seoc' && (
        <div className="space-y-6">
          <div className="space-y-2">
            {/* Section Group Header */}
            <div className="flex items-center justify-between px-3.5 py-2 bg-neutral-200/70 dark:bg-neutral-800/80 rounded-lg border border-neutral-300 dark:border-neutral-700/80">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                <ShieldAlert className="w-4 h-4 text-amber-500" />
                <span>WA State Emergency Operations Center (SEOC) Functional PODs</span>
              </div>
              <span className="text-[11px] font-mono font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                {filteredPods.length} Functional Desks
              </span>
            </div>

            <div className="space-y-2">
              {filteredPods.map((pod) => {
                const isExpanded = !!expandedSeoc[pod.name];
                return (
                  <div 
                    key={pod.name} 
                    className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden shadow-sm transition-all hover:border-amber-500/40"
                  >
                    {/* 2-Line Row Summary Header (Clickable) */}
                    <button
                      onClick={() => toggleExpandSeoc(pod.name)}
                      className="w-full text-left p-3.5 flex flex-col gap-1.5 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors"
                    >
                      {/* Line 1: POD Name, Role Title, Status Badge */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Building2 className="w-4 h-4 text-amber-500 shrink-0" />
                          <span className="font-bold text-sm text-neutral-900 dark:text-white">
                            {pod.name}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded font-mono bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            {pod.role.split('&')[0]}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                            24/7 ACTIVE
                          </span>
                          <ChevronDown className={`w-4 h-4 text-neutral-400 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-amber-500' : ''}`} />
                        </div>
                      </div>

                      {/* Line 2: Phone | Email | Details Toggle */}
                      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-neutral-600 dark:text-neutral-400 pt-0.5 border-t border-neutral-100 dark:border-neutral-800/60 font-mono">
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200 font-semibold">
                            <Phone className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span>Phone: {pod.phone}</span>
                          </span>
                          <span className="text-neutral-300 dark:text-neutral-700">•</span>
                          <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                            <Building2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{pod.email}</span>
                          </span>
                        </div>

                        <span className="text-amber-500 hover:text-amber-600 font-sans font-semibold text-xs flex items-center gap-1">
                          {isExpanded ? 'Hide Details' : 'Details'}
                        </span>
                      </div>
                    </button>

                    {/* Expanded Details Drawer */}
                    {isExpanded && (
                      <div className="p-4 bg-neutral-50/80 dark:bg-neutral-950/60 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
                          <div className="p-2.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                            <span className="text-neutral-500 font-sans block text-[11px]">Primary Duty Line:</span>
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-amber-600 dark:text-amber-400">{pod.phone}</span>
                              <button 
                                onClick={() => copyToClipboard(pod.phone)}
                                className="p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded text-neutral-400 hover:text-neutral-200"
                                title="Copy Duty Phone"
                              >
                                {copiedText === pod.phone ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </div>

                          <div className="p-2.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                            <span className="text-neutral-500 font-sans block text-[11px]">Official Contact Email:</span>
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-neutral-800 dark:text-neutral-200">{pod.email}</span>
                              <button 
                                onClick={() => copyToClipboard(pod.email)}
                                className="p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded text-neutral-400 hover:text-neutral-200"
                                title="Copy Email"
                              >
                                {copiedText === pod.email ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-neutral-600 dark:text-neutral-400 pt-1 border-t border-neutral-200 dark:border-neutral-800">
                          <span className="font-semibold text-neutral-900 dark:text-white">Functional Operational Role:</span> {pod.role}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Hospitals (Compact List View grouped by County) */}
      {activeTab === 'hospitals' && (
        <div className="space-y-6">
          <div className="p-4 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-neutral-600 dark:text-neutral-400">
              <Filter className="w-4 h-4 text-amber-500" />
              <span>Filter Regional Hospitals:</span>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <label className="text-xs text-neutral-500 font-medium">Region:</label>
              <select
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-neutral-900 dark:text-neutral-100 w-full sm:w-auto"
              >
                <option value="ALL">All WA Regions ({hospitalAssets.length})</option>
                <option value="Puget Sound">Puget Sound / Seattle Metro</option>
                <option value="Olympic Peninsula">Olympic Peninsula & Kitsap</option>
                <option value="Southwest WA">Southwest WA / Capital</option>
                <option value="Central WA">Central Washington</option>
                <option value="Eastern WA">Eastern Washington</option>
                <option value="Statewide">Statewide Deployable</option>
              </select>
            </div>
          </div>

          {/* Grouped Accordion List View by County */}
          <div className="space-y-6">
            {sortedHospitalCountyKeys.map((countyName) => {
              const countyAssets = hospitalsByCounty[countyName];
              return (
                <div key={countyName} className="space-y-2">
                  <div className="flex items-center justify-between px-3.5 py-2 bg-neutral-200/70 dark:bg-neutral-800/80 rounded-lg border border-neutral-300 dark:border-neutral-700/80">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                      <Building2 className="w-4 h-4 text-amber-500" />
                      <span>{countyName === 'Statewide' ? 'Statewide Medical Centers' : countyName}</span>
                    </div>
                    <span className="text-[11px] font-mono font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                      {countyAssets.length} {countyAssets.length === 1 ? 'Hospital' : 'Hospitals'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {countyAssets.map((asset) => {
                      const isExpanded = !!expandedHospitals[asset.id];
                      return (
                        <div 
                          key={asset.id} 
                          className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden shadow-sm transition-all hover:border-amber-500/40"
                        >
                          {/* 2-Line Row Summary Header (Clickable) */}
                          <button
                            onClick={() => toggleExpandHospitals(asset.id)}
                            className="w-full text-left p-3.5 flex flex-col gap-1.5 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors"
                          >
                            {/* Line 1: Hospital Name, Trauma Level, Location */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Building2 className="w-4 h-4 text-amber-500 shrink-0" />
                                <span className="font-bold text-sm text-neutral-900 dark:text-white">
                                  {asset.name}
                                </span>
                                {asset.traumaLevel && (
                                  <span className="text-xs px-2 py-0.5 rounded-md font-mono bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                    {asset.traumaLevel}
                                  </span>
                                )}
                                <span className="text-xs text-neutral-500 font-medium">
                                  📍 {asset.location}
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                                  24/7 ED ACTIVE
                                </span>
                                <ChevronDown className={`w-4 h-4 text-neutral-400 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-amber-500' : ''}`} />
                              </div>
                            </div>

                            {/* Line 2: ED Phone | Transfer Line | HEAR Radio | Details Toggle */}
                            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-neutral-600 dark:text-neutral-400 pt-0.5 border-t border-neutral-100 dark:border-neutral-800/60 font-mono">
                              <div className="flex items-center gap-3 flex-wrap">
                                <span className="flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200 font-semibold">
                                  <Phone className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                  <span>24/7 ED: {asset.edPhone}</span>
                                </span>
                                <span className="text-neutral-300 dark:text-neutral-700">•</span>
                                {asset.radioFreq && (
                                  <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                                    <Radio className="w-3.5 h-3.5 shrink-0" />
                                    <span>{asset.radioFreq}</span>
                                  </span>
                                )}
                              </div>

                              <span className="text-amber-500 hover:text-amber-600 font-sans font-semibold text-xs flex items-center gap-1">
                                {isExpanded ? 'Hide Details' : 'Details & Maps'}
                              </span>
                            </div>
                          </button>

                          {/* On-Click Expanded Details Drawer */}
                          {isExpanded && (
                            <div className="p-4 bg-neutral-50/80 dark:bg-neutral-950/60 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 font-mono text-xs">
                                <div className="p-2.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                                  <span className="text-neutral-500 font-sans block text-[11px]">Emergency Dept (ED 24/7):</span>
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-amber-600 dark:text-amber-400">{asset.edPhone}</span>
                                    <button 
                                      onClick={() => copyToClipboard(asset.edPhone)}
                                      className="p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded text-neutral-400 hover:text-neutral-200"
                                      title="Copy ED Phone"
                                    >
                                      {copiedText === asset.edPhone ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                                    </button>
                                  </div>
                                </div>

                                <div className="p-2.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                                  <span className="text-neutral-500 font-sans block text-[11px]">Transfer / Ops Desk:</span>
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-neutral-800 dark:text-neutral-200">{asset.transferPhone}</span>
                                    <button 
                                      onClick={() => copyToClipboard(asset.transferPhone)}
                                      className="p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded text-neutral-400 hover:text-neutral-200"
                                      title="Copy Transfer Phone"
                                    >
                                      {copiedText === asset.transferPhone ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                                    </button>
                                  </div>
                                </div>

                                <div className="p-2.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                                  <span className="text-neutral-500 font-sans block text-[11px]">HEAR / Radio Frequency:</span>
                                  <span className="font-bold text-emerald-600 dark:text-emerald-400">{asset.radioFreq || 'HEAR 155.340 MHz'}</span>
                                </div>
                              </div>

                              <div className="text-xs space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-semibold text-neutral-900 dark:text-white">Facility Address:</span>
                                  <a 
                                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(asset.address)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1 font-mono font-medium"
                                  >
                                    <span>{asset.address}</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </div>

                                <p className="text-neutral-600 dark:text-neutral-400">
                                  <span className="font-semibold text-neutral-900 dark:text-white">NIMS Operational Profile:</span> {asset.notes}
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 3: Aviation (Compact List View grouped by County) */}
      {activeTab === 'aviation' && (
        <div className="space-y-6">
          <div className="p-4 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-neutral-600 dark:text-neutral-400">
              <Filter className="w-4 h-4 text-sky-400" />
              <span>Filter Aviation Assets:</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <div className="flex items-center gap-2">
                <label className="text-xs text-neutral-500 font-medium">Category:</label>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-neutral-900 dark:text-neutral-100"
                >
                  <option value="ALL">All Air Categories ({aviationAssets.length})</option>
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

          {/* Grouped Accordion List View by County */}
          <div className="space-y-6">
            {sortedAviationCountyKeys.map((countyName) => {
              const countyAssets = aviationByCounty[countyName];
              return (
                <div key={countyName} className="space-y-2">
                  <div className="flex items-center justify-between px-3.5 py-2 bg-neutral-200/70 dark:bg-neutral-800/80 rounded-lg border border-neutral-300 dark:border-neutral-700/80">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                      <Plane className="w-4 h-4 text-sky-400" />
                      <span>{countyName === 'Statewide' ? 'Statewide Aviation Fleet & Air Support' : countyName}</span>
                    </div>
                    <span className="text-[11px] font-mono font-extrabold px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/30">
                      {countyAssets.length} {countyAssets.length === 1 ? 'Asset' : 'Assets'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {countyAssets.map((asset) => {
                      const isExpanded = !!expandedAviation[asset.id];
                      return (
                        <div 
                          key={asset.id} 
                          className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden shadow-sm transition-all hover:border-sky-400/40"
                        >
                          {/* 2-Line Row Summary Header (Clickable) */}
                          <button
                            onClick={() => toggleExpandAviation(asset.id)}
                            className="w-full text-left p-3.5 flex flex-col gap-1.5 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors"
                          >
                            {/* Line 1: Asset Name, Category, Location */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Plane className="w-4 h-4 text-sky-400 shrink-0" />
                                <span className="font-bold text-sm text-neutral-900 dark:text-white">
                                  {asset.name}
                                </span>
                                <span className="text-xs px-2 py-0.5 rounded-md font-mono bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                                  {asset.category}
                                </span>
                                <span className="text-xs text-neutral-500 font-medium">
                                  📍 {asset.location}
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <ChevronDown className={`w-4 h-4 text-neutral-400 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-sky-400' : ''}`} />
                              </div>
                            </div>

                            {/* Line 2: Dispatch Phone | Radio Freq | Details Toggle */}
                            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-neutral-600 dark:text-neutral-400 pt-0.5 border-t border-neutral-100 dark:border-neutral-800/60 font-mono">
                              <div className="flex items-center gap-3 flex-wrap">
                                <span className="flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200 font-semibold">
                                  <Phone className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                  <span>Dispatch: {asset.edPhone}</span>
                                </span>
                                <span className="text-neutral-300 dark:text-neutral-700">•</span>
                                {asset.radioFreq && (
                                  <span className="flex items-center gap-1 text-sky-400 font-semibold">
                                    <Radio className="w-3.5 h-3.5 shrink-0" />
                                    <span>{asset.radioFreq}</span>
                                  </span>
                                )}
                              </div>

                              <span className="text-sky-400 hover:text-sky-500 font-sans font-semibold text-xs flex items-center gap-1">
                                {isExpanded ? 'Hide Details' : 'Details & Maps'}
                              </span>
                            </div>
                          </button>

                          {/* On-Click Expanded Details Drawer */}
                          {isExpanded && (
                            <div className="p-4 bg-neutral-50/80 dark:bg-neutral-950/60 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 font-mono text-xs">
                                <div className="p-2.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                                  <span className="text-neutral-500 font-sans block text-[11px]">Flight Dispatch Line:</span>
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-sky-400">{asset.edPhone}</span>
                                    <button 
                                      onClick={() => copyToClipboard(asset.edPhone)}
                                      className="p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded text-neutral-400 hover:text-neutral-200"
                                      title="Copy Dispatch Phone"
                                    >
                                      {copiedText === asset.edPhone ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                                    </button>
                                  </div>
                                </div>

                                <div className="p-2.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                                  <span className="text-neutral-500 font-sans block text-[11px]">Operations Hangar Desk:</span>
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-neutral-800 dark:text-neutral-200">{asset.transferPhone}</span>
                                    <button 
                                      onClick={() => copyToClipboard(asset.transferPhone)}
                                      className="p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded text-neutral-400 hover:text-neutral-200"
                                      title="Copy Transfer Phone"
                                    >
                                      {copiedText === asset.transferPhone ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                                    </button>
                                  </div>
                                </div>

                                <div className="p-2.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                                  <span className="text-neutral-500 font-sans block text-[11px]">Aviation / SatComm Freq:</span>
                                  <span className="font-bold text-sky-400">{asset.radioFreq || '123.025 MHz / VHF Air Guard'}</span>
                                </div>
                              </div>

                              <div className="text-xs space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-semibold text-neutral-900 dark:text-white">Base / Hangar Address:</span>
                                  <a 
                                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(asset.address)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-sky-400 hover:underline inline-flex items-center gap-1 font-mono font-medium"
                                  >
                                    <span>{asset.address}</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </div>

                                <p className="text-neutral-600 dark:text-neutral-400">
                                  <span className="font-semibold text-neutral-900 dark:text-white">Fleet Capability:</span> {asset.notes}
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 4: Fire & EMS (Compact List View grouped by County) */}
      {activeTab === 'fire' && (
        <div className="space-y-6">
          <div className="p-4 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-neutral-600 dark:text-neutral-400">
              <Filter className="w-4 h-4 text-red-500" />
              <span>Filter Fire & EMS Agencies:</span>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <label className="text-xs text-neutral-500 font-medium">Region:</label>
              <select
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-neutral-900 dark:text-neutral-100 w-full sm:w-auto"
              >
                <option value="ALL">All WA Regions ({fireAssets.length})</option>
                <option value="Puget Sound">Puget Sound / Seattle Metro</option>
                <option value="Olympic Peninsula">Olympic Peninsula & Kitsap</option>
                <option value="Southwest WA">Southwest WA / Capital</option>
                <option value="Central WA">Central Washington</option>
                <option value="Eastern WA">Eastern Washington</option>
                <option value="Statewide">Statewide Deployable</option>
              </select>
            </div>
          </div>

          {/* Grouped Accordion List View by County */}
          <div className="space-y-6">
            {sortedFireCountyKeys.map((countyName) => {
              const countyAssets = fireByCounty[countyName];
              return (
                <div key={countyName} className="space-y-2">
                  <div className="flex items-center justify-between px-3.5 py-2 bg-neutral-200/70 dark:bg-neutral-800/80 rounded-lg border border-neutral-300 dark:border-neutral-700/80">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                      <Flame className="w-4 h-4 text-red-500" />
                      <span>{countyName === 'Statewide' ? 'Statewide DNR & Wildfire Divisions' : countyName}</span>
                    </div>
                    <span className="text-[11px] font-mono font-extrabold px-2.5 py-0.5 rounded-full bg-red-500/10 text-red-500 border border-red-500/20">
                      {countyAssets.length} {countyAssets.length === 1 ? 'Agency' : 'Agencies'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {countyAssets.map((asset) => {
                      const isExpanded = !!expandedFire[asset.id];
                      return (
                        <div 
                          key={asset.id} 
                          className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden shadow-sm transition-all hover:border-red-500/40"
                        >
                          {/* 2-Line Row Summary Header (Clickable) */}
                          <button
                            onClick={() => toggleExpandFire(asset.id)}
                            className="w-full text-left p-3.5 flex flex-col gap-1.5 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors"
                          >
                            {/* Line 1: Agency Name, City, County, Kind, UASI Zone */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Flame className="w-4 h-4 text-red-500 shrink-0" />
                                <span className="font-bold text-sm text-neutral-900 dark:text-white">
                                  {asset.name}
                                </span>
                                <span className="text-xs px-2 py-0.5 rounded-md font-mono bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800">
                                  {asset.category}
                                </span>
                                <span className="text-xs text-neutral-500 font-medium">
                                  📍 {asset.city || asset.county}, WA
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
                                  {asset.uasiZone || 'Region 6'}
                                </span>
                                <ChevronDown className={`w-4 h-4 text-neutral-400 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-red-500' : ''}`} />
                              </div>
                            </div>

                            {/* Line 2: 24/7 Dispatch Phone | Radio Freq | Website Link | Details Toggle */}
                            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-neutral-600 dark:text-neutral-400 pt-0.5 border-t border-neutral-100 dark:border-neutral-800/60 font-mono">
                              <div className="flex items-center gap-3 flex-wrap">
                                <span className="flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200 font-semibold">
                                  <Phone className="w-3.5 h-3.5 text-red-500 shrink-0" />
                                  <span>24/7 Dispatch: {asset.dispatchPhone}</span>
                                </span>
                                <span className="text-neutral-300 dark:text-neutral-700">•</span>
                                <span className="flex items-center gap-1 text-red-600 dark:text-red-400 font-semibold">
                                  <Radio className="w-3.5 h-3.5 shrink-0" />
                                  <span>{asset.primaryRadio}</span>
                                </span>
                              </div>

                              <div className="flex items-center gap-3">
                                {asset.website && (
                                  <a
                                    href={asset.website}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="text-red-500 hover:underline flex items-center gap-1 font-sans text-xs font-semibold"
                                  >
                                    <span>Web Portal</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                                <span className="text-red-500 hover:text-red-600 font-sans font-semibold text-xs flex items-center gap-1">
                                  {isExpanded ? 'Hide Details' : 'Details & Maps'}
                                </span>
                              </div>
                            </div>
                          </button>

                          {/* On-Click Expanded Details Drawer */}
                          {isExpanded && (
                            <div className="p-4 bg-neutral-50/80 dark:bg-neutral-950/60 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 font-mono text-xs">
                                <div className="p-2.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                                  <span className="text-neutral-500 font-sans block text-[11px]">Dispatch Line (24/7):</span>
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-red-600 dark:text-red-400">{asset.dispatchPhone}</span>
                                    <button 
                                      onClick={() => copyToClipboard(asset.dispatchPhone)}
                                      className="p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded text-neutral-400 hover:text-neutral-200"
                                      title="Copy Dispatch Phone"
                                    >
                                      {copiedText === asset.dispatchPhone ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                                    </button>
                                  </div>
                                </div>

                                {asset.adminPhone && (
                                  <div className="p-2.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                                    <span className="text-neutral-500 font-sans block text-[11px]">Admin Office Line:</span>
                                    <div className="flex items-center justify-between">
                                      <span className="font-bold text-neutral-800 dark:text-neutral-200">{asset.adminPhone}</span>
                                      <button 
                                        onClick={() => copyToClipboard(asset.adminPhone!)}
                                        className="p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded text-neutral-400 hover:text-neutral-200"
                                        title="Copy Admin Phone"
                                      >
                                        {copiedText === asset.adminPhone ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                                      </button>
                                    </div>
                                  </div>
                                )}

                                <div className="p-2.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                                  <span className="text-neutral-500 font-sans block text-[11px]">Coverage & Stations:</span>
                                  <span className="font-bold text-neutral-800 dark:text-neutral-200">{asset.stations} ({asset.coverageArea})</span>
                                </div>
                              </div>

                              <div className="text-xs space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-semibold text-neutral-900 dark:text-white">HQ Address:</span>
                                  <a 
                                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(asset.hqAddress)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-red-500 hover:underline inline-flex items-center gap-1 font-mono font-medium"
                                  >
                                    <span>{asset.hqAddress}</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </div>

                                <p className="text-neutral-600 dark:text-neutral-400">
                                  <span className="font-semibold text-neutral-900 dark:text-white">Operational Profile:</span> {asset.notes}
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 5: Law Enforcement (Compact List View grouped by County) */}
      {activeTab === 'police' && (
        <div className="space-y-6">
          <div className="p-4 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-neutral-600 dark:text-neutral-400">
              <Filter className="w-4 h-4 text-blue-500" />
              <span>Filter Law Enforcement:</span>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <label className="text-xs text-neutral-500 font-medium">Region:</label>
              <select
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-neutral-900 dark:text-neutral-100 w-full sm:w-auto"
              >
                <option value="ALL">All WA Regions ({policeAssets.length})</option>
                <option value="Puget Sound">Puget Sound / Seattle Metro</option>
                <option value="Olympic Peninsula">Olympic Peninsula & Kitsap</option>
                <option value="Southwest WA">Southwest WA / Capital</option>
                <option value="Central WA">Central Washington</option>
                <option value="Eastern WA">Eastern Washington</option>
                <option value="Statewide">Statewide Deployable</option>
              </select>
            </div>
          </div>

          {/* Grouped Accordion List View by County */}
          <div className="space-y-6">
            {sortedCountyKeys.map((countyName) => {
              const countyAssets = policeByCounty[countyName];
              return (
                <div key={countyName} className="space-y-2">
                  <div className="flex items-center justify-between px-3.5 py-2 bg-neutral-200/70 dark:bg-neutral-800/80 rounded-lg border border-neutral-300 dark:border-neutral-700/80">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                      <Shield className="w-4 h-4 text-blue-500" />
                      <span>{countyName === 'Statewide' ? 'Statewide Agencies & WSP Districts' : countyName}</span>
                    </div>
                    <span className="text-[11px] font-mono font-extrabold px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-500 border border-blue-500/20">
                      {countyAssets.length} {countyAssets.length === 1 ? 'Agency' : 'Agencies'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {countyAssets.map((asset) => {
                      const isExpanded = !!expandedPolice[asset.id];
                      return (
                        <div 
                          key={asset.id} 
                          className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden shadow-sm transition-all hover:border-blue-500/40"
                        >
                          {/* 2-Line Row Summary Header (Clickable) */}
                          <button
                            onClick={() => toggleExpandPolice(asset.id)}
                            className="w-full text-left p-3.5 flex flex-col gap-1.5 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors"
                          >
                            {/* Line 1: Agency Name, City, County, Kind, UASI Zone */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Shield className="w-4 h-4 text-blue-500 shrink-0" />
                                <span className="font-bold text-sm text-neutral-900 dark:text-white">
                                  {asset.name}
                                </span>
                                <span className="text-xs px-2 py-0.5 rounded-md font-mono bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                  {asset.category}
                                </span>
                                <span className="text-xs text-neutral-500 font-medium">
                                  📍 {asset.city || asset.jurisdiction}, WA
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
                                  {asset.uasiZone || 'Region 6'}
                                </span>
                                <ChevronDown className={`w-4 h-4 text-neutral-400 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-blue-500' : ''}`} />
                              </div>
                            </div>

                            {/* Line 2: 24/7 Dispatch Phone | Radio Freq | Website Link | Details Toggle */}
                            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-neutral-600 dark:text-neutral-400 pt-0.5 border-t border-neutral-100 dark:border-neutral-800/60 font-mono">
                              <div className="flex items-center gap-3 flex-wrap">
                                <span className="flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200 font-semibold">
                                  <Phone className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                                  <span>24/7 Dispatch: {asset.dispatchPhone}</span>
                                </span>
                                <span className="text-neutral-300 dark:text-neutral-700">•</span>
                                <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold">
                                  <Radio className="w-3.5 h-3.5 shrink-0" />
                                  <span>{asset.primaryRadio}</span>
                                </span>
                              </div>

                              <div className="flex items-center gap-3">
                                {asset.website && (
                                  <a
                                    href={asset.website}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="text-blue-500 hover:underline flex items-center gap-1 font-sans text-xs font-semibold"
                                  >
                                    <span>Web Portal</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                                <span className="text-blue-500 hover:text-blue-600 font-sans font-semibold text-xs flex items-center gap-1">
                                  {isExpanded ? 'Hide Details' : 'Details & Maps'}
                                </span>
                              </div>
                            </div>
                          </button>

                          {/* On-Click Expanded Details Drawer */}
                          {isExpanded && (
                            <div className="p-4 bg-neutral-50/80 dark:bg-neutral-950/60 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 font-mono text-xs">
                                <div className="p-2.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                                  <span className="text-neutral-500 font-sans block text-[11px]">Dispatch Line (24/7):</span>
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-blue-600 dark:text-blue-400">{asset.dispatchPhone}</span>
                                    <button 
                                      onClick={() => copyToClipboard(asset.dispatchPhone)}
                                      className="p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded text-neutral-400 hover:text-neutral-200"
                                      title="Copy Dispatch Phone"
                                    >
                                      {copiedText === asset.dispatchPhone ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                                    </button>
                                  </div>
                                </div>

                                {asset.adminPhone && (
                                  <div className="p-2.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                                    <span className="text-neutral-500 font-sans block text-[11px]">Admin Office Line:</span>
                                    <div className="flex items-center justify-between">
                                      <span className="font-bold text-neutral-800 dark:text-neutral-200">{asset.adminPhone}</span>
                                      <button 
                                        onClick={() => copyToClipboard(asset.adminPhone!)}
                                        className="p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded text-neutral-400 hover:text-neutral-200"
                                        title="Copy Admin Phone"
                                      >
                                        {copiedText === asset.adminPhone ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                                      </button>
                                    </div>
                                  </div>
                                )}

                                <div className="p-2.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                                  <span className="text-neutral-500 font-sans block text-[11px]">Primary Radio Interop:</span>
                                  <span className="font-bold text-blue-600 dark:text-blue-400">{asset.primaryRadio}</span>
                                </div>
                              </div>

                              <div className="text-xs space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-semibold text-neutral-900 dark:text-white">HQ Address:</span>
                                  <a 
                                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(asset.hqAddress)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-blue-500 hover:underline inline-flex items-center gap-1 font-mono font-medium"
                                  >
                                    <span>{asset.hqAddress}</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </div>

                                <p className="text-neutral-600 dark:text-neutral-400">
                                  <span className="font-semibold text-neutral-900 dark:text-white">Operational Profile:</span> {asset.notes}
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 6: EOCs (Compact List View grouped by County) */}
      {activeTab === 'eoc' && (
        <div className="space-y-6">
          <div className="p-4 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-neutral-600 dark:text-neutral-400">
              <Filter className="w-4 h-4 text-emerald-500" />
              <span>Filter EOC Facilities:</span>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <label className="text-xs text-neutral-500 font-medium">Region:</label>
              <select
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-neutral-900 dark:text-neutral-100 w-full sm:w-auto"
              >
                <option value="ALL">All WA Regions ({eocAssets.length})</option>
                <option value="Puget Sound">Puget Sound / Seattle Metro</option>
                <option value="Olympic Peninsula">Olympic Peninsula & Kitsap</option>
                <option value="Southwest WA">Southwest WA / Capital</option>
                <option value="Central WA">Central Washington</option>
                <option value="Eastern WA">Eastern Washington</option>
                <option value="Statewide">Statewide Deployable</option>
              </select>
            </div>
          </div>

          {/* Grouped Accordion List View by County */}
          <div className="space-y-6">
            {sortedEocCountyKeys.map((countyName) => {
              const countyAssets = eocByCounty[countyName];
              return (
                <div key={countyName} className="space-y-2">
                  <div className="flex items-center justify-between px-3.5 py-2 bg-neutral-200/70 dark:bg-neutral-800/80 rounded-lg border border-neutral-300 dark:border-neutral-700/80">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                      <Landmark className="w-4 h-4 text-emerald-500" />
                      <span>{countyName === 'Statewide' ? 'State & Federal EOC Facilities' : countyName}</span>
                    </div>
                    <span className="text-[11px] font-mono font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                      {countyAssets.length} {countyAssets.length === 1 ? 'EOC' : 'EOCs'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {countyAssets.map((asset) => {
                      const isExpanded = !!expandedEoc[asset.id];
                      return (
                        <div 
                          key={asset.id} 
                          className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden shadow-sm transition-all hover:border-emerald-500/40"
                        >
                          {/* 2-Line Row Summary Header (Clickable) */}
                          <button
                            onClick={() => toggleExpandEoc(asset.id)}
                            className="w-full text-left p-3.5 flex flex-col gap-1.5 hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors"
                          >
                            {/* Line 1: EOC Name, Category, Jurisdiction */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Landmark className="w-4 h-4 text-emerald-500 shrink-0" />
                                <span className="font-bold text-sm text-neutral-900 dark:text-white">
                                  {asset.name}
                                </span>
                                <span className="text-xs px-2 py-0.5 rounded-md font-mono bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                  {asset.category}
                                </span>
                                <span className="text-xs text-neutral-500 font-medium">
                                  📍 {asset.jurisdiction}
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <ChevronDown className={`w-4 h-4 text-neutral-400 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-emerald-500' : ''}`} />
                              </div>
                            </div>

                            {/* Line 2: 24/7 Duty Phone | Radio Net | Details Toggle */}
                            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-neutral-600 dark:text-neutral-400 pt-0.5 border-t border-neutral-100 dark:border-neutral-800/60 font-mono">
                              <div className="flex items-center gap-3 flex-wrap">
                                <span className="flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200 font-semibold">
                                  <Phone className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                  <span>24/7 Duty: {asset.phone24h}</span>
                                </span>
                                <span className="text-neutral-300 dark:text-neutral-700">•</span>
                                <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                                  <Radio className="w-3.5 h-3.5 shrink-0" />
                                  <span>{asset.primaryRadio}</span>
                                </span>
                              </div>

                              <span className="text-emerald-500 hover:text-emerald-600 font-sans font-semibold text-xs flex items-center gap-1">
                                {isExpanded ? 'Hide Details' : 'Details & Maps'}
                              </span>
                            </div>
                          </button>

                          {/* On-Click Expanded Details Drawer */}
                          {isExpanded && (
                            <div className="p-4 bg-neutral-50/80 dark:bg-neutral-950/60 border-t border-neutral-200 dark:border-neutral-800 space-y-3">
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 font-mono text-xs">
                                <div className="p-2.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                                  <span className="text-neutral-500 font-sans block text-[11px]">24/7 EOC Duty Line:</span>
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-emerald-600 dark:text-emerald-400">{asset.phone24h}</span>
                                    <button 
                                      onClick={() => copyToClipboard(asset.phone24h)}
                                      className="p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded text-neutral-400 hover:text-neutral-200"
                                      title="Copy Duty Phone"
                                    >
                                      {copiedText === asset.phone24h ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                                    </button>
                                  </div>
                                </div>

                                <div className="p-2.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                                  <span className="text-neutral-500 font-sans block text-[11px]">Alternate Line:</span>
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-neutral-800 dark:text-neutral-200">{asset.altPhone}</span>
                                    <button 
                                      onClick={() => copyToClipboard(asset.altPhone)}
                                      className="p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded text-neutral-400 hover:text-neutral-200"
                                      title="Copy Alt Phone"
                                    >
                                      {copiedText === asset.altPhone ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                                    </button>
                                  </div>
                                </div>

                                <div className="p-2.5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-1">
                                  <span className="text-neutral-500 font-sans block text-[11px]">Primary Radio Interop:</span>
                                  <span className="font-bold text-emerald-600 dark:text-emerald-400">{asset.primaryRadio}</span>
                                </div>
                              </div>

                              <div className="text-xs space-y-2 pt-2 border-t border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-semibold text-neutral-900 dark:text-white">Physical Address:</span>
                                  <a 
                                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(asset.address)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-emerald-500 hover:underline inline-flex items-center gap-1 font-mono font-medium"
                                  >
                                    <span>{asset.address}</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </div>

                                <p className="text-neutral-600 dark:text-neutral-400">
                                  <span className="font-semibold text-neutral-900 dark:text-white">Emergency Operations Profile:</span> {asset.notes}
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 7: FCC License (WQZX896) & NIFOG Radio Directory */}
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
        </div>
      )}

      {/* Tab 8: Live Incident Feeds & External Dashboards */}
      {activeTab === 'feeds' && (
        <div className="space-y-6">
          <div className="p-4 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                <Globe className="w-5 h-5 text-sky-400" />
                Live WA & Interagency Incident Feeds & Dashboards
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Official real-time situational awareness feeds, GIS mapping portals, CAD dispatch streams, and environmental sensor networks.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {liveFeeds.map((feed, idx) => (
              <a 
                key={idx} 
                href={feed.url} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="p-5 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl hover:border-amber-500 transition-all shadow-sm flex flex-col justify-between group space-y-3"
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-sm text-neutral-900 dark:text-white group-hover:text-amber-500 transition-colors flex items-center gap-1.5">
                      {feed.title}
                    </h3>
                    <ExternalLink className="w-4 h-4 text-neutral-400 group-hover:text-amber-500 shrink-0" />
                  </div>
                  <span className="inline-block text-xs font-semibold text-amber-500">
                    {feed.type}
                  </span>
                </div>

                <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between text-xs text-neutral-500 font-mono">
                  <span>Source Agency:</span>
                  <span className="font-semibold text-neutral-700 dark:text-neutral-300">{feed.agency}</span>
                </div>
              </a>
            ))}
          </div>
        </div>
      )}

    </div>
  );
};
