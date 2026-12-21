import type {Posko, PoskoChatMessage} from '../types/posko.ts';
import type {LatLngPoint} from './bantenTraffic.ts';
import {
  BANTEN_RAIL_COORDINATES,
  BANTEN_RAIL_KRC_INDEX,
  BANTEN_RAIL_RK_INDEX,
} from './bantenRailGeometry.ts';
import {
  applySingleTrackCrossingLogic,
  formatDistanceKmOrMeters,
  formatEtaText,
  formatSecToHhMm,
  getCanonicalMerakRouteInfo,
  getPjlOverrideDocId,
  getStationOverrideDocId,
  type ActiveTrainPrediction,
  type FreightCargoCategory,
  type FreightFieldReportRecord,
  type FreightSimScenario,
  type PjlApproachingAlert,
  type PjlRuntimeState,
  type PosPjlMaster,
  type RailCorridorGroup,
  type RailwayPointOverrideMap,
  type RailwayPredictionSnapshot,
  type RailwayStation,
  type RoadQueueImpactEstimate,
  type TrainDirection,
  type TrainScheduleTrip,
  type TrainServiceType,
} from './bantenRailway.ts';
import {formatChatSenderLabel, formatRelativeTimeId} from './validation.ts';

/**
 * Verified Koridor Rel Tangerang (OSM railway=rail): Kalideres/Poris – Batu Ceper – Tanah Tinggi – Stasiun Tangerang
 */
export const TANGERANG_MAIN_RAIL_POLYLINE: ReadonlyArray<LatLngPoint> = [
  {lat: -6.165548, lng: 106.706207}, // Perbatasan Kalideres / Daan Mogot Timur
  {lat: -6.165802, lng: 106.704697},
  {lat: -6.165822, lng: 106.704576},
  {lat: -6.166159, lng: 106.702543},
  {lat: -6.166189, lng: 106.70236},
  {lat: -6.166448, lng: 106.700767},
  {lat: -6.166707, lng: 106.699175},
  {lat: -6.16698, lng: 106.697506},
  {lat: -6.167252, lng: 106.695837},
  {lat: -6.167288, lng: 106.69562},
  {lat: -6.167734, lng: 106.692907},
  {lat: -6.168041, lng: 106.69103},
  {lat: -6.168347, lng: 106.689152},
  {lat: -6.16863, lng: 106.687418},
  {lat: -6.168913, lng: 106.685683},
  {lat: -6.169175, lng: 106.684069},
  {lat: -6.169438, lng: 106.682455},
  {lat: -6.169793, lng: 106.680276}, // Stasiun Poris (PR)
  {lat: -6.169816, lng: 106.680136},
  {lat: -6.169821, lng: 106.680104},
  {lat: -6.169827, lng: 106.680072},
  {lat: -6.169884, lng: 106.679729}, // PJL Poris / Maulana Hasanudin
  {lat: -6.169893, lng: 106.679668},
  {lat: -6.170265, lng: 106.677289},
  {lat: -6.170514, lng: 106.675744},
  {lat: -6.170999, lng: 106.672764},
  {lat: -6.171006, lng: 106.672719},
  {lat: -6.171103, lng: 106.672122},
  {lat: -6.171251, lng: 106.671213},
  {lat: -6.171559, lng: 106.669272},
  {lat: -6.17165, lng: 106.668721},
  {lat: -6.17173, lng: 106.668235},
  {lat: -6.171775, lng: 106.667953},
  {lat: -6.171863, lng: 106.667425},
  {lat: -6.171919, lng: 106.667074},
  {lat: -6.171951, lng: 106.666865},
  {lat: -6.171957, lng: 106.666826},
  {lat: -6.172037, lng: 106.666306}, // PJL Batu Ceper / Jl. Daan Mogot KM 18
  {lat: -6.172174, lng: 106.665448}, // Wesel Junction Stasiun Batu Ceper (BPR)
  {lat: -6.172191, lng: 106.665343},
  {lat: -6.172417, lng: 106.663929},
  {lat: -6.172442, lng: 106.663778},
  {lat: -6.172452, lng: 106.663718},
  {lat: -6.172455, lng: 106.663697},
  {lat: -6.172557, lng: 106.663074},
  {lat: -6.172611, lng: 106.662721},
  {lat: -6.172698, lng: 106.662178},
  {lat: -6.172789, lng: 106.66161},
  {lat: -6.172899, lng: 106.660931},
  {lat: -6.17308, lng: 106.659803},
  {lat: -6.173264, lng: 106.658639},
  {lat: -6.173266, lng: 106.658622},
  {lat: -6.173271, lng: 106.658592},
  {lat: -6.173364, lng: 106.657965},
  {lat: -6.173619, lng: 106.656378},
  {lat: -6.173714, lng: 106.655776},
  {lat: -6.173721, lng: 106.655731},
  {lat: -6.173836, lng: 106.655001},
  {lat: -6.174099, lng: 106.65333},
  {lat: -6.174362, lng: 106.651659},
  {lat: -6.174747, lng: 106.649264},
  {lat: -6.174902, lng: 106.648258},
  {lat: -6.174951, lng: 106.647937},
  {lat: -6.174965, lng: 106.647853},
  {lat: -6.175296, lng: 106.645749}, // Stasiun Tanah Tinggi (TTI)
  {lat: -6.175299, lng: 106.645729},
  {lat: -6.175491, lng: 106.64452}, // PJL Tanah Tinggi / JPL 27 Benteng Betawi
  {lat: -6.175511, lng: 106.644396},
  {lat: -6.175872, lng: 106.64211},
  {lat: -6.175877, lng: 106.642075},
  {lat: -6.176197, lng: 106.640055},
  {lat: -6.176518, lng: 106.638035}, // JPL 28
  {lat: -6.17653, lng: 106.637946},
  {lat: -6.176565, lng: 106.637739},
  {lat: -6.176687, lng: 106.637004},
  {lat: -6.176697, lng: 106.636946},
  {lat: -6.176765, lng: 106.636623},
  {lat: -6.176837, lng: 106.636275},
  {lat: -6.17688, lng: 106.636002},
  {lat: -6.176912, lng: 106.635701},
  {lat: -6.176953, lng: 106.635125},
  {lat: -6.176961, lng: 106.63501},
  {lat: -6.177017, lng: 106.634664}, // PJL Tangerang / Pasar Lama (JPL 29)
  {lat: -6.177035, lng: 106.63456},
  {lat: -6.177066, lng: 106.634009},
  {lat: -6.177068, lng: 106.633758},
  {lat: -6.177069, lng: 106.633719},
  {lat: -6.177061, lng: 106.633245},
  {lat: -6.177004, lng: 106.631999}, // Stasiun Tangerang (TNG)
];

/**
 * Cabang Rel Bandara Soekarno-Hatta (OSM railway=rail):
 * St. Batu Ceper (BPR) – Tikungan Tanah Tinggi – Benda / Perimeter Selatan – Lingkar Barat SHIA – St. Bandara Soekarno-Hatta (BST)
 */
