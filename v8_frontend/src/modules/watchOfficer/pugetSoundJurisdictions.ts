import { extractSubjectJurisdiction } from './ics201ReportModel';

export type PugetSoundJurisdictionGroupId =
  | 'TRIBAL_NATIONS'
  | 'PUGET_SOUND_CITIES'
  | 'PUGET_SOUND_COUNTIES';

export interface PugetSoundJurisdiction {
  id: string;
  name: string;
  /** Standardized ALL CAPS jurisdiction label for pipe-delimited email subject lines */
  subjectLabel: string;
  group: PugetSoundJurisdictionGroupId;
  county: string;
  forecastQuery: string;
  lat: number;
  lon: number;
  aliases?: ReadonlyArray<string>;
}

export interface PugetSoundJurisdictionGroup {
  id: PugetSoundJurisdictionGroupId;
  label: string;
  items: ReadonlyArray<PugetSoundJurisdiction>;
}

const TRIBAL_NATIONS: ReadonlyArray<PugetSoundJurisdiction> = [
  {
    id: 'tribe-jamestown-sklallam',
    name: "Jamestown S'Klallam Tribe",
    subjectLabel: "JAMESTOWN S'KLALLAM TRIBE",
    group: 'TRIBAL_NATIONS',
    county: 'Clallam County',
    forecastQuery: 'Sequim, WA',
    lat: 48.0218,
    lon: -123.0032,
    aliases: ['jamestown sklallam', "jamestown s'klallam"],
  },
  {
    id: 'tribe-lower-elwha',
    name: 'Lower Elwha Klallam Tribe',
    subjectLabel: 'LOWER ELWHA KLALLAM TRIBE',
    group: 'TRIBAL_NATIONS',
    county: 'Clallam County',
    forecastQuery: 'Port Angeles, WA',
    lat: 48.1448,
    lon: -123.5535,
    aliases: ['lower elwha', 'elwha klallam'],
  },
  {
    id: 'tribe-lummi',
    name: 'Lummi Nation',
    subjectLabel: 'LUMMI NATION',
    group: 'TRIBAL_NATIONS',
    county: 'Whatcom County',
    forecastQuery: 'Bellingham, WA',
    lat: 48.7712,
    lon: -122.651,
    aliases: ['lummi', 'lummi indian nation'],
  },
  {
    id: 'tribe-muckleshoot',
    name: 'Muckleshoot Indian Tribe',
    subjectLabel: 'MUCKLESHOOT INDIAN TRIBE',
    group: 'TRIBAL_NATIONS',
    county: 'King County',
    forecastQuery: 'Auburn, WA',
    lat: 47.2747,
    lon: -122.1507,
    aliases: ['muckleshoot', 'muckleshoot tribe', 'muckleshoot reservation'],
  },
  {
    id: 'tribe-nisqually',
    name: 'Nisqually Indian Tribe',
    subjectLabel: 'NISQUALLY INDIAN TRIBE',
    group: 'TRIBAL_NATIONS',
    county: 'Thurston County',
    forecastQuery: 'Olympia, WA',
    lat: 47.0226,
    lon: -122.7107,
    aliases: ['nisqually', 'nisqually tribe'],
  },
  {
    id: 'tribe-nooksack',
    name: 'Nooksack Indian Tribe',
    subjectLabel: 'NOOKSACK INDIAN TRIBE',
    group: 'TRIBAL_NATIONS',
    county: 'Whatcom County',
    forecastQuery: 'Bellingham, WA',
    lat: 48.8262,
    lon: -122.2121,
    aliases: ['nooksack', 'nooksack tribe'],
  },
  {
    id: 'tribe-port-gamble-sklallam',
    name: "Port Gamble S'Klallam Tribe",
    subjectLabel: "PORT GAMBLE S'KLALLAM TRIBE",
    group: 'TRIBAL_NATIONS',
    county: 'Kitsap County',
    forecastQuery: 'Kingston, WA',
    lat: 47.8565,
    lon: -122.5762,
    aliases: ['port gamble', "port gamble s'klallam", 'port gamble sklallam'],
  },
  {
    id: 'tribe-puyallup',
    name: 'Puyallup Tribe of Indians',
    subjectLabel: 'PUYALLUP TRIBE',
    group: 'TRIBAL_NATIONS',
    county: 'Pierce County',
    forecastQuery: 'Tacoma, WA',
    lat: 47.2414,
    lon: -122.3935,
    aliases: ['puyallup tribe', 'puyallup tribe of indians'],
  },
  {
    id: 'tribe-samish',
    name: 'Samish Indian Nation',
    subjectLabel: 'SAMISH INDIAN NATION',
    group: 'TRIBAL_NATIONS',
    county: 'Skagit County',
    forecastQuery: 'Anacortes, WA',
    lat: 48.5126,
    lon: -122.6127,
    aliases: ['samish', 'samish nation'],
  },
  {
    id: 'tribe-sauk-suiattle',
    name: 'Sauk-Suiattle Indian Tribe',
    subjectLabel: 'SAUK-SUIATTLE TRIBE',
    group: 'TRIBAL_NATIONS',
    county: 'Snohomish County',
    forecastQuery: 'Darrington, WA',
    lat: 48.2554,
    lon: -121.6015,
    aliases: ['sauk-suiattle', 'sauk suiattle'],
  },
  {
    id: 'tribe-skokomish',
    name: 'Skokomish Indian Tribe',
    subjectLabel: 'SKOKOMISH INDIAN TRIBE',
    group: 'TRIBAL_NATIONS',
    county: 'Mason County',
    forecastQuery: 'Shelton, WA',
    lat: 47.3193,
    lon: -123.1621,
    aliases: ['skokomish', 'skokomish tribe'],
  },
  {
    id: 'tribe-snoqualmie',
    name: 'Snoqualmie Indian Tribe',
    subjectLabel: 'SNOQUALMIE INDIAN TRIBE',
    group: 'TRIBAL_NATIONS',
    county: 'King County',
    forecastQuery: 'Snoqualmie, WA',
    lat: 47.5287,
    lon: -121.8254,
    aliases: ['snoqualmie tribe', 'snoqualmie indian tribe'],
  },
  {
    id: 'tribe-squaxin-island',
    name: 'Squaxin Island Tribe',
    subjectLabel: 'SQUAXIN ISLAND TRIBE',
    group: 'TRIBAL_NATIONS',
    county: 'Mason County',
    forecastQuery: 'Shelton, WA',
    lat: 47.1432,
    lon: -123.076,
    aliases: ['squaxin', 'squaxin island'],
  },
  {
    id: 'tribe-stillaguamish',
    name: 'Stillaguamish Tribe of Indians',
    subjectLabel: 'STILLAGUAMISH TRIBE',
    group: 'TRIBAL_NATIONS',
    county: 'Snohomish County',
    forecastQuery: 'Arlington, WA',
    lat: 48.1987,
    lon: -122.1251,
    aliases: ['stillaguamish', 'stillaguamish tribe'],
  },
  {
    id: 'tribe-suquamish',
    name: 'Suquamish Tribe',
    subjectLabel: 'SUQUAMISH TRIBE',
    group: 'TRIBAL_NATIONS',
    county: 'Kitsap County',
    forecastQuery: 'Poulsbo, WA',
    lat: 47.7318,
    lon: -122.5515,
    aliases: ['suquamish'],
  },
  {
    id: 'tribe-swinomish',
    name: 'Swinomish Indian Tribal Community',
    subjectLabel: 'SWINOMISH TRIBAL COMMUNITY',
    group: 'TRIBAL_NATIONS',
    county: 'Skagit County',
    forecastQuery: 'Mount Vernon, WA',
    lat: 48.3932,
    lon: -122.5174,
    aliases: ['swinomish', 'swinomish tribe'],
  },
  {
    id: 'tribe-tulalip',
    name: 'Tulalip Tribes',
    subjectLabel: 'TULALIP TRIBES',
    group: 'TRIBAL_NATIONS',
    county: 'Snohomish County',
    forecastQuery: 'Marysville, WA',
    lat: 48.0651,
    lon: -122.2882,
    aliases: ['tulalip', 'tulalip reservation'],
  },
  {
    id: 'tribe-upper-skagit',
    name: 'Upper Skagit Indian Tribe',
    subjectLabel: 'UPPER SKAGIT TRIBE',
    group: 'TRIBAL_NATIONS',
    county: 'Skagit County',
    forecastQuery: 'Sedro-Woolley, WA',
    lat: 48.5038,
    lon: -122.236,
    aliases: ['upper skagit'],
  },
];

