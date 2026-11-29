import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { AuthProvider } from '../context/AuthContext';
import { authService } from '../services/api';

vi.mock('../services/api', () => ({
  authService: {
    login: vi.fn(),
    register: vi.fn(),
    getCurrentUser: vi.fn(),
  },
  getErrorMessage: (err: any) => err?.message || 'Error',
}));

describe('ProtectedRoute Component Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('redirects unauthenticated user to /login', async () => {
    vi.mocked(authService.getCurrentUser).mockRejectedValueOnce(new Error('Unauthenticated'));

    render(
      <MemoryRouter initialEntries={['/secret']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<div>Login Page</div>} />
            <Route
              path="/secret"
              element={
                <ProtectedRoute>
                  <div>Secret Content</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Login Page')).toBeInTheDocument();
    expect(screen.queryByText('Secret Content')).not.toBeInTheDocument();
  });

  it('renders children when authenticated with valid user and token', async () => {
    localStorage.setItem('token', 'valid-token');
    localStorage.setItem(
      'user',
      JSON.stringify({ id: 1, email: 'user@test.com', firstName: 'A', lastName: 'B', role: 'ROLE_USER' })
    );

    vi.mocked(authService.getCurrentUser).mockResolvedValueOnce({
      id: 1,
      email: 'user@test.com',
      firstName: 'A',
      lastName: 'B',
      role: 'ROLE_USER',
    });

    render(
      <MemoryRouter initialEntries={['/protected']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<div>Login Page</div>} />
            <Route
              path="/protected"
              element={
                <ProtectedRoute>
                  <div>Authorized Secret Content</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Authorized Secret Content')).toBeInTheDocument();
  });

  it('prevents regular ROLE_USER from accessing organizer route', async () => {
    localStorage.setItem('token', 'user-token');
    localStorage.setItem(
      'user',
      JSON.stringify({ id: 2, email: 'user@test.com', firstName: 'C', lastName: 'D', role: 'ROLE_USER' })
    );

    vi.mocked(authService.getCurrentUser).mockResolvedValueOnce({
      id: 2,
      email: 'user@test.com',
      firstName: 'C',
      lastName: 'D',
      role: 'ROLE_USER',
    });

    render(
      <MemoryRouter initialEntries={['/organizer']}>
        <AuthProvider>
          <Routes>
            <Route path="/events" element={<div>Events Home</div>} />
            <Route
              path="/organizer"
              element={
                <ProtectedRoute requireOrganizer={true}>
                  <div>Organizer Hub Only</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Events Home')).toBeInTheDocument();
    expect(screen.queryByText('Organizer Hub Only')).not.toBeInTheDocument();
  });
});