export const BANDARA_SOETTA_RAIL_POLYLINE: ReadonlyArray<LatLngPoint> = [
  {lat: -6.172174, lng: 106.665448}, // Wesel Batu Ceper (BPR)
  {lat: -6.17187, lng: 106.665178},
  {lat: -6.171994, lng: 106.664384},
  {lat: -6.172279, lng: 106.66269},
  {lat: -6.172564, lng: 106.660997},
  {lat: -6.172576, lng: 106.660926},
  {lat: -6.172772, lng: 106.659766},
  {lat: -6.172901, lng: 106.658987},
  {lat: -6.17291, lng: 106.658937},
  {lat: -6.172978, lng: 106.658519},
  {lat: -6.173103, lng: 106.657881},
  {lat: -6.173318, lng: 106.656899},
  {lat: -6.173396, lng: 106.656545},
  {lat: -6.173405, lng: 106.656502},
  {lat: -6.173442, lng: 106.656332},
  {lat: -6.173698, lng: 106.655104},
  {lat: -6.173895, lng: 106.65415},
  {lat: -6.174028, lng: 106.653036},
  {lat: -6.174042, lng: 106.652764},
  {lat: -6.174045, lng: 106.652412},
  {lat: -6.174026, lng: 106.652178},
  {lat: -6.174, lng: 106.651989},
  {lat: -6.173918, lng: 106.651621},
  {lat: -6.173798, lng: 106.651281},
  {lat: -6.173674, lng: 106.651015}, // Tikungan keluar menuju utara (Tanah Tinggi)
  {lat: -6.173535, lng: 106.650771},
  {lat: -6.1734, lng: 106.650569},
  {lat: -6.173238, lng: 106.650357},
  {lat: -6.173134, lng: 106.650245},
  {lat: -6.172887, lng: 106.649999},
  {lat: -6.172713, lng: 106.649853},
  {lat: -6.172324, lng: 106.649582},
  {lat: -6.172062, lng: 106.649444},
  {lat: -6.171821, lng: 106.649335},
  {lat: -6.171583, lng: 106.649252},
  {lat: -6.171204, lng: 106.649166},
  {lat: -6.17087, lng: 106.649126},
  {lat: -6.170531, lng: 106.649117},
  {lat: -6.170088, lng: 106.64915},
  {lat: -6.169824, lng: 106.649194},
  {lat: -6.169541, lng: 106.649269},
  {lat: -6.169336, lng: 106.649338},
  {lat: -6.169101, lng: 106.649444},
  {lat: -6.168781, lng: 106.649617},
  {lat: -6.16857, lng: 106.649748},
  {lat: -6.168236, lng: 106.650023},
  {lat: -6.167928, lng: 106.650306},
  {lat: -6.167533, lng: 106.65071},
  {lat: -6.167039, lng: 106.651227},
  {lat: -6.165964, lng: 106.652449},
  {lat: -6.165595, lng: 106.652857},
  {lat: -6.164264, lng: 106.654249},
  {lat: -6.163567, lng: 106.65498},
  {lat: -6.163436, lng: 106.655117},
  {lat: -6.161623, lng: 106.65702},
  {lat: -6.161243, lng: 106.657418},
  {lat: -6.160184, lng: 106.658526},
  {lat: -6.160114, lng: 106.658599},
  {lat: -6.159154, lng: 106.65962},
  {lat: -6.158867, lng: 106.659878},
  {lat: -6.15865, lng: 106.660047},
  {lat: -6.158602, lng: 106.660081},
  {lat: -6.158395, lng: 106.6602},
  {lat: -6.158132, lng: 106.660321},
  {lat: -6.157887, lng: 106.660407},
  {lat: -6.157627, lng: 106.660467},
  {lat: -6.157318, lng: 106.660513},
  {lat: -6.15699, lng: 106.66052},
  {lat: -6.156664, lng: 106.660496},
  {lat: -6.154943, lng: 106.660332},
  {lat: -6.154597, lng: 106.660296},
  {lat: -6.153761, lng: 106.660205},
  {lat: -6.153016, lng: 106.660134},
  {lat: -6.152547, lng: 106.66012},
  {lat: -6.152194, lng: 106.660128},
  {lat: -6.151745, lng: 106.660154}, // PJL Perimeter Selatan / Benda (Akses M1 SHIA)
  {lat: -6.150098, lng: 106.660274},
  {lat: -6.149537, lng: 106.660291},
  {lat: -6.149165, lng: 106.660272},
  {lat: -6.148844, lng: 106.660237},
  {lat: -6.148388, lng: 106.660149},
  {lat: -6.14807, lng: 106.660059},
  {lat: -6.147513, lng: 106.659865},
  {lat: -6.147095, lng: 106.659666},
  {lat: -6.146739, lng: 106.659453},
  {lat: -6.146406, lng: 106.659223},
  {lat: -6.146226, lng: 106.659084},
  {lat: -6.145966, lng: 106.658863},
  {lat: -6.145724, lng: 106.658643},
  {lat: -6.145366, lng: 106.658256},
  {lat: -6.14503, lng: 106.657791},
  {lat: -6.144847, lng: 106.657474},
  {lat: -6.144605, lng: 106.656987},
  {lat: -6.14356, lng: 106.654743},
  {lat: -6.143097, lng: 106.653799},
  {lat: -6.142942, lng: 106.65342},
  {lat: -6.142819, lng: 106.653046},
  {lat: -6.142735, lng: 106.652699},
  {lat: -6.14267, lng: 106.652367},
  {lat: -6.14262, lng: 106.651946},
  {lat: -6.142621, lng: 106.651321},
  {lat: -6.142627, lng: 106.651162},
  {lat: -6.142659, lng: 106.650818},
  {lat: -6.142721, lng: 106.650448},
  {lat: -6.14282, lng: 106.65004},
  {lat: -6.143016, lng: 106.649482},
  {lat: -6.144016, lng: 106.64702},
  {lat: -6.145016, lng: 106.644559},
  {lat: -6.146016, lng: 106.642097},
  {lat: -6.146215, lng: 106.641665},
  {lat: -6.146446, lng: 106.641239},
  {lat: -6.146658, lng: 106.640912},
  {lat: -6.146843, lng: 106.640656},
  {lat: -6.147182, lng: 106.640208},
  {lat: -6.147231, lng: 106.640144},
  {lat: -6.147704, lng: 106.639494},
  {lat: -6.147953, lng: 106.639122},
  {lat: -6.14813, lng: 106.638824},
  {lat: -6.148255, lng: 106.638562},
  {lat: -6.148409, lng: 106.638185},
  {lat: -6.148498, lng: 106.637868},
  {lat: -6.14856, lng: 106.637476},
  {lat: -6.148588, lng: 106.637044},
  {lat: -6.148589, lng: 106.636699},
  {lat: -6.148529, lng: 106.636286},
  {lat: -6.148442, lng: 106.635919},
  {lat: -6.148338, lng: 106.635606},
  {lat: -6.148274, lng: 106.635455},
  {lat: -6.148196, lng: 106.635305},
  {lat: -6.148075, lng: 106.635097},
  {lat: -6.147988, lng: 106.634962},
  {lat: -6.147718, lng: 106.634582},
  {lat: -6.147476, lng: 106.63432},
  {lat: -6.147152, lng: 106.63403},
  {lat: -6.146834, lng: 106.633793},
  {lat: -6.146538, lng: 106.63361},
  {lat: -6.146265, lng: 106.633473},
  {lat: -6.14597, lng: 106.633357},
  {lat: -6.145735, lng: 106.633285},
  {lat: -6.145635, lng: 106.633255}, // Lengkungan Barat Bandara SHIA
  {lat: -6.145299, lng: 106.63319},
  {lat: -6.14492, lng: 106.633163},
  {lat: -6.144277, lng: 106.633171},
  {lat: -6.142433, lng: 106.633232},
  {lat: -6.140028, lng: 106.63339},
  {lat: -6.137624, lng: 106.633548},
  {lat: -6.137331, lng: 106.633568},
  {lat: -6.136974, lng: 106.633591},
  {lat: -6.13676, lng: 106.633614},
  {lat: -6.136479, lng: 106.633665},
  {lat: -6.136189, lng: 106.633752},
  {lat: -6.13591, lng: 106.633882},
  {lat: -6.135652, lng: 106.634036},
  {lat: -6.135426, lng: 106.634189},
  {lat: -6.13517, lng: 106.634378},
  {lat: -6.134827, lng: 106.634667},
  {lat: -6.134491, lng: 106.635019},
  {lat: -6.134355, lng: 106.635202},
  {lat: -6.134208, lng: 106.635428},
  {lat: -6.134055, lng: 106.635714},
  {lat: -6.133915, lng: 106.636026},
  {lat: -6.133638, lng: 106.636721},
  {lat: -6.13262, lng: 106.639272},
  {lat: -6.131603, lng: 106.641823},
  {lat: -6.131584, lng: 106.641871},
  {lat: -6.131449, lng: 106.642206},
  {lat: -6.131433, lng: 106.642244},
  {lat: -6.130464, lng: 106.644676},
  {lat: -6.13023, lng: 106.645275},
  {lat: -6.129845, lng: 106.646262},
  {lat: -6.129646, lng: 106.646734},
  {lat: -6.129489, lng: 106.647118},
  {lat: -6.129307, lng: 106.647576},
  {lat: -6.129164, lng: 106.647944},
  {lat: -6.129033, lng: 106.648219},
  {lat: -6.128889, lng: 106.648523},
  {lat: -6.128878, lng: 106.64855},
  {lat: -6.128435, lng: 106.649634},
  {lat: -6.128266, lng: 106.650048},
  {lat: -6.128252, lng: 106.650081},
  {lat: -6.12786, lng: 106.651041},
  {lat: -6.127551, lng: 106.651817}, // Stasiun Bandara Soekarno-Hatta (BST)
];

/**
 * Sambungan Rel KA Bandara & KRL Tangerang (OSM railway=rail):
 * Perbatasan Kalideres – Rawa Buaya – Pesing – Grogol – St. Duri (DU) – St. Tanah Abang (THB)
 * Ujung barat menyambung tepat ke TANGERANG_MAIN_RAIL_POLYLINE[0] dan ujung timur ke BANTEN_RAIL_COORDINATES[0].
 */
export const DURI_TANAH_ABANG_RAIL_POLYLINE: ReadonlyArray<LatLngPoint> = [
  {lat: -6.165548, lng: 106.706207}, // Perbatasan Kalideres (sambung TANGERANG_MAIN_RAIL_POLYLINE)
  {lat: -6.16259, lng: 106.723802}, // St. / PJL Rawa Buaya
  {lat: -6.160594, lng: 106.734998},
  {lat: -6.160269, lng: 106.736072},
  {lat: -6.159287, lng: 106.738523},
  {lat: -6.159006, lng: 106.73959},
  {lat: -6.158861, lng: 106.740798},
  {lat: -6.157973, lng: 106.752108},
  {lat: -6.157972, lng: 106.752925},
  {lat: -6.158142, lng: 106.754164},
  {lat: -6.160098, lng: 106.763585},
  {lat: -6.161223, lng: 106.771589}, // St. / PJL Pesing (JPL 7)
  {lat: -6.161527, lng: 106.773788},
  {lat: -6.162156, lng: 106.789373}, // St. / PJL Grogol (JPL 3A)
  {lat: -6.162325, lng: 106.794547},
  {lat: -6.162275, lng: 106.795686},
  {lat: -6.161893, lng: 106.797137},
  {lat: -6.160608, lng: 106.800107},
  {lat: -6.160066, lng: 106.800795},
  {lat: -6.159412, lng: 106.801191},
  {lat: -6.158627, lng: 106.801376},
  {lat: -6.157724, lng: 106.801345},
  {lat: -6.157472, lng: 106.801393}, // PJL Duri / Jembatan Besi
  {lat: -6.15528, lng: 106.801331}, // Stasiun Duri (DU)
  {lat: -6.157472, lng: 106.801393},
  {lat: -6.159147, lng: 106.801573},
  {lat: -6.165921, lng: 106.801951},
  {lat: -6.167184, lng: 106.802064},
  {lat: -6.167656, lng: 106.802169},
  {lat: -6.168369, lng: 106.802471},
  {lat: -6.169631, lng: 106.803286},
  {lat: -6.179587, lng: 106.810138},
  {lat: -6.180443, lng: 106.810351},
  {lat: -6.183081, lng: 106.810516},
  {lat: -6.185601, lng: 106.810791}, // Stasiun Tanah Abang (THB - sambung BANTEN_RAIL_COORDINATES)
];

/**
 * Jalur Non-Aktif (Jalur Mati) Provinsi Banten — garis putus-putus abu-abu tanpa marker kereta bergerak.
 * 1) Rangkasbitung – Pandeglang – Saketi – Labuan (~62 km)
 */
export const NONAKTIF_RK_LABUAN_POLYLINE: ReadonlyArray<LatLngPoint> = [
  {lat: -6.35308, lng: 106.25121}, {lat: -6.35648, lng: 106.24688},
  {lat: -6.34797, lng: 106.2475}, {lat: -6.34598, lng: 106.23944},
  {lat: -6.34883, lng: 106.22801}, {lat: -6.34525, lng: 106.21873},
  {lat: -6.3488, lng: 106.2111}, {lat: -6.34305, lng: 106.2079},
  {lat: -6.33803, lng: 106.19741}, {lat: -6.34192, lng: 106.17216},
  {lat: -6.32773, lng: 106.14863}, {lat: -6.32916, lng: 106.13282},
  {lat: -6.32021, lng: 106.12709}, {lat: -6.31827, lng: 106.1193},
  {lat: -6.32842, lng: 106.10988}, {lat: -6.32051, lng: 106.09838},
  {lat: -6.33074, lng: 106.07952}, {lat: -6.33284, lng: 106.05333},
  {lat: -6.33836, lng: 106.05331}, {lat: -6.34911, lng: 106.04424},
  {lat: -6.35777, lng: 106.0267}, {lat: -6.37518, lng: 106.01743},
  {lat: -6.37915, lng: 106.00625}, {lat: -6.38278, lng: 106.00759},
  {lat: -6.39416, lng: 105.9997}, {lat: -6.39585, lng: 105.99258},
  {lat: -6.40239, lng: 105.99138}, {lat: -6.39813, lng: 105.9883},
  {lat: -6.40139, lng: 105.96994}, {lat: -6.39501, lng: 105.95327},
  {lat: -6.39505, lng: 105.93595}, {lat: -6.38381, lng: 105.9098},
  {lat: -6.38369, lng: 105.90172}, {lat: -6.39647, lng: 105.88507},
  {lat: -6.39105, lng: 105.86667}, {lat: -6.39382, lng: 105.84377},
  {lat: -6.38006, lng: 105.8352}, {lat: -6.377139, lng: 105.826025},
];