const PUGET_SOUND_CITIES: ReadonlyArray<PugetSoundJurisdiction> = [
  { id: 'city-anacortes', name: 'Anacortes', subjectLabel: 'ANACORTES', group: 'PUGET_SOUND_CITIES', county: 'Skagit County', forecastQuery: 'Anacortes, WA', lat: 48.5126, lon: -122.6127 },
  { id: 'city-arlington', name: 'Arlington', subjectLabel: 'ARLINGTON', group: 'PUGET_SOUND_CITIES', county: 'Snohomish County', forecastQuery: 'Arlington, WA', lat: 48.1987, lon: -122.1251 },
  { id: 'city-auburn', name: 'Auburn', subjectLabel: 'AUBURN', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Auburn, WA', lat: 47.3073, lon: -122.2285 },
  { id: 'city-bainbridge-island', name: 'Bainbridge Island', subjectLabel: 'BAINBRIDGE ISLAND', group: 'PUGET_SOUND_CITIES', county: 'Kitsap County', forecastQuery: 'Bainbridge Island, WA', lat: 47.6262, lon: -122.5212 },
  { id: 'city-bellevue', name: 'Bellevue', subjectLabel: 'BELLEVUE', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Bellevue, WA', lat: 47.6101, lon: -122.2015 },
  { id: 'city-bellingham', name: 'Bellingham', subjectLabel: 'BELLINGHAM', group: 'PUGET_SOUND_CITIES', county: 'Whatcom County', forecastQuery: 'Bellingham, WA', lat: 48.7519, lon: -122.4787 },
  { id: 'city-bothell', name: 'Bothell', subjectLabel: 'BOTHELL', group: 'PUGET_SOUND_CITIES', county: 'King / Snohomish County', forecastQuery: 'Bothell, WA', lat: 47.7623, lon: -122.2054 },
  { id: 'city-bremerton', name: 'Bremerton', subjectLabel: 'BREMERTON', group: 'PUGET_SOUND_CITIES', county: 'Kitsap County', forecastQuery: 'Bremerton, WA', lat: 47.5673, lon: -122.6326 },
  { id: 'city-burien', name: 'Burien', subjectLabel: 'BURIEN', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Burien, WA', lat: 47.4704, lon: -122.3468 },
  { id: 'city-des-moines', name: 'Des Moines', subjectLabel: 'DES MOINES', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Des Moines, WA', lat: 47.4018, lon: -122.3243 },
  { id: 'city-edmonds', name: 'Edmonds', subjectLabel: 'EDMONDS', group: 'PUGET_SOUND_CITIES', county: 'Snohomish County', forecastQuery: 'Edmonds, WA', lat: 47.8107, lon: -122.3774, aliases: ['city of edmonds'] },
  { id: 'city-everett', name: 'Everett', subjectLabel: 'EVERETT', group: 'PUGET_SOUND_CITIES', county: 'Snohomish County', forecastQuery: 'Everett, WA', lat: 47.979, lon: -122.2021 },
  { id: 'city-federal-way', name: 'Federal Way', subjectLabel: 'FEDERAL WAY', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Federal Way, WA', lat: 47.3223, lon: -122.3126 },
  { id: 'city-gig-harbor', name: 'Gig Harbor', subjectLabel: 'GIG HARBOR', group: 'PUGET_SOUND_CITIES', county: 'Pierce County', forecastQuery: 'Gig Harbor, WA', lat: 47.3293, lon: -122.5801 },
  { id: 'city-issaquah', name: 'Issaquah', subjectLabel: 'ISSAQUAH', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Issaquah, WA', lat: 47.5301, lon: -122.0326 },
  { id: 'city-kenmore', name: 'Kenmore', subjectLabel: 'KENMORE', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Kenmore, WA', lat: 47.7573, lon: -122.244 },
  { id: 'city-kent', name: 'Kent', subjectLabel: 'KENT', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Kent, WA', lat: 47.3809, lon: -122.2348 },
  { id: 'city-kirkland', name: 'Kirkland', subjectLabel: 'KIRKLAND', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Kirkland, WA', lat: 47.6769, lon: -122.206 },
  { id: 'city-lacey', name: 'Lacey', subjectLabel: 'LACEY', group: 'PUGET_SOUND_CITIES', county: 'Thurston County', forecastQuery: 'Lacey, WA', lat: 47.0343, lon: -122.8232 },
  { id: 'city-lake-forest-park', name: 'Lake Forest Park', subjectLabel: 'LAKE FOREST PARK', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Lake Forest Park, WA', lat: 47.7568, lon: -122.281 },
  { id: 'city-lake-stevens', name: 'Lake Stevens', subjectLabel: 'LAKE STEVENS', group: 'PUGET_SOUND_CITIES', county: 'Snohomish County', forecastQuery: 'Lake Stevens, WA', lat: 48.0151, lon: -122.0637 },
  { id: 'city-lakewood', name: 'Lakewood', subjectLabel: 'LAKEWOOD', group: 'PUGET_SOUND_CITIES', county: 'Pierce County', forecastQuery: 'Lakewood, WA', lat: 47.1718, lon: -122.5185 },
  { id: 'city-lynnwood', name: 'Lynnwood', subjectLabel: 'LYNNWOOD', group: 'PUGET_SOUND_CITIES', county: 'Snohomish County', forecastQuery: 'Lynnwood, WA', lat: 47.8209, lon: -122.3151 },
  { id: 'city-marysville', name: 'Marysville', subjectLabel: 'MARYSVILLE', group: 'PUGET_SOUND_CITIES', county: 'Snohomish County', forecastQuery: 'Marysville, WA', lat: 48.0518, lon: -122.1771 },
  { id: 'city-mercer-island', name: 'Mercer Island', subjectLabel: 'MERCER ISLAND', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Mercer Island, WA', lat: 47.5707, lon: -122.2221 },
  { id: 'city-mill-creek', name: 'Mill Creek', subjectLabel: 'MILL CREEK', group: 'PUGET_SOUND_CITIES', county: 'Snohomish County', forecastQuery: 'Mill Creek, WA', lat: 47.8601, lon: -122.2043 },
  { id: 'city-monroe', name: 'Monroe', subjectLabel: 'MONROE', group: 'PUGET_SOUND_CITIES', county: 'Snohomish County', forecastQuery: 'Monroe, WA', lat: 47.8554, lon: -121.971 },
  { id: 'city-mount-vernon', name: 'Mount Vernon', subjectLabel: 'MOUNT VERNON', group: 'PUGET_SOUND_CITIES', county: 'Skagit County', forecastQuery: 'Mount Vernon, WA', lat: 48.4212, lon: -122.334 },
  { id: 'city-mountlake-terrace', name: 'Mountlake Terrace', subjectLabel: 'MOUNTLAKE TERRACE', group: 'PUGET_SOUND_CITIES', county: 'Snohomish County', forecastQuery: 'Mountlake Terrace, WA', lat: 47.7882, lon: -122.3087 },
  { id: 'city-mukilteo', name: 'Mukilteo', subjectLabel: 'MUKILTEO', group: 'PUGET_SOUND_CITIES', county: 'Snohomish County', forecastQuery: 'Mukilteo, WA', lat: 47.9445, lon: -122.3046 },
  { id: 'city-oak-harbor', name: 'Oak Harbor', subjectLabel: 'OAK HARBOR', group: 'PUGET_SOUND_CITIES', county: 'Island County', forecastQuery: 'Oak Harbor, WA', lat: 48.2932, lon: -122.6432 },
  { id: 'city-olympia', name: 'Olympia', subjectLabel: 'OLYMPIA', group: 'PUGET_SOUND_CITIES', county: 'Thurston County', forecastQuery: 'Olympia, WA', lat: 47.0379, lon: -122.9007 },
  { id: 'city-port-angeles', name: 'Port Angeles', subjectLabel: 'PORT ANGELES', group: 'PUGET_SOUND_CITIES', county: 'Clallam County', forecastQuery: 'Port Angeles, WA', lat: 48.1181, lon: -123.4307 },
  { id: 'city-port-orchard', name: 'Port Orchard', subjectLabel: 'PORT ORCHARD', group: 'PUGET_SOUND_CITIES', county: 'Kitsap County', forecastQuery: 'Port Orchard, WA', lat: 47.5404, lon: -122.6363 },
  { id: 'city-port-townsend', name: 'Port Townsend', subjectLabel: 'PORT TOWNSEND', group: 'PUGET_SOUND_CITIES', county: 'Jefferson County', forecastQuery: 'Port Townsend, WA', lat: 48.117, lon: -122.7604 },
  { id: 'city-poulsbo', name: 'Poulsbo', subjectLabel: 'POULSBO', group: 'PUGET_SOUND_CITIES', county: 'Kitsap County', forecastQuery: 'Poulsbo, WA', lat: 47.7359, lon: -122.6465 },
  { id: 'city-puyallup', name: 'Puyallup', subjectLabel: 'PUYALLUP', group: 'PUGET_SOUND_CITIES', county: 'Pierce County', forecastQuery: 'Puyallup, WA', lat: 47.1854, lon: -122.2929 },
  { id: 'city-redmond', name: 'Redmond', subjectLabel: 'REDMOND', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Redmond, WA', lat: 47.674, lon: -122.1215 },
  { id: 'city-renton', name: 'Renton', subjectLabel: 'RENTON', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Renton, WA', lat: 47.4829, lon: -122.2171 },
  { id: 'city-sammamish', name: 'Sammamish', subjectLabel: 'SAMMAMISH', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Sammamish, WA', lat: 47.6163, lon: -122.0356 },
  { id: 'city-seatac', name: 'SeaTac', subjectLabel: 'SEATAC', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'SeaTac, WA', lat: 47.4485, lon: -122.2932 },
  { id: 'city-seattle', name: 'Seattle', subjectLabel: 'SEATTLE', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Seattle, WA', lat: 47.6062, lon: -122.3321, aliases: ['city of seattle'] },
  { id: 'city-shoreline', name: 'Shoreline', subjectLabel: 'SHORELINE', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Shoreline, WA', lat: 47.7557, lon: -122.3415 },
  { id: 'city-snohomish', name: 'Snohomish', subjectLabel: 'SNOHOMISH', group: 'PUGET_SOUND_CITIES', county: 'Snohomish County', forecastQuery: 'Snohomish, WA', lat: 47.9129, lon: -122.0982 },
  { id: 'city-snoqualmie', name: 'Snoqualmie', subjectLabel: 'SNOQUALMIE', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Snoqualmie, WA', lat: 47.5287, lon: -121.8254 },
  { id: 'city-stanwood', name: 'Stanwood', subjectLabel: 'STANWOOD', group: 'PUGET_SOUND_CITIES', county: 'Snohomish County', forecastQuery: 'Stanwood, WA', lat: 48.2412, lon: -122.3707 },
  { id: 'city-sumner', name: 'Sumner', subjectLabel: 'SUMNER', group: 'PUGET_SOUND_CITIES', county: 'Pierce County', forecastQuery: 'Sumner, WA', lat: 47.2032, lon: -122.2404 },
  { id: 'city-tacoma', name: 'Tacoma', subjectLabel: 'TACOMA', group: 'PUGET_SOUND_CITIES', county: 'Pierce County', forecastQuery: 'Tacoma, WA', lat: 47.2529, lon: -122.4443 },
  { id: 'city-tukwila', name: 'Tukwila', subjectLabel: 'TUKWILA', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Tukwila, WA', lat: 47.474, lon: -122.261 },
  { id: 'city-tumwater', name: 'Tumwater', subjectLabel: 'TUMWATER', group: 'PUGET_SOUND_CITIES', county: 'Thurston County', forecastQuery: 'Tumwater, WA', lat: 47.0073, lon: -122.9093 },
  { id: 'city-university-place', name: 'University Place', subjectLabel: 'UNIVERSITY PLACE', group: 'PUGET_SOUND_CITIES', county: 'Pierce County', forecastQuery: 'University Place, WA', lat: 47.2357, lon: -122.5504 },
  { id: 'city-woodinville', name: 'Woodinville', subjectLabel: 'WOODINVILLE', group: 'PUGET_SOUND_CITIES', county: 'King County', forecastQuery: 'Woodinville, WA', lat: 47.7543, lon: -122.1635 },
  { id: 'city-woodway', name: 'Woodway', subjectLabel: 'WOODWAY', group: 'PUGET_SOUND_CITIES', county: 'Snohomish County', forecastQuery: 'Edmonds, WA', lat: 47.7895, lon: -122.3826 },
];

const PUGET_SOUND_COUNTIES: ReadonlyArray<PugetSoundJurisdiction> = [
  { id: 'county-clallam', name: 'Clallam County', subjectLabel: 'CLALLAM COUNTY', group: 'PUGET_SOUND_COUNTIES', county: 'Clallam County', forecastQuery: 'Port Angeles, WA', lat: 48.1181, lon: -123.4307 },
  { id: 'county-island', name: 'Island County', subjectLabel: 'ISLAND COUNTY', group: 'PUGET_SOUND_COUNTIES', county: 'Island County', forecastQuery: 'Oak Harbor, WA', lat: 48.2116, lon: -122.6716 },
  { id: 'county-jefferson', name: 'Jefferson County', subjectLabel: 'JEFFERSON COUNTY', group: 'PUGET_SOUND_COUNTIES', county: 'Jefferson County', forecastQuery: 'Port Townsend, WA', lat: 48.117, lon: -122.7604 },
  { id: 'county-king', name: 'King County', subjectLabel: 'KING COUNTY', group: 'PUGET_SOUND_COUNTIES', county: 'King County', forecastQuery: 'Seattle, WA', lat: 47.4908, lon: -121.8358 },
  { id: 'county-kitsap', name: 'Kitsap County', subjectLabel: 'KITSAP COUNTY', group: 'PUGET_SOUND_COUNTIES', county: 'Kitsap County', forecastQuery: 'Bremerton, WA', lat: 47.6477, lon: -122.6413 },
  { id: 'county-mason', name: 'Mason County', subjectLabel: 'MASON COUNTY', group: 'PUGET_SOUND_COUNTIES', county: 'Mason County', forecastQuery: 'Shelton, WA', lat: 47.2151, lon: -123.1007 },
  { id: 'county-pierce', name: 'Pierce County', subjectLabel: 'PIERCE COUNTY', group: 'PUGET_SOUND_COUNTIES', county: 'Pierce County', forecastQuery: 'Tacoma, WA', lat: 47.175, lon: -122.429 },
  { id: 'county-san-juan', name: 'San Juan County', subjectLabel: 'SAN JUAN COUNTY', group: 'PUGET_SOUND_COUNTIES', county: 'San Juan County', forecastQuery: 'Friday Harbor, WA', lat: 48.5343, lon: -123.0171 },
  { id: 'county-skagit', name: 'Skagit County', subjectLabel: 'SKAGIT COUNTY', group: 'PUGET_SOUND_COUNTIES', county: 'Skagit County', forecastQuery: 'Mount Vernon, WA', lat: 48.4212, lon: -122.334 },
  { id: 'county-snohomish', name: 'Snohomish County', subjectLabel: 'SNOHOMISH COUNTY', group: 'PUGET_SOUND_COUNTIES', county: 'Snohomish County', forecastQuery: 'Everett, WA', lat: 48.033, lon: -121.8339 },
  { id: 'county-thurston', name: 'Thurston County', subjectLabel: 'THURSTON COUNTY', group: 'PUGET_SOUND_COUNTIES', county: 'Thurston County', forecastQuery: 'Olympia, WA', lat: 46.9295, lon: -122.831 },
  { id: 'county-whatcom', name: 'Whatcom County', subjectLabel: 'WHATCOM COUNTY', group: 'PUGET_SOUND_COUNTIES', county: 'Whatcom County', forecastQuery: 'Bellingham, WA', lat: 48.8223, lon: -121.747 },
  { id: 'region-puget-sound', name: 'Puget Sound Region', subjectLabel: 'PUGET SOUND REGION', group: 'PUGET_SOUND_COUNTIES', county: 'Regional', forecastQuery: 'Seattle, WA', lat: 47.6062, lon: -122.3321, aliases: ['puget sound'] },
];

export const PUGET_SOUND_JURISDICTION_GROUPS: ReadonlyArray<PugetSoundJurisdictionGroup> = [
  {
    id: 'TRIBAL_NATIONS',
    label: 'Tribal Nations (Puget Sound)',
    items: TRIBAL_NATIONS,
  },
  {
    id: 'PUGET_SOUND_CITIES',
    label: 'Puget Sound Cities',
    items: PUGET_SOUND_CITIES,
  },
  {
    id: 'PUGET_SOUND_COUNTIES',
    label: 'Puget Sound Counties & Regional',
    items: PUGET_SOUND_COUNTIES,
  },
];

export const ALL_PUGET_SOUND_JURISDICTIONS: ReadonlyArray<PugetSoundJurisdiction> =
  PUGET_SOUND_JURISDICTION_GROUPS.flatMap((g) => g.items);

export const DEFAULT_JURISDICTION_ID = 'city-edmonds';

export function findPugetSoundJurisdictionById(
  id: string
): PugetSoundJurisdiction | undefined {
  return ALL_PUGET_SOUND_JURISDICTIONS.find((j) => j.id === id);
}

/**
 * Matches a free-text Location / Affected Area or jurisdiction string against the
 * Puget Sound catalog (exact name, subjectLabel, or alias after stripping `/` sub-areas and ZIPs).
 */
export function matchPugetSoundJurisdiction(
  rawLocation: string
): PugetSoundJurisdiction | undefined {
  const base = extractSubjectJurisdiction(rawLocation || '');
  if (!base) return undefined;
  const lower = base.toLowerCase();
  const withoutState = lower.replace(/,\s*wa$/i, '').trim();

  for (const item of ALL_PUGET_SOUND_JURISDICTIONS) {
    const candidates = [
      item.name.toLowerCase(),
      item.subjectLabel.toLowerCase(),
      ...(item.aliases || []).map((a) => a.toLowerCase()),
    ];
    if (candidates.includes(lower) || candidates.includes(withoutState)) {
      return item;
    }
  }
  return undefined;
}

/**
 * Normalizes a report jurisdiction into ALL CAPS for the pipe-delimited email subject line,
 * stripping `/` sub-areas and ZIP codes cleanly (e.g., `Edmonds / South Snohomish County (98026)` -> `EDMONDS`,
 * `Muckleshoot Indian Tribe` -> `MUCKLESHOOT INDIAN TRIBE`).
 */
export function formatSubjectJurisdictionUpper(rawLocation: string): string {
  const matched = matchPugetSoundJurisdiction(rawLocation);
  if (matched) return matched.subjectLabel;
  const base = extractSubjectJurisdiction(rawLocation || '');
  return base ? base.toUpperCase() : '';
}
