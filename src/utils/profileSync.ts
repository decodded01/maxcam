import type {
  CopgPersistedState,
  DeviceProfile,
  RegionalPreset,
  SpoofProfile,
  SpoofProfileIdentity,
} from '../types/copg';
import { computeLuhnCheckDigit, generateRandomMac, generateSsaid, generateUuid } from './copgLogic';

export interface RegionGeoSeed {
  lat: number;
  lng: number;
  altitude: number;
  city: string;
  dialCode: string;
  phoneLen: number;
  wifiSsidPrefixes: string[];
}

export const REGION_GEO_SEEDS: Record<string, RegionGeoSeed> = {
  US: { lat: 40.758, lng: -73.9855, altitude: 18, city: 'New York, US', dialCode: '+1', phoneLen: 10, wifiSsidPrefixes: ['Xfinity', 'Verizon_5G', 'Spectrum'] },
  DE: { lat: 52.52, lng: 13.405, altitude: 34, city: 'Berlin, DE', dialCode: '+49', phoneLen: 10, wifiSsidPrefixes: ['FRITZ!Box', 'Telekom', 'Vodafone'] },
  FR: { lat: 48.8566, lng: 2.3522, altitude: 35, city: 'Paris, FR', dialCode: '+33', phoneLen: 9, wifiSsidPrefixes: ['Livebox', 'Freebox', 'Bbox'] },
  GB: { lat: 51.5072, lng: -0.1276, altitude: 15, city: 'London, GB', dialCode: '+44', phoneLen: 10, wifiSsidPrefixes: ['BT-Hub', 'SKY', 'VirginMedia'] },
  ID: { lat: -6.2088, lng: 106.8456, altitude: 12, city: 'Jakarta, ID', dialCode: '+62', phoneLen: 10, wifiSsidPrefixes: ['IndiHome', 'Biznet', 'MyRepublic'] },
  SG: { lat: 1.3521, lng: 103.8198, altitude: 15, city: 'Singapore, SG', dialCode: '+65', phoneLen: 8, wifiSsidPrefixes: ['SINGTEL', 'StarHub', 'M1-Fibre'] },
  JP: { lat: 35.6762, lng: 139.6503, altitude: 40, city: 'Tokyo, JP', dialCode: '+81', phoneLen: 10, wifiSsidPrefixes: ['aterm', 'Buffalo', 'SoftBank'] },
  KR: { lat: 37.5665, lng: 126.978, altitude: 38, city: 'Seoul, KR', dialCode: '+82', phoneLen: 10, wifiSsidPrefixes: ['KT_GiGA', 'SK_WiFi', 'U+Net'] },
  CN: { lat: 31.2304, lng: 121.4737, altitude: 10, city: 'Shanghai, CN', dialCode: '+86', phoneLen: 11, wifiSsidPrefixes: ['ChinaNet', 'CMCC', 'Xiaomi'] },
  NL: { lat: 52.3676, lng: 4.9041, altitude: 2, city: 'Amsterdam, NL', dialCode: '+31', phoneLen: 9, wifiSsidPrefixes: ['Ziggo', 'KPN', 'Odido'] },
  ES: { lat: 40.4168, lng: -3.7038, altitude: 650, city: 'Madrid, ES', dialCode: '+34', phoneLen: 9, wifiSsidPrefixes: ['MOVISTAR', 'Orange', 'VODAFONE'] },
  IT: { lat: 41.9028, lng: 12.4964, altitude: 21, city: 'Rome, IT', dialCode: '+39', phoneLen: 10, wifiSsidPrefixes: ['TIM', 'FASTWEB', 'Vodafone'] },
  CA: { lat: 43.6532, lng: -79.3832, altitude: 76, city: 'Toronto, CA', dialCode: '+1', phoneLen: 10, wifiSsidPrefixes: ['BELL', 'ROGERS', 'TELUS'] },
  AU: { lat: -33.8688, lng: 151.2093, altitude: 25, city: 'Sydney, AU', dialCode: '+61', phoneLen: 9, wifiSsidPrefixes: ['Telstra', 'Optus', 'TPG'] },
  BR: { lat: -23.5505, lng: -46.6333, altitude: 760, city: 'São Paulo, BR', dialCode: '+55', phoneLen: 11, wifiSsidPrefixes: ['VIVO', 'CLARO', 'NET'] },
  RU: { lat: 55.7558, lng: 37.6173, altitude: 156, city: 'Moscow, RU', dialCode: '+7', phoneLen: 10, wifiSsidPrefixes: ['MGTS', 'Beeline', 'Rostelecom'] },
  IN: { lat: 28.6139, lng: 77.209, altitude: 216, city: 'New Delhi, IN', dialCode: '+91', phoneLen: 10, wifiSsidPrefixes: ['JioFiber', 'Airtel_Xstream', 'ACT'] },
  AE: { lat: 25.2048, lng: 55.2708, altitude: 8, city: 'Dubai, AE', dialCode: '+971', phoneLen: 9, wifiSsidPrefixes: ['eLife', 'du_Home', 'Etisalat'] },
  TH: { lat: 13.7563, lng: 100.5018, altitude: 4, city: 'Bangkok, TH', dialCode: '+66', phoneLen: 9, wifiSsidPrefixes: ['AISFibre', 'TrueOnline', '3BB'] },
  CH: { lat: 47.3769, lng: 8.5417, altitude: 408, city: 'Zurich, CH', dialCode: '+41', phoneLen: 9, wifiSsidPrefixes: ['Swisscom', 'Sunrise', 'Salt'] },
  SE: { lat: 59.3293, lng: 18.0686, altitude: 28, city: 'Stockholm, SE', dialCode: '+46', phoneLen: 9, wifiSsidPrefixes: ['Telia', 'Tele2', 'Telenor'] },
  PL: { lat: 52.2297, lng: 21.0122, altitude: 110, city: 'Warsaw, PL', dialCode: '+48', phoneLen: 9, wifiSsidPrefixes: ['Orange_Swiatlowod', 'UPC', 'Play'] },
  TR: { lat: 41.0082, lng: 28.9784, altitude: 40, city: 'Istanbul, TR', dialCode: '+90', phoneLen: 10, wifiSsidPrefixes: ['TurkTelekom', 'Superonline', 'Vodafone'] },
  MX: { lat: 19.4326, lng: -99.1332, altitude: 2240, city: 'Mexico City, MX', dialCode: '+52', phoneLen: 10, wifiSsidPrefixes: ['INFINITUM', 'Totalplay', 'Izzi'] },
  MY: { lat: 3.139, lng: 101.6869, altitude: 60, city: 'Kuala Lumpur, MY', dialCode: '+60', phoneLen: 9, wifiSsidPrefixes: ['unifi', 'TIME', 'Maxis'] },
  PH: { lat: 14.5995, lng: 120.9842, altitude: 16, city: 'Manila, PH', dialCode: '+63', phoneLen: 10, wifiSsidPrefixes: ['PLDT', 'Converge', 'GlobeAtHome'] },
  VN: { lat: 10.8231, lng: 106.6297, altitude: 12, city: 'Ho Chi Minh City, VN', dialCode: '+84', phoneLen: 9, wifiSsidPrefixes: ['VNPT', 'FPT', 'Viettel'] },
  ZA: { lat: -26.2041, lng: 28.0473, altitude: 1753, city: 'Johannesburg, ZA', dialCode: '+27', phoneLen: 9, wifiSsidPrefixes: ['Telkom', 'Vodacom', 'Rain5G'] },
};