/** 2) Labuan – Anyer Kidul (~39 km, jalur pesisir barat non-aktif) */
export const NONAKTIF_LABUAN_ANYER_POLYLINE: ReadonlyArray<LatLngPoint> = [
  {lat: -6.377139, lng: 105.826025}, {lat: -6.35044, lng: 105.82679},
  {lat: -6.31756, lng: 105.8378}, {lat: -6.3132, lng: 105.84199},
  {lat: -6.29633, lng: 105.84138}, {lat: -6.29321, lng: 105.83018},
  {lat: -6.28065, lng: 105.8263}, {lat: -6.26992, lng: 105.83129},
  {lat: -6.26513, lng: 105.82811}, {lat: -6.25594, lng: 105.82998},
  {lat: -6.2423, lng: 105.8274}, {lat: -6.23187, lng: 105.83175},
  {lat: -6.20986, lng: 105.8329}, {lat: -6.19284, lng: 105.84212},
  {lat: -6.17014, lng: 105.84903}, {lat: -6.1661, lng: 105.85442},
  {lat: -6.14518, lng: 105.8557}, {lat: -6.13887, lng: 105.86426},
  {lat: -6.12416, lng: 105.86656}, {lat: -6.11455, lng: 105.87527},
  {lat: -6.11274, lng: 105.8817}, {lat: -6.070737, lng: 105.886222},
];

/** 3) Saketi – Malingping – Bayah (~110 km, jalur selatan historis non-aktif) */
export const NONAKTIF_SAKETI_BAYAH_POLYLINE: ReadonlyArray<LatLngPoint> = [
  {lat: -6.4, lng: 105.98833}, {lat: -6.39613, lng: 105.9925},
  {lat: -6.40239, lng: 105.99138}, {lat: -6.40084, lng: 105.99755},
  {lat: -6.41769, lng: 106.00939}, {lat: -6.45291, lng: 105.99387},
  {lat: -6.46682, lng: 105.99987}, {lat: -6.48044, lng: 105.99853},
  {lat: -6.49544, lng: 105.9921}, {lat: -6.51201, lng: 105.9766},
  {lat: -6.55494, lng: 106.00095}, {lat: -6.59326, lng: 105.97803},
  {lat: -6.59869, lng: 105.98017}, {lat: -6.60642, lng: 105.9752},
  {lat: -6.61209, lng: 105.98247}, {lat: -6.62077, lng: 105.9824},
  {lat: -6.62804, lng: 105.98909}, {lat: -6.64091, lng: 105.99159},
  {lat: -6.64746, lng: 105.9862}, {lat: -6.65355, lng: 105.99199},
  {lat: -6.68039, lng: 105.97292}, {lat: -6.697, lng: 105.98358},
  {lat: -6.71965, lng: 105.98272}, {lat: -6.73357, lng: 105.97608},
  {lat: -6.75153, lng: 105.99008}, {lat: -6.77613, lng: 105.9945},
  {lat: -6.77805, lng: 106.01795}, {lat: -6.80688, lng: 106.01298},
  {lat: -6.80919, lng: 106.03331}, {lat: -6.82934, lng: 106.0641},
  {lat: -6.84343, lng: 106.06819}, {lat: -6.88215, lng: 106.10644},
  {lat: -6.90727, lng: 106.1656}, {lat: -6.90722, lng: 106.1948},
  {lat: -6.93301, lng: 106.24803}, {lat: -6.94768, lng: 106.24905},
  {lat: -6.95232, lng: 106.24154}, {lat: -6.95876, lng: 106.24338},
  {lat: -6.95861, lng: 106.25145}, {lat: -6.9419, lng: 106.25698},
  {lat: -6.9249, lng: 106.28013}, {lat: -6.92245, lng: 106.29078},
  {lat: -6.9332, lng: 106.28411}, {lat: -6.935, lng: 106.2875},
];

export interface NonAktifRailCorridorDef {
  id: string;
  label: string;
  tooltip: string;
  coords: ReadonlyArray<LatLngPoint>;
}

export const NONAKTIF_BANTEN_RAIL_CORRIDORS: ReadonlyArray<NonAktifRailCorridorDef> = [
  {
    id: 'nonaktif-rk-labuan',
    label: 'Rangkasbitung → Pandeglang → Saketi → Labuan',
    tooltip: 'Non-Aktif',
    coords: NONAKTIF_RK_LABUAN_POLYLINE,
  },
  {
    id: 'nonaktif-labuan-anyer',
    label: 'Labuan → Anyer Kidul',
    tooltip: 'Non-Aktif',
    coords: NONAKTIF_LABUAN_ANYER_POLYLINE,
  },
  {
    id: 'nonaktif-saketi-bayah',
    label: 'Saketi → Bayah',
    tooltip: 'Non-Aktif',
    coords: NONAKTIF_SAKETI_BAYAH_POLYLINE,
  },
];

/**
 * Percabangan Industri / Stabling Banten (OSM Krenceng–Anyerkidul):
 * St. Krenceng – Kawasan Industri Krakatau Steel – Stabling/Terminal Cigading (CIG)
 */
export const BANTEN_INDUSTRI_RAIL_POLYLINE: ReadonlyArray<LatLngPoint> = [
  {lat: -6.009839, lng: 106.023124}, // Stasiun Krenceng (KRC Junction)
  {lat: -6.009867, lng: 106.023026},
  {lat: -6.00996, lng: 106.022701},
  {lat: -6.010234, lng: 106.021741},
  {lat: -6.01034, lng: 106.021332}, // Wesel Percabangan Industri Krenceng (W1)
  {lat: -6.010571, lng: 106.020432}, // Lintasan JPL 282
  {lat: -6.011028, lng: 106.018894},
  {lat: -6.011485, lng: 106.017356},
  {lat: -6.011548, lng: 106.017119},
  {lat: -6.011674, lng: 106.016642},
  {lat: -6.012353, lng: 106.014197},
  {lat: -6.012444, lng: 106.013768},
  {lat: -6.012498, lng: 106.013427},
  {lat: -6.012549, lng: 106.013071},
  {lat: -6.012592, lng: 106.012507},
  {lat: -6.012597, lng: 106.012329},
  {lat: -6.012601, lng: 106.012079},
  {lat: -6.012552, lng: 106.009678},
  {lat: -6.012504, lng: 106.007276},
  {lat: -6.012475, lng: 106.005075},
  {lat: -6.012463, lng: 106.004663},
  {lat: -6.012459, lng: 106.004567},
  {lat: -6.012413, lng: 106.003071},
  {lat: -6.012425, lng: 106.002044},
  {lat: -6.012409, lng: 106.001697},
  {lat: -6.012322, lng: 106.001129},
  {lat: -6.012228, lng: 106.000694},
  {lat: -6.012152, lng: 106.000355},
  {lat: -6.012079, lng: 106.000068},
  {lat: -6.011776, lng: 105.999083},
  {lat: -6.011206, lng: 105.997099},
  {lat: -6.010636, lng: 105.995116},
  {lat: -6.010626, lng: 105.995082},
  {lat: -6.010573, lng: 105.994814},
  {lat: -6.010544, lng: 105.994576},
  {lat: -6.010536, lng: 105.994214},
  {lat: -6.01055, lng: 105.993792},
  {lat: -6.010603, lng: 105.993339},
  {lat: -6.010721, lng: 105.992456},
  {lat: -6.010918, lng: 105.99082},
  {lat: -6.011115, lng: 105.989184},
  {lat: -6.01143, lng: 105.986651}, // PJL Simpang Industri Cilegon Barat / Jl. Lingkar Selatan
  {lat: -6.011456, lng: 105.986437},
  {lat: -6.011483, lng: 105.986197},
  {lat: -6.011556, lng: 105.985817},
  {lat: -6.011721, lng: 105.985294},
  {lat: -6.011855, lng: 105.984961},
  {lat: -6.012411, lng: 105.983918},
  {lat: -6.013122, lng: 105.982535}, // Lintasan Kawasan Pabrik Baja / KIEC
  {lat: -6.014343, lng: 105.980198},
  {lat: -6.015036, lng: 105.978795},
  {lat: -6.015642, lng: 105.977621},
  {lat: -6.015939, lng: 105.976992},
  {lat: -6.016178, lng: 105.976474},
  {lat: -6.016849, lng: 105.974452},
  {lat: -6.017232, lng: 105.973301},
  {lat: -6.017636, lng: 105.972084},
  {lat: -6.01772, lng: 105.971769},
  {lat: -6.018173, lng: 105.970345},
  {lat: -6.018421, lng: 105.969572},
  {lat: -6.018643, lng: 105.968904},
  {lat: -6.018717, lng: 105.968713},
  {lat: -6.018809, lng: 105.968569},
  {lat: -6.01889, lng: 105.968468},
  {lat: -6.019032, lng: 105.968319}, // Pendekat Stabling Yard Cigading
  {lat: -6.020892, lng: 105.966397},
  {lat: -6.02235, lng: 105.964895},
  {lat: -6.02239, lng: 105.964853},
  {lat: -6.022796, lng: 105.964431}, // Stabling & Terminal Peti Kemas/Curah Cigading (CIG)
];

interface CorridorStationRaw {
  code: string;
  name: string;
  segment: TrainServiceType | 'JUNCTION';
  corridorGroup: RailCorridorGroup;
  lat: number;
  lng: number;
}

const RAW_CORRIDOR_EXTENDED_STATIONS: CorridorStationRaw[] = [
  {
    code: 'PR',
    name: 'Poris',
    segment: 'KRL_COMMUTER',
    corridorGroup: 'TANGERANG_BANDARA',
    lat: -6.169735,
    lng: 106.680752,
  },
  {
    code: 'BPR',
    name: 'Batu Ceper',
    segment: 'JUNCTION',
    corridorGroup: 'TANGERANG_BANDARA',
    lat: -6.172091,
    lng: 106.665307,
  },
  {
    code: 'TTI',
    name: 'Tanah Tinggi',
    segment: 'KRL_COMMUTER',
    corridorGroup: 'TANGERANG_BANDARA',
    lat: -6.175268,
    lng: 106.646055,
  },
  {
    code: 'TNG',
    name: 'Tangerang',
    segment: 'JUNCTION',
    corridorGroup: 'TANGERANG_BANDARA',
    lat: -6.176959,
    lng: 106.632015,
  },
  {
    code: 'BST',
    name: 'Bandara Soekarno-Hatta',
    segment: 'KA_BANDARA',
    corridorGroup: 'TANGERANG_BANDARA',
    lat: -6.127551,
    lng: 106.651817,
  },
  {
    code: 'DU',
    name: 'Duri',
    segment: 'JUNCTION',
    corridorGroup: 'TANGERANG_BANDARA',
    lat: -6.15528,
    lng: 106.801331,
  },
  {
    code: 'CIG',
    name: 'Cigading (Stabling Industri)',
    segment: 'KA_BARANG',
    corridorGroup: 'CABANG_INDUSTRI',
    lat: -6.022796,
    lng: 105.964431,
  },
];

