export type UserRole = 'ROLE_USER' | 'ROLE_ORGANIZER';

export interface UserSummary {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  type: string;
  user: UserSummary;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export interface EventInventory {
  id: number;
  eventId: number;
  capacity: number;
  availableSeats: number;
  heldSeats: number;
  bookedSeats: number;
  version: number;
}

export interface EventResponse {
  id: number;
  title: string;
  description: string;
  venue: string;
  startTime: string;
  endTime: string;
  organizer: UserSummary;
  inventory: EventInventory;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEventRequest {
  title: string;
  description: string;
  venue: string;
  startTime: string;
  endTime: string;
  capacity: number;
}

export interface UpdateEventRequest {
  title?: string;
  description?: string;
  venue?: string;
  startTime?: string;
  endTime?: string;
  capacity?: number;
}

export type HoldStatus = 'ACTIVE' | 'CONFIRMED' | 'EXPIRED' | 'CANCELLED';

export interface HoldResponse {
  id: number;
  holdReference: string;
  eventId: number;
  eventTitle: string;
  userId: number;
  quantity: number;
  status: HoldStatus;
  createdAt: string;
  expiresAt: string;
  remainingSeconds: number;
}

export interface CreateHoldRequest {
  quantity: number;
}

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface BookingResponse {
  id: number;
  bookingReference: string;
  holdReference: string;
  eventId: number;
  eventTitle: string;
  eventVenue: string;
  eventStartTime: string;
  userId: number;
  userName: string;
  quantity: number;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}

export interface ApiError {
  status: number;
  error: string;
  message: string;
  path?: string;
  validationErrors?: Record<string, string>;
  timestamp?: string;
}