const BRAND_TAC_PREFIX: Record<string, string[]> = {
  google: ['35849211', '35412910', '35160512'],
  samsung: ['35284110', '35678211', '35901210'],
  xiaomi: ['86942005', '86314806', '86752105'],
  poco: ['86942005', '86314806'],
  redmagic: ['86521406', '86719005'],
  nubia: ['86521406', '86719005'],
  oneplus: ['86429104', '86812305'],
  asus: ['35472810', '35891209'],
  sony: ['35291109', '35402210'],
  vivo: ['86741205', '86129006'],
  iqoo: ['86741205', '86129006'],
  oppo: ['86291405', '86519006'],
  realme: ['86991205', '86342106'],
  motorola: ['35619210', '35342111'],
  nothing: ['35091214', '35234112'],
  lenovo: ['86192005', '35812910'],
};

const BRAND_WIFI_OUI: Record<string, string> = {
  google: '3C:28:6D',
  samsung: 'D0:17:6A',
  xiaomi: '28:6C:07',
  poco: '28:6C:07',
  redmagic: '02:7E:9A',
  nubia: '02:7E:9A',
  oneplus: '94:65:2D',
  asus: '04:92:26',
  sony: '30:3A:64',
  vivo: '02:4A:1B',
  iqoo: '02:4A:1B',
  oppo: '02:5C:2F',
  realme: '02:3D:88',
  motorola: 'CC:61:E5',
  nothing: '02:A1:70',
  lenovo: '02:B3:19',
};