interface CorridorPjlRaw {
  id: string;
  name: string;
  region: string;
  corridorGroup: RailCorridorGroup;
  lat: number;
  lng: number;
  trackKey: 'TANGERANG_MAIN' | 'BANDARA_BRANCH' | 'DURI_THB' | 'INDUSTRI_SPUR';
}

const RAW_EXTENDED_PJL_LIST: CorridorPjlRaw[] = [
  {
    id: 'pjl-poris',
    name: 'PJL Poris / Maulana Hasanudin',
    region: 'Kota Tangerang',
    corridorGroup: 'TANGERANG_BANDARA',
    lat: -6.169919,
    lng: 106.67972,
    trackKey: 'TANGERANG_MAIN',
  },
  {
    id: 'pjl-batu-ceper',
    name: 'PJL Batu Ceper / Daan Mogot',
    region: 'Kota Tangerang',
    corridorGroup: 'TANGERANG_BANDARA',
    lat: -6.172073,
    lng: 106.666331,
    trackKey: 'TANGERANG_MAIN',
  },
  {
    id: 'pjl-tanah-tinggi',
    name: 'PJL Tanah Tinggi / Benteng Betawi',
    region: 'Kota Tangerang',
    corridorGroup: 'TANGERANG_BANDARA',
    lat: -6.175533,
    lng: 106.644523,
    trackKey: 'TANGERANG_MAIN',
  },
  {
    id: 'pjl-tangerang',
    name: 'PJL Tangerang / Pasar Lama',
    region: 'Kota Tangerang',
    corridorGroup: 'TANGERANG_BANDARA',
    lat: -6.176946,
    lng: 106.634666,
    trackKey: 'TANGERANG_MAIN',
  },
  {
    id: 'pjl-perimeter-soetta',
    name: 'PJL Perimeter Selatan Soetta (M1)',
    region: 'Kota Tangerang · Bandara SHIA',
    corridorGroup: 'TANGERANG_BANDARA',
    lat: -6.151745,
    lng: 106.660154,
    trackKey: 'BANDARA_BRANCH',
  },
  {
    id: 'pjl-rawa-buaya',
    name: 'PJL Rawa Buaya / Lingkar Luar Barat',
    region: 'Jakarta Barat',
    corridorGroup: 'TANGERANG_BANDARA',
    lat: -6.16259,
    lng: 106.723802,
    trackKey: 'DURI_THB',
  },
  {
    id: 'pjl-pesing',
    name: 'PJL Pesing / JPL 7 Daan Mogot',
    region: 'Jakarta Barat',
    corridorGroup: 'TANGERANG_BANDARA',
    lat: -6.161223,
    lng: 106.771589,
    trackKey: 'DURI_THB',
  },
  {
    id: 'pjl-grogol',
    name: 'PJL Grogol / JPL 3A Latumeten',
    region: 'Jakarta Barat',
    corridorGroup: 'TANGERANG_BANDARA',
    lat: -6.162156,
    lng: 106.789373,
    trackKey: 'DURI_THB',
  },
  {
    id: 'pjl-duri',
    name: 'PJL Duri / Jembatan Besi',
    region: 'Jakarta Barat',
    corridorGroup: 'TANGERANG_BANDARA',
    lat: -6.157472,
    lng: 106.801393,
    trackKey: 'DURI_THB',
  },
  {
    id: 'pjl-industri-krenceng',
    name: 'PJL Simpang Industri Krenceng–Cigading',
    region: 'Kota Cilegon',
    corridorGroup: 'CABANG_INDUSTRI',
    lat: -6.01143,
    lng: 105.986651,
    trackKey: 'INDUSTRI_SPUR',
  },
];

interface PolylineVertex extends LatLngPoint {
  routeMeters: number;
}

function haversineMetersLocal(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function computeBearingDegLocal(from: LatLngPoint, to: LatLngPoint): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function buildVertices(coords: ReadonlyArray<LatLngPoint>): PolylineVertex[] {
  const vertices: PolylineVertex[] = [];
  let cumulative = 0;
  for (let i = 0; i < coords.length; i++) {
    const pt = coords[i];
    if (i > 0) {
      cumulative += haversineMetersLocal(vertices[i - 1], pt);
    }
    vertices.push({lat: pt.lat, lng: pt.lng, routeMeters: cumulative});
  }
  return vertices;
}

function interpolateOnVertices(
  verts: PolylineVertex[],
  distanceMeters: number,
  forward: boolean
): {lat: number; lng: number; bearingDeg: number} {
  if (verts.length === 0) return {lat: -6.171, lng: 106.663, bearingDeg: 270};
  const total = verts[verts.length - 1].routeMeters;
  const clamped = Math.max(0, Math.min(total, distanceMeters));

  for (let i = 0; i < verts.length - 1; i++) {
    const a = verts[i];
    const b = verts[i + 1];
    if (clamped >= a.routeMeters && clamped <= b.routeMeters) {
      const span = b.routeMeters - a.routeMeters;
      const t = span > 0.001 ? Math.max(0, Math.min(1, (clamped - a.routeMeters) / span)) : 0;
      return {
        lat: a.lat + t * (b.lat - a.lat),
        lng: a.lng + t * (b.lng - a.lng),
        bearingDeg: forward ? computeBearingDegLocal(a, b) : computeBearingDegLocal(b, a),
      };
    }
  }
  const last = verts[verts.length - 1];
  const prev = verts[Math.max(0, verts.length - 2)];
  return {
    lat: last.lat,
    lng: last.lng,
    bearingDeg: forward ? computeBearingDegLocal(prev, last) : computeBearingDegLocal(last, prev),
  };
}

function projectOntoVertices(
  verts: PolylineVertex[],
  point: LatLngPoint
): {projectedLat: number; projectedLng: number; routeMeters: number; distanceToTrackMeters: number} {
  if (verts.length < 2) {
    return {
      projectedLat: point.lat,
      projectedLng: point.lng,
      routeMeters: 0,
      distanceToTrackMeters: 0,
    };
  }
  const cosLat = Math.cos((point.lat * Math.PI) / 180);
  let bestDistSq = Infinity;
  let bestLat = point.lat;
  let bestLng = point.lng;
  let bestMeters = 0;

  for (let i = 0; i < verts.length - 1; i++) {
    const a = verts[i];
    const b = verts[i + 1];
    const ax = a.lng * cosLat;
    const ay = a.lat;
    const bx = b.lng * cosLat;
    const by = b.lat;
    const px = point.lng * cosLat;
    const py = point.lat;
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    const t =
      lenSq > 1e-12 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq)) : 0;
    const plat = a.lat + t * (b.lat - a.lat);
    const plng = a.lng + t * (b.lng - a.lng);
    const dLat = plat - point.lat;
    const dLng = (plng - point.lng) * cosLat;
    const dSq = dLat * dLat + dLng * dLng;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestLat = plat;
      bestLng = plng;
      bestMeters = a.routeMeters + t * (b.routeMeters - a.routeMeters);
    }
  }

  return {
    projectedLat: bestLat,
    projectedLng: bestLng,
    routeMeters: bestMeters,
    distanceToTrackMeters: haversineMetersLocal(point, {lat: bestLat, lng: bestLng}),
  };
}

const BANTEN_MAIN_VERTS = buildVertices(
  BANTEN_RAIL_COORDINATES.map(([lat, lng]) => ({lat, lng}))
);
const TANGERANG_MAIN_VERTS = buildVertices(TANGERANG_MAIN_RAIL_POLYLINE);
const BANDARA_BRANCH_VERTS = buildVertices(BANDARA_SOETTA_RAIL_POLYLINE);
const DURI_THB_VERTS = buildVertices(DURI_TANAH_ABANG_RAIL_POLYLINE);
const INDUSTRI_SPUR_VERTS = buildVertices(BANTEN_INDUSTRI_RAIL_POLYLINE);

// Composite paths for seamless corridor simulation
// 1. Poris -> Batu Ceper -> Bandara Soetta (dynamically split at Batu Ceper junction vertex)
const BPR_JUNCTION_INDEX_IN_TANGERANG = (() => {
  const junctionPt = BANDARA_SOETTA_RAIL_POLYLINE[0];
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < TANGERANG_MAIN_RAIL_POLYLINE.length; i++) {
    const d = haversineMetersLocal(TANGERANG_MAIN_RAIL_POLYLINE[i], junctionPt);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
})();
const PORIS_TO_SOETTA_COORDS: LatLngPoint[] = [
  ...TANGERANG_MAIN_RAIL_POLYLINE.slice(0, BPR_JUNCTION_INDEX_IN_TANGERANG + 1),
  ...BANDARA_SOETTA_RAIL_POLYLINE.slice(1),
];
const PORIS_TO_SOETTA_VERTS = buildVertices(PORIS_TO_SOETTA_COORDS);

// 1b. Bandara Soetta (BST) -> Batu Ceper (BPR) -> Kalideres -> Duri (DU) -> Tanah Abang (THB)
const SOETTA_TO_THB_COORDS: LatLngPoint[] = [
  ...[...BANDARA_SOETTA_RAIL_POLYLINE].reverse(),
  ...[...TANGERANG_MAIN_RAIL_POLYLINE.slice(0, BPR_JUNCTION_INDEX_IN_TANGERANG)].reverse(),
  ...DURI_TANAH_ABANG_RAIL_POLYLINE.slice(1),
];
const SOETTA_TO_THB_VERTS = buildVertices(SOETTA_TO_THB_COORDS);

// 2. Rangkasbitung / Serang -> Krenceng -> Cigading Industrial Spur
const KRC_INDEX_IN_MAIN =
  BANTEN_RAIL_KRC_INDEX > BANTEN_RAIL_RK_INDEX &&
  BANTEN_RAIL_KRC_INDEX < BANTEN_RAIL_COORDINATES.length
    ? BANTEN_RAIL_KRC_INDEX
    : BANTEN_RAIL_COORDINATES.findIndex(
        ([lat, lng]) => Math.abs(lat - -6.009839) < 0.002 && Math.abs(lng - 106.023124) < 0.002
      );
const RK_INDEX_IN_MAIN = BANTEN_RAIL_RK_INDEX;
const SERANG_TO_CIGADING_COORDS: LatLngPoint[] = [
  ...BANTEN_RAIL_COORDINATES.slice(
    RK_INDEX_IN_MAIN,
    KRC_INDEX_IN_MAIN > RK_INDEX_IN_MAIN
      ? KRC_INDEX_IN_MAIN + 1
      : BANTEN_RAIL_COORDINATES.length - 8
  ).map(([lat, lng]) => ({lat, lng})),
  ...BANTEN_INDUSTRI_RAIL_POLYLINE.slice(1),
];
const SERANG_TO_CIGADING_VERTS = buildVertices(SERANG_TO_CIGADING_COORDS);

