import type { JSX } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import type { Account, Patient } from '../domain/medical';
import type { AppProps } from './App';
import { AccountPage } from './AccountPage';
import { WorkspaceContext, workspaceRole, type BookingSelection } from './workspaceContext';
import { SiteHeader, SiteFooter } from './SiteChrome';
import { AppointmentsPage } from '../features/appointments/AppointmentsPage';
import { ResultsPage } from '../features/results/ResultsPage';
import { BookingDialog } from '../features/appointments/BookingDialog';
import { DoctorsPage } from '../features/directory/DoctorsPage';
import { AddressesPage } from '../features/directory/AddressesPage';
import { ServicesPage } from '../features/directory/ServicesPage';
import { OverviewPage } from '../features/overview/OverviewPage';
import { SchedulePage } from '../features/schedule/SchedulePage';
import { AnalyticsPage } from '../features/analytics/AnalyticsPage';
import { ReceptionistsPage } from '../features/admin/ReceptionistsPage';

type WorkspaceProps = AppProps & { account: Account; onLogout: () => Promise<void>; onRefreshAccount: () => Promise<void> };

export function Workspace({ gateway, account, onLogout, onRefreshAccount }: WorkspaceProps): JSX.Element
{
    const [booking, setBooking] = useState<BookingSelection | null>(null);
    const [revision, setRevision] = useState(0);
    const [receptionPatient, setReceptionPatient] = useState<Patient | null>(null);
    const [confirmation, setConfirmation] = useState('');
    const location = useLocation();
    const navigate = useNavigate();
    const role = workspaceRole(account);
    const canBook = role === 'Receptionist' || Boolean(role === 'Patient' && account.patientId);
    const hasVisits = role === 'Patient' || role === 'Doctor' || role === 'Receptionist';
    useEffect(() =>
    {
        if (!confirmation) return;
        const timer = window.setTimeout(() => setConfirmation(''), 6500);
        return () => window.clearTimeout(timer);
    }, [confirmation]);
    const refresh = useCallback((): void => setRevision((value) => value + 1), []);
    const book = useCallback((selection: BookingSelection = {}): void =>
    {
        if (canBook) setBooking({ ...selection, patient: selection.patient ?? receptionPatient ?? undefined });
    }, [canBook, receptionPatient]);
    const booked = useCallback((id: string, patient: Patient): void =>
    {
        if (role === 'Receptionist') setReceptionPatient(patient);
        setRevision((value) => value + 1);
        setConfirmation('Приём успешно записан.');
        setBooking(null);
        navigate('/appointments?view=' + encodeURIComponent(id));
    }, [navigate, role]);

    return <WorkspaceContext.Provider value={{ gateway, account, role, revision, refresh, book, receptionPatient, setReceptionPatient }}>
        <div className="site-layout">
            <SiteHeader account={account} role={role} onBook={canBook ? book : undefined} />
            <main className={location.pathname === '/' ? 'home-content' : 'site-content'} id="main-content" tabIndex={-1}>
                <Routes>
                    <Route index element={<OverviewPage />} />
                    <Route path="appointments" element={hasVisits ? <AppointmentsPage /> : <Navigate to="/" replace />} />
                    <Route path="results" element={role === 'Patient' ? <ResultsPage /> : <Navigate to="/" replace />} />
                    <Route path="schedule" element={role === 'Doctor' ? <SchedulePage gateway={gateway} doctorId={account.doctorId} />
                        : role === 'Admin' ? <SchedulePage gateway={gateway} canChooseDoctor />
                        : <Navigate to="/" replace />} />
                    <Route path="analytics" element={role === 'Admin' || role === 'Receptionist' ? <AnalyticsPage /> : <Navigate to="/" replace />} />
                    <Route path="receptionists" element={role === 'Admin' ? <ReceptionistsPage /> : <Navigate to="/" replace />} />
                    <Route path="doctors" element={<DoctorsPage gateway={gateway} canBook={canBook} onBook={book} />} />
                    <Route path="services" element={<ServicesPage gateway={gateway} canBook={canBook} onBook={book} />} />
                    <Route path="offices" element={<AddressesPage gateway={gateway} />} />
                    <Route path="account" element={<AccountPage account={account} gateway={gateway} onRefreshAccount={onRefreshAccount} onLogout={onLogout} />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </main><SiteFooter />
        </div>
        {booking && <BookingDialog selection={booking} onClose={() => setBooking(null)} onBooked={booked} />}
        {confirmation && <div className="toast" role="status">{confirmation}<button type="button" className="icon-button" onClick={() => setConfirmation('')}>Закрыть</button></div>}
    </WorkspaceContext.Provider>;
}
