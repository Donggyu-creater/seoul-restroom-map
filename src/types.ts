export type RestroomCategory = 'public' | 'subway' | 'building' | 'park';
export type SubwayGateType = 'outside' | 'inside' | 'none';
export type AccessType = 'free' | 'key_or_code' | 'ask_staff';
export type RestroomSource = 'places' | 'user' | 'seoul_open_data';
export type ReportStatus = 'open_verified' | 'closed_broken' | 'no_paper' | 'clean';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface RestroomItem {
  id: string;
  name: string;
  address: string;
  district: string;
  lat: number;
  lng: number;
  category: RestroomCategory;
  subwayGateType: SubwayGateType;
  is24Hours: boolean;
  openingHoursText: string;
  openHour: number;
  closeHour: number;
  openNowOverride?: boolean | null;
  accessType: AccessType;
  accessTip: string;
  isGenderSeparated: boolean;
  isWheelchairAccessible: boolean;
  hasDiaperTable: boolean;
  source: RestroomSource;
  ownerId?: string;
  reporterName?: string;
  googleMapsUri?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface StatusReportItem {
  id: string;
  restroomId: string;
  restroomName: string;
  status: ReportStatus;
  tip: string;
  ownerId: string;
  reporterName: string;
  createdAt: string;
}

export interface FilterState {
  openNowOnly: boolean;
  is24HoursOnly: boolean;
  subwayOutsideOnly: boolean;
  genderSeparatedOnly: boolean;
  wheelchairOnly: boolean;
  diaperTableOnly: boolean;
  userReportedOnly: boolean;
  category: 'all' | RestroomCategory;
}

export interface WalkingRouteInfo {
  restroomId: string;
  distanceMeters: number;
  durationText: string;
  encodedPolyline: string;
}