export function resolveExtendedCorridorStations(
  pointOverrides?: RailwayPointOverrideMap
): RailwayStation[] {
  return RAW_CORRIDOR_EXTENDED_STATIONS.map((raw) => {
    const verts =
      raw.corridorGroup === 'CABANG_INDUSTRI'
        ? INDUSTRI_SPUR_VERTS
        : raw.code === 'BST'
          ? BANDARA_BRANCH_VERTS
          : raw.code === 'DU'
            ? DURI_THB_VERTS
            : TANGERANG_MAIN_VERTS;
    const override = pointOverrides?.[getStationOverrideDocId(raw.code)];
    const lat = override ? override.lat : raw.lat;
    const lng = override ? override.lng : raw.lng;
    const proj = projectOntoVertices(verts, {lat, lng});
    return {
      code: raw.code,
      name: raw.name,
      segment: raw.segment,
      corridorGroup: raw.corridorGroup,
      lat,
      lng,
      defaultLat: raw.lat,
      defaultLng: raw.lng,
      isOverridden: Boolean(override),
      routeMeters: proj.routeMeters,
    };
  });
}

export function resolveExtendedCorridorPjlList(
  pointOverrides?: RailwayPointOverrideMap
): Array<PosPjlMaster & {trackKey: CorridorPjlRaw['trackKey']}> {
  return RAW_EXTENDED_PJL_LIST.map((raw) => {
    const verts =
      raw.trackKey === 'BANDARA_BRANCH'
        ? BANDARA_BRANCH_VERTS
        : raw.trackKey === 'DURI_THB'
          ? DURI_THB_VERTS
          : raw.trackKey === 'INDUSTRI_SPUR'
            ? INDUSTRI_SPUR_VERTS
            : TANGERANG_MAIN_VERTS;
    const override = pointOverrides?.[getPjlOverrideDocId(raw.id)];
    const lat = override ? override.lat : raw.lat;
    const lng = override ? override.lng : raw.lng;
    const proj = projectOntoVertices(verts, {lat, lng});
    return {
      id: raw.id,
      name: raw.name,
      region: raw.region,
      corridorGroup: raw.corridorGroup,
      lat,
      lng,
      defaultLat: raw.lat,
      defaultLng: raw.lng,
      isOverridden: Boolean(override),
      projectedLat: proj.projectedLat,
      projectedLng: proj.projectedLng,
      routeMeters: proj.routeMeters,
      trackKey: raw.trackKey,
    };
  });
}

export const ALL_PJL_CORRIDOR_OPTIONS: ReadonlyArray<{
  id: string;
  name: string;
  region: string;
  corridorGroup: RailCorridorGroup;
  lat: number;
  lng: number;
}> = [
  ...RAW_EXTENDED_PJL_LIST.map((p) => ({
    id: p.id,
    name: p.name,
    region: p.region,
    corridorGroup: p.corridorGroup,
    lat: p.lat,
    lng: p.lng,
  })),
];

export function estimateRoadQueueImpact(
  serviceType: TrainServiceType,
  cargoCategory?: FreightCargoCategory,
  manualSeverity?: 'RENDAH' | 'SEDANG' | 'TINGGI'
): RoadQueueImpactEstimate {
  const severity: 'RENDAH' | 'SEDANG' | 'TINGGI' =
    manualSeverity ??
    (serviceType === 'LANGSIR_KHUSUS' || cargoCategory === 'Langsir / Khusus'
      ? 'TINGGI'
      : serviceType === 'KA_BARANG'
        ? cargoCategory === 'Peti Kemas' || cargoCategory === 'Curah / Baja'
          ? 'TINGGI'
          : 'SEDANG'
        : serviceType === 'LOKAL_MERAK'
          ? 'SEDANG'
          : 'RENDAH');

  if (severity === 'TINGGI') {
    return {
      severity: 'TINGGI',
      queueMetersMin: 400,
      queueMetersMax: 850,
      delayMinutesMin: 5,
      delayMinutesMax: 8,
      summaryText: 'Antrean jalan raya est. ±400–850 m (tunda 5–8 mnt)',
    };
  }
  if (severity === 'SEDANG') {
    return {
      severity: 'SEDANG',
      queueMetersMin: 180,
      queueMetersMax: 420,
      delayMinutesMin: 2,
      delayMinutesMax: 5,
      summaryText: 'Antrean jalan raya est. ±180–420 m (tunda 2–5 mnt)',
    };
  }
  return {
    severity: 'RENDAH',
    queueMetersMin: 80,
    queueMetersMax: 180,
    delayMinutesMin: 1,
    delayMinutesMax: 2,
    summaryText: 'Antrean jalan raya est. ±80–180 m (tunda 1–2 mnt)',
  };
}

interface CyclicTrackSimulationDef {
  tripId: string;
  trainNumber: string;
  trainName: string;
  serviceType: TrainServiceType;
  corridorGroup: RailCorridorGroup;
  verts: PolylineVertex[];
  originName: string;
  destinationName: string;
  routeLabel: string;
  directionLabelForward: string;
  directionLabelReverse: string;
  speedKmh: number;
  cycleSeconds: number;
  phaseOffsetSeconds: number;
  dwellSeconds: number;
  isFreight: boolean;
  isSimulation: boolean;
  cargoCategory?: FreightCargoCategory;
  simulationTag?: string;
  scenarioMatch: Array<'PASSENGER' | FreightSimScenario>;
  waypointNames: Array<{ratio: number; name: string}>;
}

