import axios, { AxiosError } from 'axios';
import {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  UserSummary,
  EventResponse,
  CreateEventRequest,
  UpdateEventRequest,
  HoldResponse,
  CreateHoldRequest,
  BookingResponse,
  PageResponse,
  ApiError
} from '../types';

export const API_BASE_URL = '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor to inject JWT Bearer token
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Interceptor to unwrap backend ApiResponse<T> envelope and handle unauthenticated responses
apiClient.interceptors.response.use(
  (response) => {
    if (
      response.data &&
      typeof response.data === 'object' &&
      'data' in response.data &&
      'success' in response.data
    ) {
      response.data = response.data.data;
    }
    return response;
  },
  (error: AxiosError<ApiError>) => {
    if (error.response?.status === 401) {
      // Clear token if expired or invalid
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register')) {
        window.location.href = '/login?expired=true';
      }
    }
    return Promise.reject(error);
  }
);

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const errData = error.response?.data as ApiError | undefined;
    if (errData?.message) {
      if (errData.validationErrors) {
        const details = Object.entries(errData.validationErrors)
          .map(([field, msg]) => `${field}: ${msg}`)
          .join(', ');
        return `${errData.message} (${details})`;
      }
      return errData.message;
    }
    if (error.response?.status === 403) {
      return 'You do not have permission to perform this action.';
    }
    if (error.response?.status === 409) {
      return 'A conflict occurred. Seats may no longer be available or duplicate request detected.';
    }
    if (error.response?.status === 410) {
      return 'Seat hold has expired and is no longer valid.';
    }
    return error.message || 'An unexpected network error occurred';
  }
  return (error as Error)?.message || 'An unexpected error occurred';
}

// ----------------- Auth API -----------------
export const authService = {
  login: async (credentials: LoginRequest): Promise<AuthResponse> => {
    const res = await apiClient.post<AuthResponse>('/auth/login', credentials);
    return res.data;
  },

  register: async (data: RegisterRequest): Promise<AuthResponse> => {
    const res = await apiClient.post<AuthResponse>('/auth/register', data);
    return res.data;
  },

  getCurrentUser: async (): Promise<UserSummary> => {
    const res = await apiClient.get<UserSummary>('/auth/me');
    return res.data;
  },
};

export function normalizeEvent(e: any): EventResponse {
  if (!e) return e;
  if (!e.inventory) {
    e.inventory = {
      id: e.id,
      eventId: e.id,
      capacity: e.capacity ?? 0,
      availableSeats: e.availableSeats ?? 0,
      heldSeats: e.heldSeats ?? 0,
      bookedSeats: e.bookedSeats ?? 0,
      version: 0,
    };
  }
  if (e.organizer && !e.organizer.firstName) {
    const parts = (e.organizer.name || '').trim().split(' ');
    e.organizer.firstName = parts[0] || 'Organizer';
    e.organizer.lastName = parts.slice(1).join(' ') || '';
  }
  return e;
}

// ----------------- Events API -----------------
export const eventService = {
  getEvents: async (page = 0, size = 10): Promise<PageResponse<EventResponse>> => {
    const res = await apiClient.get<PageResponse<EventResponse>>('/events', {
      params: { page, size, sort: 'startTime,asc' },
    });
    const pageData = res.data;
    if (pageData && Array.isArray(pageData.content)) {
      pageData.content = pageData.content.map(normalizeEvent);
    }
    return pageData;
  },

  getEventById: async (id: number): Promise<EventResponse> => {
    const res = await apiClient.get<EventResponse>(`/events/${id}`);
    return normalizeEvent(res.data);
  },

  createEvent: async (data: CreateEventRequest): Promise<EventResponse> => {
    const res = await apiClient.post<EventResponse>('/events', data);
    return normalizeEvent(res.data);
  },

  updateEvent: async (id: number, data: UpdateEventRequest): Promise<EventResponse> => {
    const res = await apiClient.put<EventResponse>(`/events/${id}`, data);
    return normalizeEvent(res.data);
  },

  deleteEvent: async (id: number): Promise<void> => {
    await apiClient.delete(`/events/${id}`);
  },
};

// ----------------- Holds API -----------------
export const holdService = {
  createHold: async (eventId: number, data: CreateHoldRequest): Promise<HoldResponse> => {
    const res = await apiClient.post<HoldResponse>(`/events/${eventId}/holds`, data);
    return res.data;
  },

  getHold: async (holdIdentifier: string | number): Promise<HoldResponse> => {
    const res = await apiClient.get<HoldResponse>(`/holds/${holdIdentifier}`);
    return res.data;
  },

  getMyHolds: async (): Promise<HoldResponse[]> => {
    const res = await apiClient.get<HoldResponse[]>('/holds/my');
    return res.data;
  },

  cancelHold: async (holdIdentifier: string | number): Promise<HoldResponse> => {
    const res = await apiClient.delete<HoldResponse>(`/holds/${holdIdentifier}`);
    return res.data;
  },

  confirmHold: async (holdIdentifier: string | number, idempotencyKey: string): Promise<BookingResponse> => {
    const res = await apiClient.post<BookingResponse>(
      `/holds/${holdIdentifier}/confirm`,
      {},
      {
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
      }
    );
    return res.data;
  },
};

// ----------------- Bookings API -----------------
export const bookingService = {
  getMyBookings: async (): Promise<BookingResponse[]> => {
    const res = await apiClient.get<BookingResponse[]>('/bookings/my');
    return res.data;
  },

  getBooking: async (bookingIdentifier: string | number): Promise<BookingResponse> => {
    const res = await apiClient.get<BookingResponse>(`/bookings/${bookingIdentifier}`);
    return res.data;
  },

  cancelBooking: async (bookingIdentifier: string | number): Promise<BookingResponse> => {
    const res = await apiClient.delete<BookingResponse>(`/bookings/${bookingIdentifier}`);
    return res.data;
  },
};
