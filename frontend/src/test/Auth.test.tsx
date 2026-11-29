import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { authService } from '../services/api';

vi.mock('../services/api', () => ({
  authService: {
    login: vi.fn(),
    register: vi.fn(),
    getCurrentUser: vi.fn(),
  },
  getErrorMessage: (err: any) => err?.message || 'Error occurred',
}));

describe('Authentication Flow Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders login page and allows user to sign in successfully', async () => {
    const mockAuthResponse = {
      token: 'mock-jwt-token',
      type: 'Bearer',
      user: {
        id: 1,
        email: 'test@example.com',
        firstName: 'Test',
        lastName: 'User',
        role: 'ROLE_USER' as const,
      },
    };

    vi.mocked(authService.login).mockResolvedValueOnce(mockAuthResponse);

    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <LoginPage />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Sign in to EventFlow/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/user@example.com/i), {
      target: { value: 'test@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText(/••••••••/i), {
      target: { value: 'password123' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(authService.login).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123',
      });
      expect(localStorage.getItem('token')).toBe('mock-jwt-token');
    });
  });

  it('displays error message when login fails', async () => {
    vi.mocked(authService.login).mockRejectedValueOnce(new Error('Invalid email or password'));

    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <LoginPage />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText(/user@example.com/i), {
      target: { value: 'wrong@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText(/••••••••/i), {
      target: { value: 'wrongpass' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByText(/Invalid email or password/i)).toBeInTheDocument();
    });
  });

  it('renders registration form without exposing organizer role selection and submits user data', async () => {
    const mockAuthResponse = {
      token: 'new-user-jwt',
      type: 'Bearer',
      user: {
        id: 2,
        email: 'newuser@example.com',
        firstName: 'Jane',
        lastName: 'Doe',
        role: 'ROLE_USER' as const,
      },
    };

    vi.mocked(authService.register).mockResolvedValueOnce(mockAuthResponse);

    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <RegisterPage />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Create your account/i)).toBeInTheDocument();

    // Verify organizer role selector is NOT present
    expect(screen.queryByLabelText(/role/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/organizer/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Jane'), { target: { value: 'Jane' } });
    fireEvent.change(screen.getByPlaceholderText('Doe'), { target: { value: 'Doe' } });
    fireEvent.change(screen.getByPlaceholderText('jane.doe@example.com'), {
      target: { value: 'newuser@example.com' },
    });

    const passwordInputs = screen.getAllByPlaceholderText(/••••••••/i);
    fireEvent.change(passwordInputs[0], { target: { value: 'securePass123' } });
    fireEvent.change(passwordInputs[1], { target: { value: 'securePass123' } });

    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

    await waitFor(() => {
      expect(authService.register).toHaveBeenCalledWith({
        firstName: 'Jane',
        lastName: 'Doe',
        email: 'newuser@example.com',
        password: 'securePass123',
      });
      expect(localStorage.getItem('token')).toBe('new-user-jwt');
    });
  });
});