const CYCLIC_CORRIDOR_DEFS: CyclicTrackSimulationDef[] = [
  // --- Regular Tangerang & Bandara Soetta Passenger Trains (always visible when railwayLayerEnabled) ---
  {
    tripId: 'tng-krl-1904',
    trainNumber: 'CL 1904',
    trainName: 'KRL Tangerang Line',
    serviceType: 'KRL_COMMUTER',
    corridorGroup: 'TANGERANG_BANDARA',
    verts: TANGERANG_MAIN_VERTS,
    originName: 'Poris / Duri',
    destinationName: 'Tangerang',
    routeLabel: 'Poris – Batu Ceper – Tangerang',
    directionLabelForward: 'Ke Tangerang',
    directionLabelReverse: 'Ke Poris / Duri',
    speedKmh: 48,
    cycleSeconds: 1500,
    phaseOffsetSeconds: 120,
    dwellSeconds: 75,
    isFreight: false,
    isSimulation: false,
    scenarioMatch: ['PASSENGER'],
    waypointNames: [
      {ratio: 0.0, name: 'Poris'},
      {ratio: 0.343, name: 'Poris'},
      {ratio: 0.551, name: 'Batu Ceper'},
      {ratio: 0.811, name: 'Tanah Tinggi'},
      {ratio: 1.0, name: 'Tangerang'},
    ],
  },
  {
    tripId: 'tng-krl-1915',
    trainNumber: 'CL 1915',
    trainName: 'KRL Tangerang Line',
    serviceType: 'KRL_COMMUTER',
    corridorGroup: 'TANGERANG_BANDARA',
    verts: TANGERANG_MAIN_VERTS,
    originName: 'Tangerang',
    destinationName: 'Poris / Duri',
    routeLabel: 'Tangerang – Batu Ceper – Poris',
    directionLabelForward: 'Ke Tangerang',
    directionLabelReverse: 'Ke Poris / Duri',
    speedKmh: 48,
    cycleSeconds: 1500,
    phaseOffsetSeconds: 870,
    dwellSeconds: 75,
    isFreight: false,
    isSimulation: false,
    scenarioMatch: ['PASSENGER'],
    waypointNames: [
      {ratio: 0.0, name: 'Poris'},
      {ratio: 0.343, name: 'Poris'},
      {ratio: 0.551, name: 'Batu Ceper'},
      {ratio: 0.811, name: 'Tanah Tinggi'},
      {ratio: 1.0, name: 'Tangerang'},
    ],
  },
  {
    tripId: 'shia-ars-812',
    trainNumber: 'KA 812A',
    trainName: 'KA Bandara Soekarno-Hatta',
    serviceType: 'KA_BANDARA',
    corridorGroup: 'TANGERANG_BANDARA',
    verts: SOETTA_TO_THB_VERTS,
    originName: 'Bandara Soetta (BST)',
    destinationName: 'Tanah Abang (THB)',
    routeLabel: 'Bandara Soetta → Batu Ceper → Duri → Tanah Abang',
    directionLabelForward: 'Ke Tanah Abang',
    directionLabelReverse: 'Ke Bandara Soetta',
    speedKmh: 62,
    cycleSeconds: 3840,
    phaseOffsetSeconds: 320,
    dwellSeconds: 120,
    isFreight: false,
    isSimulation: false,
    scenarioMatch: ['PASSENGER'],
    waypointNames: [
      {ratio: 0.0, name: 'Bandara Soetta (BST)'},
      {ratio: 0.231, name: 'PJL Perimeter SHIA'},
      {ratio: 0.38, name: 'Batu Ceper'},
      {ratio: 0.433, name: 'Poris'},
      {ratio: 0.589, name: 'Rawa Buaya'},
      {ratio: 0.761, name: 'Pesing'},
      {ratio: 0.824, name: 'Grogol'},
      {ratio: 0.883, name: 'Duri'},
      {ratio: 1.0, name: 'Tanah Abang'},
    ],
  },
  {
    tripId: 'shia-ars-815',
    trainNumber: 'KA 815A',
    trainName: 'KA Bandara Soekarno-Hatta',
    serviceType: 'KA_BANDARA',
    corridorGroup: 'TANGERANG_BANDARA',
    verts: SOETTA_TO_THB_VERTS,
    originName: 'Tanah Abang (THB)',
    destinationName: 'Bandara Soetta (BST)',
    routeLabel: 'Tanah Abang → Duri → Batu Ceper → Bandara Soetta',
    directionLabelForward: 'Ke Tanah Abang',
    directionLabelReverse: 'Ke Bandara Soetta',
    speedKmh: 62,
    cycleSeconds: 3840,
    phaseOffsetSeconds: 2240,
    dwellSeconds: 120,
    isFreight: false,
    isSimulation: false,
    scenarioMatch: ['PASSENGER'],
    waypointNames: [
      {ratio: 0.0, name: 'Bandara Soetta (BST)'},
      {ratio: 0.231, name: 'PJL Perimeter SHIA'},
      {ratio: 0.38, name: 'Batu Ceper'},
      {ratio: 0.433, name: 'Poris'},
      {ratio: 0.589, name: 'Rawa Buaya'},
      {ratio: 0.761, name: 'Pesing'},
      {ratio: 0.824, name: 'Grogol'},
      {ratio: 0.883, name: 'Duri'},
      {ratio: 1.0, name: 'Tanah Abang'},
    ],
  },

  // --- Freight Train & Special/Shunting Simulations (Banten Utama + Cabang Industri + Tangerang/Soetta) ---
  {
    tripId: 'sim-ka-2501f',
    trainNumber: 'KA 2501F',
    trainName: 'KA Barang Baja & Curah',
    serviceType: 'KA_BARANG',
    corridorGroup: 'CABANG_INDUSTRI',
    verts: SERANG_TO_CIGADING_VERTS,
    originName: 'Rangkasbitung',
    destinationName: 'Cigading (Industri)',
    routeLabel: 'Rangkasbitung – Serang – Krenceng – Cigading',
    directionLabelForward: 'Ke Cigading (Industri)',
    directionLabelReverse: 'Ke Serang / Rangkasbitung',
    speedKmh: 44,
    cycleSeconds: 4200,
    phaseOffsetSeconds: 580,
    dwellSeconds: 120,
    isFreight: true,
    isSimulation: true,
    cargoCategory: 'Curah / Baja',
    simulationTag: 'Simulasi KA Barang',
    scenarioMatch: ['ALL_SIM', 'UJI_COBA'],
    waypointNames: [
      {ratio: 0.0, name: 'Rangkasbitung'},
      {ratio: 0.51, name: 'Serang'},
      {ratio: 0.851, name: 'Cilegon'},
      {ratio: 0.895, name: 'Krenceng'},
      {ratio: 1.0, name: 'Cigading'},
    ],
  },
  {
    tripId: 'sim-ka-2504f',
    trainNumber: 'KA 2504F',
    trainName: 'KA Barang Peti Kemas',
    serviceType: 'KA_BARANG',
    corridorGroup: 'BANTEN_UTAMA',
    verts: BANTEN_MAIN_VERTS,
    originName: 'Merak / Krenceng',
    destinationName: 'Tanah Abang / Nambo',
    routeLabel: 'Merak – Cilegon – Serang – Rangkasbitung – Parung Panjang',
    directionLabelForward: 'Ke Merak',
    directionLabelReverse: 'Ke Jakarta / Nambo',
    speedKmh: 46,
    cycleSeconds: 6600,
    phaseOffsetSeconds: 3900,
    dwellSeconds: 140,
    isFreight: true,
    isSimulation: true,
    cargoCategory: 'Peti Kemas',
    simulationTag: 'KA Barang',
    scenarioMatch: ['ALL_SIM', 'UJI_COBA'],
    waypointNames: [
      {ratio: 0.0, name: 'Tanah Abang'},
      {ratio: 0.164, name: 'Serpong'},
      {ratio: 0.515, name: 'Rangkasbitung'},
      {ratio: 0.752, name: 'Serang'},
      {ratio: 0.911, name: 'Cilegon'},
      {ratio: 1.0, name: 'Merak'},
    ],
  },
  {
    tripId: 'sim-klb-10402',
    trainNumber: 'KLB 10402',
    trainName: 'KA Barang Logistik (Uji Coba)',
    serviceType: 'KA_BARANG',
    corridorGroup: 'TANGERANG_BANDARA',
    verts: PORIS_TO_SOETTA_VERTS,
    originName: 'Poris',
    destinationName: 'Bandara Soetta (Kargo)',
    routeLabel: 'Poris – Batu Ceper – Kargo Bandara SHIA',
    directionLabelForward: 'Ke Bandara SHIA',
    directionLabelReverse: 'Ke Poris / Duri',
    speedKmh: 40,
    cycleSeconds: 1920,
    phaseOffsetSeconds: 980,
    dwellSeconds: 110,
    isFreight: true,
    isSimulation: true,
    cargoCategory: 'Logistik',
    simulationTag: 'Simulasi Uji Coba',
    scenarioMatch: ['ALL_SIM', 'UJI_COBA'],
    waypointNames: [
      {ratio: 0.0, name: 'Poris'},
      {ratio: 0.279, name: 'Batu Ceper'},
      {ratio: 0.561, name: 'PJL Perimeter SHIA'},
      {ratio: 1.0, name: 'Bandara Soetta'},
    ],
  },
  {
    tripId: 'sim-lgs-01',
    trainNumber: 'LGS-01',
    trainName: 'Langsir Industri Krenceng–Cigading',
    serviceType: 'LANGSIR_KHUSUS',
    corridorGroup: 'CABANG_INDUSTRI',
    verts: INDUSTRI_SPUR_VERTS,
    originName: 'St. Krenceng',
    destinationName: 'Stabling Cigading',
    routeLabel: 'Krenceng ↔ PJL Industri ↔ Stabling Cigading',
    directionLabelForward: 'Ke Cigading (Langsir)',
    directionLabelReverse: 'Ke Krenceng (Langsir)',
    speedKmh: 24,
    cycleSeconds: 1320,
    phaseOffsetSeconds: 240,
    dwellSeconds: 95,
    isFreight: true,
    isSimulation: true,
    cargoCategory: 'Langsir / Khusus',
    simulationTag: 'Khusus · Langsir',
    scenarioMatch: ['ALL_SIM', 'LANGSIRAN_KHUSUS'],
    waypointNames: [
      {ratio: 0.0, name: 'Krenceng'},
      {ratio: 0.594, name: 'PJL Industri Krenceng'},
      {ratio: 1.0, name: 'Cigading'},
    ],
  },
  {
    tripId: 'sim-lgs-02',
    trainNumber: 'LGS-02',
    trainName: 'Langsir Khusus Tangerang–Batu Ceper',
    serviceType: 'LANGSIR_KHUSUS',
    corridorGroup: 'TANGERANG_BANDARA',
    verts: TANGERANG_MAIN_VERTS,
    originName: 'Batu Ceper',
    destinationName: 'Stabling Tangerang',
    routeLabel: 'Batu Ceper ↔ Tanah Tinggi ↔ Tangerang',
    directionLabelForward: 'Ke Tangerang (Langsir)',
    directionLabelReverse: 'Ke Batu Ceper (Langsir)',
    speedKmh: 26,
    cycleSeconds: 1440,
    phaseOffsetSeconds: 510,
    dwellSeconds: 90,
    isFreight: true,
    isSimulation: true,
    cargoCategory: 'Langsir / Khusus',
    simulationTag: 'Khusus · Langsir',
    scenarioMatch: ['ALL_SIM', 'LANGSIRAN_KHUSUS'],
    waypointNames: [
      {ratio: 0.0, name: 'Poris'},
      {ratio: 0.551, name: 'Batu Ceper'},
      {ratio: 0.811, name: 'Tanah Tinggi'},
      {ratio: 1.0, name: 'Tangerang'},
    ],
  },
];

function evaluateCyclicTrain(
  def: CyclicTrackSimulationDef,
  wibSecondsOfDay: number
): ActiveTrainPrediction {
  const totalLen = def.verts[def.verts.length - 1]?.routeMeters || 1000;
  const halfCycle = Math.max(240, Math.floor(def.cycleSeconds / 2));
  const moveSec = Math.max(120, halfCycle - def.dwellSeconds);
  const cycPos = ((wibSecondsOfDay + def.phaseOffsetSeconds) % def.cycleSeconds + def.cycleSeconds) % def.cycleSeconds;

  const isForward = cycPos < halfCycle;
  const localSec = isForward ? cycPos : cycPos - halfCycle;
  const isDwelling = localSec >= moveSec;

  const rawAlpha = isDwelling ? 1 : Math.max(0, Math.min(1, localSec / moveSec));
  const trackRatio = isForward ? rawAlpha : 1 - rawAlpha;
  const routeMeters = trackRatio * totalLen;
  const pos = interpolateOnVertices(def.verts, routeMeters, isForward);

  const nextWaypoint = isForward
    ? def.waypointNames.find((w) => w.ratio > trackRatio + 0.02) ||
      def.waypointNames[def.waypointNames.length - 1]
    : [...def.waypointNames].reverse().find((w) => w.ratio < trackRatio - 0.02) ||
      def.waypointNames[0];

  const remainingRatio = Math.max(0.01, Math.abs(nextWaypoint.ratio - trackRatio));
  const etaSec = isDwelling
    ? Math.max(10, halfCycle - localSec)
    : Math.max(12, Math.round((remainingRatio * totalLen) / ((def.speedKmh * 1000) / 3600)));

  const currentStation = isDwelling
    ? isForward
      ? def.destinationName
      : def.originName
    : null;

  const isLokalMerak = def.serviceType === 'LOKAL_MERAK';
  const merakDirection = isLokalMerak ? (isForward ? 'RK_TO_MRK' : 'MRK_TO_RK') : undefined;
  const canonicalMerak = merakDirection ? getCanonicalMerakRouteInfo(merakDirection) : null;

  return {
    tripId: def.tripId,
    trainNumber: def.trainNumber,
    trainName: def.trainName,
    serviceType: def.serviceType,
    direction: canonicalMerak ? canonicalMerak.direction : isForward ? 'TO_MERAK' : 'TO_JAKARTA',
    merakDirection,
    directionLabel: canonicalMerak
      ? canonicalMerak.directionLabel
      : isForward
        ? def.directionLabelForward
        : def.directionLabelReverse,
    corridorGroup: def.corridorGroup,
    originName: canonicalMerak
      ? canonicalMerak.originName
      : isForward
        ? def.originName
        : def.destinationName,
    destinationName: canonicalMerak
      ? canonicalMerak.destinationName
      : isForward
        ? def.destinationName
        : def.originName,
    routeLabel: canonicalMerak ? canonicalMerak.routeLabel : def.routeLabel,
    status: isDwelling ? 'AT_STATION' : 'IN_TRANSIT',
    lat: pos.lat,
    lng: pos.lng,
    routeMeters,
    bearingDeg: pos.bearingDeg,
    estimatedSpeedKmh: isDwelling ? 0 : def.speedKmh,
    currentStationName: currentStation,
    nextStationName: nextWaypoint.name,
    nextStationEtaSec: etaSec,
    progressPercent: Math.round(rawAlpha * 100),
    departureTimeText: formatSecToHhMm(wibSecondsOfDay - localSec),
    arrivalTimeText: formatSecToHhMm(wibSecondsOfDay + Math.max(60, moveSec - localSec)),
    isFreight: def.isFreight,
    isSimulation: def.isSimulation,
    cargoCategory: def.cargoCategory,
    simulationTag: def.simulationTag,
    roadQueueEstimate: estimateRoadQueueImpact(def.serviceType, def.cargoCategory),
  };
}

export function computeRoadBearingMatch(
  trainPos: LatLngPoint,
  trainBearingDeg: number,
  pjlPos: LatLngPoint
): boolean {
  const bearingToPjl = computeBearingDegLocal(trainPos, pjlPos);
  const diff = Math.abs(((bearingToPjl - trainBearingDeg + 540) % 360) - 180);
  return diff <= 85;
}

const FREIGHT_PREFIX_REGEX = /^\[(KA BARANG|LANGSIRAN)\]\s*/i;
const ACTIVE_FIELD_REPORT_WINDOW_MS = 90 * 60 * 1000;