export type CoherentIdentity = SpoofProfileIdentity;

export function parseMccMnc(mccMnc: string): { mcc: number; mnc: number; rawMcc: string; rawMnc: string } {
  const parts = mccMnc.trim().split(/\s+/);
  const digits = mccMnc.replace(/\D/g, '');
  const rawMcc = (parts[0] && /^\d{3}$/.test(parts[0]) ? parts[0] : digits.slice(0, 3)) || '310';
  const rawMnc =
    (parts[1] && /^\d{2,3}$/.test(parts[1]) ? parts[1] : digits.slice(3, 6)) || '260';
  return {
    mcc: Number(rawMcc) || 310,
    mnc: Number(rawMnc) || 260,
    rawMcc,
    rawMnc,
  };
}

function luhnGeneric(digits: string): string {
  let sum = 0;
  let alt = true;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  const check = (10 - (sum % 10)) % 10;
  return `${digits}${check}`;
}

function randomDigits(len: number): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += Math.floor(Math.random() * 10).toString();
  }
  return out;
}

function randomAlnum(len: number): string {
  const chars = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function getBrandTac(brand: string): string {
  const key = brand.trim().toLowerCase();
  const list = BRAND_TAC_PREFIX[key] ?? ['35849211'];
  return list[Math.floor(Math.random() * list.length)];
}

export function generateCoherentImeiPair(brand: string): { imei1: string; imei2: string } {
  const tac = getBrandTac(brand);
  const snr = randomDigits(6);
  const body1 = `${tac}${snr}`;
  const imei1 = `${body1}${computeLuhnCheckDigit(body1)}`;
  const snr2 = String((Number(snr) + 1) % 1000000).padStart(6, '0');
  const body2 = `${tac}${snr2}`;
  const imei2 = `${body2}${computeLuhnCheckDigit(body2)}`;
  return { imei1, imei2 };
}

export function generateCoherentSerial(brand: string): string {
  const key = brand.trim().toLowerCase();
  if (key === 'google') return `4${randomDigits(3)}1FDJH${randomAlnum(5)}`;
  if (key === 'samsung') return `R5CX${randomAlnum(7)}`;
  if (key === 'xiaomi' || key === 'poco') return `${randomDigits(5)}/${randomAlnum(6)}`;
  if (key === 'oneplus') return `${randomAlnum(8)}`;
  return `${key.slice(0, 2).toUpperCase() || 'AN'}${randomAlnum(10)}`;
}

export function generateCoherentImsi(mccMnc: string): string {
  const { rawMcc, rawMnc } = parseMccMnc(mccMnc);
  const prefix = `${rawMcc}${rawMnc}`;
  return `${prefix}${randomDigits(Math.max(1, 15 - prefix.length))}`.slice(0, 15);
}

export function generateCoherentIccid(regionIso: string, mccMnc: string): string {
  const seed = REGION_GEO_SEEDS[regionIso.toUpperCase()] ?? REGION_GEO_SEEDS.US;
  const cc = seed.dialCode.replace(/\D/g, '');
  const { rawMnc } = parseMccMnc(mccMnc);
  const base = `89${cc}${rawMnc}`.slice(0, 10);
  const body = `${base}${randomDigits(18 - base.length)}`.slice(0, 18);
  return luhnGeneric(body);
}

export function generateCoherentPhone(regionIso: string): string {
  const seed = REGION_GEO_SEEDS[regionIso.toUpperCase()] ?? REGION_GEO_SEEDS.US;
  const first = String(5 + Math.floor(Math.random() * 4));
  return `${seed.dialCode}${first}${randomDigits(Math.max(6, seed.phoneLen - 1))}`;
}

export function deriveBluetoothMac(wifiMac: string): string {
  const parts = wifiMac.toUpperCase().split(':');
  if (parts.length !== 6) return generateRandomMac();
  const last = (parseInt(parts[5], 16) + 1) & 0xff;
  parts[5] = last.toString(16).padStart(2, '0').toUpperCase();
  return parts.join(':');
}

export function generateCoherentIdentity(
  device: Pick<DeviceProfile, 'brand' | 'name'>,
  region: Pick<RegionalPreset, 'iso' | 'country'>,
  mccMnc: string
): CoherentIdentity {
  const { mcc, mnc } = parseMccMnc(mccMnc);
  const { imei1, imei2 } = generateCoherentImeiPair(device.brand);
  const oui = BRAND_WIFI_OUI[device.brand.trim().toLowerCase()];
  const wifiMac = generateRandomMac(oui);
  const bluetoothMac = deriveBluetoothMac(wifiMac);
  const seed = REGION_GEO_SEEDS[region.iso.toUpperCase()] ?? REGION_GEO_SEEDS.US;
  const latJitter = (Math.random() - 0.5) * 0.04;
  const lngJitter = (Math.random() - 0.5) * 0.04;
  const ssidPrefix = seed.wifiSsidPrefixes[Math.floor(Math.random() * seed.wifiSsidPrefixes.length)] ?? 'Home-5G';

  return {
    imei1,
    imei2,
    androidId: generateSsaid(),
    gsfId: `3${randomDigits(15)}`,
    serial: generateCoherentSerial(device.brand),
    advertisingId: generateUuid(),
    wifiMac,
    bluetoothMac,
    wifiSsid: `${ssidPrefix}_${randomAlnum(4)}`,
    imsi: generateCoherentImsi(mccMnc),
    iccid: generateCoherentIccid(region.iso, mccMnc),
    phoneNumber: generateCoherentPhone(region.iso),
    mcc,
    mnc,
    cellLac: 1000 + Math.floor(Math.random() * 60000),
    cellCid: 100000 + Math.floor(Math.random() * 9000000),
    latitude: Number((seed.lat + latJitter).toFixed(6)),
    longitude: Number((seed.lng + lngJitter).toFixed(6)),
    altitude: seed.altitude + Math.floor(Math.random() * 14),
    locationLabel: seed.city,
  };
}

export function inferDisplaySpecs(device: DeviceProfile): { res: string; ppi: number; hz: number } {
  const n = device.name.toLowerCase();
  if (n.includes('ultra') || n.includes('pro xl')) {
    return { res: '1344 × 2992', ppi: 486, hz: device.maxFps || 120 };
  }
  if (n.includes('redmagic') || n.includes('rog')) {
    return { res: '1116 × 2480', ppi: 400, hz: device.maxFps || 165 };
  }
  if (n.includes('pro')) {
    return { res: '1280 × 2856', ppi: 495, hz: device.maxFps || 120 };
  }
  return { res: '1080 × 2400', ppi: 416, hz: device.maxFps || 120 };
}

/**
 * Normalizes a profile's appliedPackageIds so every counted app actually exists in `packages`.
 */
export function resolveValidAppliedPackageIds(
  profile: SpoofProfile,
  packages: { id: string }[]
): string[] {
  const existing = new Set(packages.map((p) => p.id));
  return profile.appliedPackageIds.filter((id) => existing.has(id));
}

/**
 * Synchronizes the active SpoofProfile across Global Hooks, PortalEnv (MCC/MNC),
 * Specter/PIF (security patch + model), and all targeted Packages so ZERO screens contradict.
 */
export function syncActiveProfileAcrossState(
  state: CopgPersistedState,
  profile: SpoofProfile
): CopgPersistedState {
  const { mcc, mnc } = parseMccMnc(profile.mccMnc);
  const validAppIds = resolveValidAppliedPackageIds(profile, state.packages);
  const appliedSet = new Set(validAppIds);
  const id = profile.identity;
  const matchedDevice = state.devices.find((d) => d.id === profile.deviceProfileId);
  const patchDate = profile.securityPatch;

  return {
    ...state,
    activeProfileId: profile.id,
    spoofProfiles: state.spoofProfiles.map((p) =>
      p.id === profile.id ? { ...profile, appliedPackageIds: validAppIds } : p
    ),
    globalHooks: {
      ...state.globalHooks,
      ...(id
        ? {
            globalImei1: id.imei1,
            globalImei2: id.imei2,
            wifiMacAddress: id.wifiMac,
            advertisingId: id.advertisingId,
          }
        : {}),
    },
    deepModules: {
      ...state.deepModules,
      portalEnv: {
        ...state.deepModules.portalEnv,
        mcc,
        mnc,
        ...(id
          ? {
              lac: id.cellLac,
              cid: id.cellCid,
            }
          : {}),
      },
      specter: {
        ...state.deepModules.specter,
        liveSecurityPatch: patchDate,
        pif: {
          ...state.deepModules.specter.pif,
          securityPatch: patchDate,
          manufacturer: matchedDevice?.manufacturer ?? profile.brand,
          brand: profile.brand.toLowerCase(),
          model: matchedDevice?.model ?? profile.deviceName,
          device: profile.codename,
          release: profile.androidVersion,
          firstApiLevel: Math.min(profile.sdk, state.deepModules.specter.pif.firstApiLevel || 34),
        },
      },
    },
    packages: state.packages.map((pkg) => {
      if (!appliedSet.has(pkg.id)) return pkg;
      return {
        ...pkg,
        deviceProfileId: profile.deviceProfileId,
        spoof: {
          ...pkg.spoof,
          simSpoof: true,
          carrierName: profile.carrierName,
          mccMnc: profile.mccMnc,
          countryIso: profile.countryCode.toLowerCase(),
          spoofTimezone: true,
          timezone: profile.timeZone,
          spoofLocale: true,
          locale: profile.language,
          spoofSecurityPatch: true,
          securityPatch: patchDate,
          spoofDpi: true,
          dpi: profile.displayPpi,
          spoofRefreshRate: true,
          refreshRate: profile.displayRefreshHz,
          ...(id
            ? {
                imei: id.imei1,
                androidId: id.androidId,
                gsfId: profile.keepOriginalGsfId ? pkg.spoof.gsfId : id.gsfId,
                serial: id.serial,
                advertisingId: id.advertisingId,
                wifiMac: id.wifiMac,
                bluetoothMac: id.bluetoothMac,
                wifiSsid: id.wifiSsid,
                imsi: id.imsi,
                iccid: id.iccid,
                phoneNumber: id.phoneNumber,
                cellLac: id.cellLac,
                cellCid: id.cellCid,
                ...(profile.gpsPointSet
                  ? {
                      fakeLocation: true,
                      latitude: id.latitude,
                      longitude: id.longitude,
                      altitude: id.altitude,
                      locationLabel: id.locationLabel,
                    }
                  : {}),
              }
            : {}),
        },
      };
    }),
  };
}
