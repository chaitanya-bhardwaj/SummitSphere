export type UserRole = 'user' | 'admin';

export interface AuthUser {
  id: string;
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  profilePicture?: string;
  token: string;
}

export type Difficulty = 'Easy' | 'Moderate' | 'Hard';

export interface ItineraryDay {
  day: number;
  title: string;
  description?: string;
  locationName?: string;
  /** GeoJSON order: [longitude, latitude] */
  coordinates: [number, number];
}

export interface TrekOwnerRef {
  _id: string;
  name?: string;
  email?: string;
}

export interface Trek {
  _id: string;
  name: string;
  state: string;
  difficulty: Difficulty;
  duration: number;
  maxAltitude?: number;
  slug?: string;
  thumb?: string;
  facts?: { distance?: string; highPointM?: number; budget?: number[]; season?: string };
  gallery?: Array<NonNullable<Trek['photo']> & { src: string }>;
  accounts?: { sourceName?: string; summary: string; url: string }[];
  lines?: [number, number][][];
  osmId?: number;
  trackName?: string;
  wayIds?: number[];
  mapLabel?: string;
  sourceUrl?: string;
  coordinateUrl?: string;
  photo?: { author: string; license: string; licenseUrl?: string; source: string; title: string };
  description: string;
  imageUrl?: string;
  user_id: string | TrekOwnerRef;
  startPoint?: string;
  endPoint?: string;
  guide?: {
    distance: string;
    highPointM?: number;
    season: string;
    budget: [number, number];
    access: string;
    days: string[];
    stay: string;
    permits: string;
    packing: string;
    water: string;
    signal: string;
    sources: string[];
  };
  rating?: string;
  itinerary?: Array<ItineraryDay | string>;
  geometry?: {
    type: 'Point';
    coordinates: [number, number];
  };
  isModerated?: boolean;
  dist?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Review {
  _id: string;
  trekId: string | { _id: string; name?: string };
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  photos: string[];
  isReported: boolean;
  createdAt: string;
}

export interface Trip {
  _id?: string;
  trekId: string;
  name: string;
  start: string;
  days: string[];
  people: number;
  travel: number;
  stay: number;
  food: number;
  other: number;
  notes: string;
  items: { name: string; packed: boolean }[];
  completed: boolean;
  shareKey?: string;
}

export interface Bookmark {
  _id: string;
  userId: string;
  trekId: Trek | null;
  createdAt?: string;
}

export interface ToastState {
  show: boolean;
  message: string;
  variant: 'success' | 'error';
}