export function buildFreightFieldReportPayload(params: {
  cargoCategory: FreightCargoCategory;
  trainCode: string;
  pjlId: string | null;
  pjlName: string;
  directionText: string;
  queueSeverity: 'RENDAH' | 'SEDANG' | 'TINGGI';
  lat: number;
  lng: number;
  notes: string;
}): {
  templateLabel: string;
  message: string;
  corridorName: string;
  reportLat: number;
  reportLng: number;
} {
  const isShunting = params.cargoCategory === 'Langsir / Khusus';
  const tagPrefix = isShunting ? '[LANGSIRAN]' : '[KA BARANG]';
  const code = params.trainCode.trim() || (isShunting ? 'LGS-KHUSUS' : 'KA BARANG');
  const queueEst = estimateRoadQueueImpact(
    isShunting ? 'LANGSIR_KHUSUS' : 'KA_BARANG',
    params.cargoCategory,
    params.queueSeverity
  );
  const templateLabel = (
    isShunting ? 'Langsiran / Pergerakan Khusus' : `KA Barang · ${params.cargoCategory}`
  ).slice(0, 80);

  const noteSnippet = params.notes.trim() ? ` Catatan: ${params.notes.trim()}` : '';
  const message = `${tagPrefix} ${code} (${params.cargoCategory}) melintas di ${params.pjlName} arah ${params.directionText}. ${queueEst.summaryText}.${noteSnippet}`.slice(
    0,
    395
  );

  return {
    templateLabel,
    message,
    corridorName: params.pjlName.slice(0, 115),
    reportLat: Number(params.lat.toFixed(6)),
    reportLng: Number(params.lng.toFixed(6)),
  };
}

