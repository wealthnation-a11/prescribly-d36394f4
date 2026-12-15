import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';

const state = vi.hoisted(() => ({ role: null as string | null, loading: true }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'patient-test' }, loading: false }),
}));
vi.mock('@/hooks/useUserRole', () => ({
  useUserRole: () => ({
    role: state.role, loading: state.loading,
    isPatient: state.role === 'patient' || state.role === 'user',
    isAdmin: state.role === 'admin', isDoctor: state.role === 'doctor',
  }),
}));
vi.mock('@/hooks/useHerbalPractitioner', () => ({
  useHerbalPractitioner: () => ({ isApproved: false, isLoading: false }),
}));
vi.mock('@/hooks/useDoctorApproval', () => ({
  useDoctorApproval: () => ({ isApproved: false, isLoading: false }),
}));

afterEach(cleanup);
function PatientScreen() {
  return <MemoryRouter initialEntries={['/user-dashboard']}>
    <Routes>
      <Route path="/user-dashboard" element={<ProtectedRoute requirePatient><p>Patient dashboard content</p></ProtectedRoute>} />
      <Route path="/dashboard" element={<p>Correct account dashboard</p>} />
    </Routes>
  </MemoryRouter>;
}

describe('patient dashboard access during sign-in', () => {
  it('waits for the role and then opens the patient dashboard', () => {
    state.role = null;
    state.loading = true;
    const view = render(<PatientScreen />);
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    expect(screen.queryByText('Patient dashboard content')).not.toBeInTheDocument();
    state.role = 'patient';
    state.loading = false;
    view.rerender(<PatientScreen />);
    expect(screen.getByText('Patient dashboard content')).toBeInTheDocument();
  });
  it('also admits the supported user role', () => {
    state.role = 'user';
    state.loading = false;
    render(<PatientScreen />);
    expect(screen.getByText('Patient dashboard content')).toBeInTheDocument();
  });
  it.each(['doctor', 'admin'])('redirects %s accounts instead of admitting them', (role) => {
    state.role = role;
    state.loading = false;
    render(<PatientScreen />);
    expect(screen.getByText('Correct account dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Patient dashboard content')).not.toBeInTheDocument();
  });
});