export function extractFreightFieldReports(
  poskoChats: PoskoChatMessage[] = [],
  allPjlList: PosPjlMaster[] = [],
  poskos: Posko[] = []
): FreightFieldReportRecord[] {
  const nowMs = Date.now();
  const poskoMap = new Map<string, Posko>();
  for (const p of poskos) poskoMap.set(p.id, p);

  const results: FreightFieldReportRecord[] = [];
  for (const msg of poskoChats) {
    const rawText = (msg.message || '').trim();
    const tpl = (msg.templateLabel || '').trim();
    const isFreightMsg =
      FREIGHT_PREFIX_REGEX.test(rawText) ||
      tpl.startsWith('KA Barang') ||
      tpl.startsWith('Langsiran');
    if (!isFreightMsg) continue;

    const posko = poskoMap.get(msg.poskoId);
    const lat =
      typeof msg.reportLat === 'number'
        ? msg.reportLat
        : posko?.lat ?? -6.171;
    const lng =
      typeof msg.reportLng === 'number'
        ? msg.reportLng
        : posko?.lng ?? 106.6634;

    // Match nearest PJL within 1200m
    let matchedPjl: PosPjlMaster | null = null;
    let bestMeters = 1200;
    for (const pjl of allPjlList) {
      const d = haversineMetersLocal({lat, lng}, {lat: pjl.lat, lng: pjl.lng});
      if (d <= bestMeters) {
        bestMeters = d;
        matchedPjl = pjl;
      }
    }

    const isShunting =
      rawText.toUpperCase().startsWith('[LANGSIRAN]') ||
      tpl.toLowerCase().includes('langsir');

    let cargoCategory: FreightCargoCategory = isShunting ? 'Langsir / Khusus' : 'Logistik';
    if (/peti kemas/i.test(rawText) || /peti kemas/i.test(tpl)) cargoCategory = 'Peti Kemas';
    else if (/curah|baja|batu/i.test(rawText) || /curah/i.test(tpl)) cargoCategory = 'Curah / Baja';
    else if (/logistik/i.test(rawText) || /logistik/i.test(tpl)) cargoCategory = 'Logistik';
    else if (isShunting) cargoCategory = 'Langsir / Khusus';

    const codeMatch = rawText.match(/^\[(?:KA BARANG|LANGSIRAN)\]\s*([A-Z0-9-]{3,14})/i);
    const trainCode = codeMatch?.[1]?.toUpperCase() || (isShunting ? 'LGS-01' : 'KA BARANG');

    const dirMatch = rawText.match(/arah\s+([^.]+)\./i);
    const directionText = dirMatch?.[1]?.trim() || 'Lintas Koridor';

    const severity: 'RENDAH' | 'SEDANG' | 'TINGGI' = /400–850|5–8 mnt|tinggi/i.test(rawText)
      ? 'TINGGI'
      : /180–420|2–5 mnt|sedang/i.test(rawText)
        ? 'SEDANG'
        : isShunting || cargoCategory === 'Peti Kemas'
          ? 'TINGGI'
          : 'SEDANG';

    const createdAtMs = msg.createdAt?.toMillis?.() ?? nowMs;
    const isActiveAlert = nowMs - createdAtMs <= ACTIVE_FIELD_REPORT_WINDOW_MS;

    results.push({
      id: `freight-rep-${msg.id}`,
      chatId: msg.id,
      poskoId: msg.poskoId,
      poskoCode: msg.poskoCode || posko?.code || 'POSKO',
      poskoName: msg.poskoName || posko?.name || 'Posko Dishub',
      senderLabel: formatChatSenderLabel(msg),
      corridorName: msg.corridorName || matchedPjl?.name || posko?.corridor || 'Jalur Rel Banten',
      pjlId: matchedPjl?.id ?? null,
      pjlName: matchedPjl?.name || msg.corridorName || posko?.name || 'Perlintasan Rel',
      cargoCategory,
      trainCode,
      directionText,
      queueImpact: estimateRoadQueueImpact(
        isShunting ? 'LANGSIR_KHUSUS' : 'KA_BARANG',
        cargoCategory,
        severity
      ),
      lat,
      lng,
      notes: rawText.replace(FREIGHT_PREFIX_REGEX, '').trim(),
      createdAtMs,
      relativeTimeText: formatRelativeTimeId(msg.createdAt, nowMs),
      isActiveAlert,
    });
  }

  return results.sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function buildFreightScheduleTripsForModal(
  freightSimEnabled: boolean,
  scenario: FreightSimScenario
): TrainScheduleTrip[] {
  if (!freightSimEnabled) return [];
  const defs = CYCLIC_CORRIDOR_DEFS.filter(
    (d) => d.isFreight && d.scenarioMatch.includes(scenario)
  );
  const nowSec = Math.floor(Date.now() / 1000) % 86400;
  return defs.map((d) => ({
    id: d.tripId,
    trainNumber: d.trainNumber,
    trainName: d.trainName,
    serviceType: d.serviceType,
    direction: 'TO_MERAK',
    corridorGroup: d.corridorGroup,
    originName: d.originName,
    destinationName: d.destinationName,
    routeLabel: d.routeLabel,
    isFreight: true,
    isSimulation: true,
    cargoCategory: d.cargoCategory,
    stops: [
      {
        stationCode: d.originName.slice(0, 3).toUpperCase(),
        stationName: d.originName,
        lat: d.verts[0].lat,
        lng: d.verts[0].lng,
        routeMeters: 0,
        arrivalSec: nowSec,
        departureSec: nowSec,
      },
      {
        stationCode: d.destinationName.slice(0, 3).toUpperCase(),
        stationName: d.destinationName,
        lat: d.verts[d.verts.length - 1].lat,
        lng: d.verts[d.verts.length - 1].lng,
        routeMeters: d.verts[d.verts.length - 1].routeMeters,
        arrivalSec: nowSec + 1800,
        departureSec: nowSec + 1800,
      },
    ],
  }));
}

export function enrichRailwaySnapshotWithTangerangAndFreight(
  base: RailwayPredictionSnapshot,
  options: {
    freightLayerEnabled?: boolean;
    freightSimEnabled?: boolean;
    freightSimScenario?: FreightSimScenario;
    pointOverrides?: RailwayPointOverrideMap;
    poskoChats?: PoskoChatMessage[];
    poskos?: Posko[];
  } = {}
): RailwayPredictionSnapshot {
  const freightLayerEnabled = options.freightLayerEnabled ?? true;
  const freightSimEnabled = options.freightSimEnabled ?? true;
  const freightSimScenario = options.freightSimScenario ?? 'ALL_SIM';

  const extStations = resolveExtendedCorridorStations(options.pointOverrides);
  const extPjls = resolveExtendedCorridorPjlList(options.pointOverrides);

  const combinedStations: RailwayStation[] = [
    ...base.stations.map((s) => ({
      ...s,
      corridorGroup:
        s.corridorGroup ??
        (s.segment === 'LOKAL_MERAK' ? ('BANTEN_UTAMA' as const) : ('BANTEN_UTAMA' as const)),
    })),
    ...extStations,
  ];

  // Combine cyclic Tangerang passenger + optional freight simulation trains
  const cyclicTrains: ActiveTrainPrediction[] = [];
  for (const def of CYCLIC_CORRIDOR_DEFS) {
    if (!def.isFreight) {
      cyclicTrains.push(evaluateCyclicTrain(def, base.wibSecondsOfDay));
      continue;
    }
    if (freightLayerEnabled && freightSimEnabled && def.scenarioMatch.includes(freightSimScenario)) {
      cyclicTrains.push(evaluateCyclicTrain(def, base.wibSecondsOfDay));
    }
  }

  // Fallback bolak-balik KA Lokal Merak (single-track RK <-> MER) ONLY when Gapeka has 0 active Lokal Merak trains
  const hasGapekaLokalMerak = base.activeTrains.some((t) => t.serviceType === 'LOKAL_MERAK');
  const lokalMerakFallbackTrains: ActiveTrainPrediction[] = [];
  if (!hasGapekaLokalMerak && RK_INDEX_IN_MAIN >= 0 && RK_INDEX_IN_MAIN < BANTEN_RAIL_COORDINATES.length - 1) {
    const rkToMerCoords: LatLngPoint[] = BANTEN_RAIL_COORDINATES.slice(RK_INDEX_IN_MAIN).map(
      ([lat, lng]) => ({lat, lng})
    );
    const rkToMerVerts = buildVertices(rkToMerCoords);
    const fallbackDefs: CyclicTrackSimulationDef[] = [
      {
        tripId: 'lokal-sim-358',
        trainNumber: 'KA 358',
        trainName: 'KA Lokal Merak',
        serviceType: 'LOKAL_MERAK',
        corridorGroup: 'BANTEN_UTAMA',
        verts: rkToMerVerts,
        originName: 'Rangkasbitung',
        destinationName: 'Merak',
        routeLabel: 'Rangkasbitung → Serang → Cilegon → Krenceng → Merak',
        directionLabelForward: 'Ke Merak',
        directionLabelReverse: 'Ke Rangkasbitung',
        speedKmh: 52,
        cycleSeconds: 5600,
        phaseOffsetSeconds: 820,
        dwellSeconds: 120,
        isFreight: false,
        isSimulation: true,
        simulationTag: 'Simulasi Jadwal',
        scenarioMatch: ['PASSENGER'],
        waypointNames: [
          {ratio: 0.0, name: 'Rangkasbitung'},
          {ratio: 0.19, name: 'Cikeusal'},
          {ratio: 0.44, name: 'Serang'},
          {ratio: 0.62, name: 'Karangantu'},
          {ratio: 0.78, name: 'Cilegon'},
          {ratio: 0.85, name: 'Krenceng'},
          {ratio: 1.0, name: 'Merak'},
        ],
      },
      {
        tripId: 'lokal-sim-357',
        trainNumber: 'KA 357',
        trainName: 'KA Lokal Merak',
        serviceType: 'LOKAL_MERAK',
        corridorGroup: 'BANTEN_UTAMA',
        verts: rkToMerVerts,
        originName: 'Rangkasbitung',
        destinationName: 'Merak',
        routeLabel: 'Rangkasbitung → Merak',
        directionLabelForward: 'Ke Merak',
        directionLabelReverse: 'Ke Rangkasbitung',
        speedKmh: 52,
        cycleSeconds: 5600,
        phaseOffsetSeconds: 3620,
        dwellSeconds: 120,
        isFreight: false,
        isSimulation: true,
        simulationTag: 'Simulasi Jadwal',
        scenarioMatch: ['PASSENGER'],
        waypointNames: [
          {ratio: 0.0, name: 'Rangkasbitung'},
          {ratio: 0.19, name: 'Cikeusal'},
          {ratio: 0.44, name: 'Serang'},
          {ratio: 0.62, name: 'Karangantu'},
          {ratio: 0.78, name: 'Cilegon'},
          {ratio: 0.85, name: 'Krenceng'},
          {ratio: 1.0, name: 'Merak'},
        ],
      },
    ];
    const rawFallbacks = fallbackDefs.map((d) => evaluateCyclicTrain(d, base.wibSecondsOfDay));
    // Project routeMeters onto master track scale so single-track station blocks align identically
    const rkBaseMeters =
      combinedStations.find((s) => s.code === 'RK')?.routeMeters ?? 0;
    const adjustedFallbacks = rawFallbacks.map((tr) => ({
      ...tr,
      routeMeters: rkBaseMeters + tr.routeMeters,
    }));
    const crossed = applySingleTrackCrossingLogic(adjustedFallbacks, combinedStations, {
      evalSecondsOfDay: base.wibSecondsOfDay,
    });
    lokalMerakFallbackTrains.push(...crossed);
  }

  // Enrich base active trains with corridorGroup & roadQueueEstimate
  const enrichedBaseTrains = base.activeTrains.map((t) => ({
    ...t,
    corridorGroup: 'BANTEN_UTAMA' as RailCorridorGroup,
    roadQueueEstimate: t.roadQueueEstimate ?? estimateRoadQueueImpact(t.serviceType),
  }));

  const combinedActiveTrains = [...enrichedBaseTrains, ...lokalMerakFallbackTrains, ...cyclicTrains];

  // Build combined PJL list and alert map
  const allPjlMasters: PosPjlMaster[] = [
    ...base.pjlStates.map((p) => ({
      id: p.id,
      name: p.name,
      region: p.region,
      corridorGroup: p.corridorGroup ?? ('BANTEN_UTAMA' as RailCorridorGroup),
      lat: p.lat,
      lng: p.lng,
      defaultLat: p.defaultLat,
      defaultLng: p.defaultLng,
      isOverridden: p.isOverridden,
      projectedLat: p.projectedLat,
      projectedLng: p.projectedLng,
      routeMeters: p.routeMeters,
    })),
    ...extPjls.map((p) => ({
      id: p.id,
      name: p.name,
      region: p.region,
      corridorGroup: p.corridorGroup,
      lat: p.lat,
      lng: p.lng,
      defaultLat: p.defaultLat,
      defaultLng: p.defaultLng,
      isOverridden: p.isOverridden,
      projectedLat: p.projectedLat,
      projectedLng: p.projectedLng,
      routeMeters: p.routeMeters,
    })),
  ];

  const alertMap = new Map<string, PjlApproachingAlert[]>();
  for (const p of allPjlMasters) alertMap.set(p.id, []);

  // Preserve base Gapeka PJL alerts with road queue estimation
  for (const baseAlert of base.activeAlerts) {
    const enhanced: PjlApproachingAlert = {
      ...baseAlert,
      roadQueueEstimate:
        baseAlert.roadQueueEstimate ?? estimateRoadQueueImpact(baseAlert.serviceType),
    };
    alertMap.get(baseAlert.pjlId)?.push(enhanced);
  }

  // Compute PJL approaching alerts for cyclic Tangerang, Freight/Simulation, & fallback Lokal Merak trains
  for (const tr of [...lokalMerakFallbackTrains, ...cyclicTrains]) {
    if (tr.waitingForCrossing) continue;
    if (tr.status === 'AT_STATION' && tr.nextStationEtaSec > 90) continue;
    const warnDist = tr.serviceType === 'KA_BARANG' ? 1800 : tr.serviceType === 'LANGSIR_KHUSUS' ? 1200 : 1400;
    const speedMps = Math.max(8, ((tr.estimatedSpeedKmh || 40) * 1000) / 3600);

    for (const pjl of allPjlMasters) {
      if (tr.corridorGroup === 'BANTEN_UTAMA' && pjl.corridorGroup !== 'BANTEN_UTAMA') {
        continue;
      }
      // Only match Tangerang trains to Tangerang PJLs, Industrial to Industrial/Krenceng/Cilegon, Banten Main to Main
      if (
        tr.corridorGroup === 'TANGERANG_BANDARA' &&
        pjl.corridorGroup !== 'TANGERANG_BANDARA'
      ) {
        continue;
      }
      if (
        tr.corridorGroup === 'CABANG_INDUSTRI' &&
        pjl.corridorGroup === 'TANGERANG_BANDARA'
      ) {
        continue;
      }

      const dMeters = Math.round(
        haversineMetersLocal({lat: tr.lat, lng: tr.lng}, {lat: pjl.lat, lng: pjl.lng})
      );
      if (dMeters > warnDist) continue;
      if (dMeters > 260 && !computeRoadBearingMatch({lat: tr.lat, lng: tr.lng}, tr.bearingDeg, pjl)) {
        continue;
      }

      const etaSec = Math.max(2, Math.round(dMeters / speedMps));
      const queueEst =
        tr.roadQueueEstimate ?? estimateRoadQueueImpact(tr.serviceType, tr.cargoCategory);
      const alertId = `${tr.tripId}::${pjl.id}`;
      const distText = formatDistanceKmOrMeters(dMeters);
      const etaText = formatEtaText(etaSec);
      const prefix = tr.isFreight ? '⚠️ KA BARANG' : '⚠️ PERINGATAN';

      alertMap.get(pjl.id)?.push({
        id: alertId,
        pjlId: pjl.id,
        pjlName: pjl.name,
        pjlRegion: pjl.region,
        pjlLat: pjl.lat,
        pjlLng: pjl.lng,
        tripId: tr.tripId,
        trainNumber: tr.trainNumber,
        trainName: tr.trainName,
        serviceType: tr.serviceType,
        direction: tr.direction,
        directionLabel: tr.directionLabel,
        trainLat: tr.lat,
        trainLng: tr.lng,
        distanceMeters: dMeters,
        etaSeconds: etaSec,
        isFreight: tr.isFreight,
        isSimulation: tr.isSimulation,
        cargoCategory: tr.cargoCategory,
        roadQueueEstimate: queueEst,
        bannerText: `${prefix}: ${tr.trainNumber}${tr.cargoCategory ? ` (${tr.cargoCategory})` : ''} mendekati ${pjl.name} (${distText} · ETA ${etaText})`,
      });
    }
  }

  // Merge active Officer Field Freight Reports from Chat Posko into PJL alerts
  const fieldReports = extractFreightFieldReports(
    options.poskoChats ?? [],
    allPjlMasters,
    options.poskos ?? []
  );

  if (freightLayerEnabled) {
    for (const rep of fieldReports) {
      if (!rep.isActiveAlert || !rep.pjlId) continue;
      const pjl = allPjlMasters.find((p) => p.id === rep.pjlId);
      if (!pjl) continue;
      const isShunting = rep.cargoCategory === 'Langsir / Khusus';
      alertMap.get(pjl.id)?.push({
        id: `field-${rep.id}`,
        pjlId: pjl.id,
        pjlName: pjl.name,
        pjlRegion: pjl.region,
        pjlLat: pjl.lat,
        pjlLng: pjl.lng,
        tripId: rep.id,
        trainNumber: rep.trainCode,
        trainName: isShunting
          ? 'Langsiran / Pergerakan Khusus (Laporan PJL)'
          : `KA Barang · ${rep.cargoCategory} (Laporan PJL)`,
        serviceType: isShunting ? 'LANGSIR_KHUSUS' : 'KA_BARANG',
        direction: 'TO_MERAK',
        directionLabel: rep.directionText,
        trainLat: rep.lat,
        trainLng: rep.lng,
        distanceMeters: 120,
        etaSeconds: 45,
        isFreight: true,
        isSimulation: false,
        isFieldReport: true,
        cargoCategory: rep.cargoCategory,
        roadQueueEstimate: rep.queueImpact,
        reporterLabel: rep.senderLabel,
        bannerText: `🚧 LAPORAN PJL (${rep.relativeTimeText}): ${rep.trainCode} (${rep.cargoCategory}) di ${pjl.name} arah ${rep.directionText} · ${rep.queueImpact.summaryText}`,
      });
    }
  }

  const allAlerts: PjlApproachingAlert[] = [];
  const combinedPjlStates: PjlRuntimeState[] = allPjlMasters.map((pjl) => {
    const list = (alertMap.get(pjl.id) || []).sort((a, b) => a.etaSeconds - b.etaSeconds);
    for (const a of list) allAlerts.push(a);
    return {
      ...pjl,
      isBlinking: list.length > 0,
      hasFreightAlert: list.some((a) => a.isFreight || a.isFieldReport),
      approachingAlerts: list,
      nearestAlert: list[0] ?? null,
    };
  });

  allAlerts.sort((a, b) => a.etaSeconds - b.etaSeconds);

  const freightModalTrips = buildFreightScheduleTripsForModal(freightSimEnabled, freightSimScenario);

  return {
    ...base,
    stations: combinedStations,
    activeTrains: combinedActiveTrains,
    pjlStates: combinedPjlStates,
    activeAlerts: allAlerts,
    allTrips: [...base.allTrips, ...freightModalTrips],
    freightFieldReports: fieldReports,
  };
}

export function getAirportRailPredictions(
  wibSecondsOfDay: number
): ActiveTrainPrediction[] {
  return CYCLIC_CORRIDOR_DEFS.filter(
    (d) => !d.isFreight && d.serviceType === 'KA_BANDARA'
  ).map((d) => evaluateCyclicTrain(d, wibSecondsOfDay));
}

