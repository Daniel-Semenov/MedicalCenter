import type { JSX } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useCallback } from 'react';
import type { MedicalCenterGateway } from '../application/MedicalCenterGateway';
import { SignIn } from './SignIn';
import { Brand } from './Brand';
import { Workspace } from './Workspace';
import { useAccountSession } from './useAccountSession';
import { Loading } from '../shared/Components';
import { SiteHeader, SiteFooter } from './SiteChrome';
import { HomePage } from '../features/home/HomePage';
import { DoctorsPage } from '../features/directory/DoctorsPage';
import { ServicesPage } from '../features/directory/ServicesPage';
import { AddressesPage } from '../features/directory/AddressesPage';

export type AppProps = { gateway: MedicalCenterGateway };

export function App({ gateway }: AppProps): JSX.Element
{
    const { session, login, logout, registerPatient, refreshAccount } = useAccountSession(gateway);
    const navigate = useNavigate();
    const location = useLocation();
    const openSignIn = useCallback((): void => { navigate('/login'); }, [navigate]);

    if (session.state === 'loading')
    {
        return <main className="signin"><div className="signin-layout"><div className="signin-brand"><Brand /></div>
            <div className="signin-card panel"><Loading label="Открываем Solus…" /></div></div></main>;
    }
    if (session.account)
    {
        return <Workspace key={session.account.userId} gateway={gateway} account={session.account}
            onLogout={logout} onRefreshAccount={refreshAccount} />;
    }
    if (location.pathname === '/login')
    {
        return <SignIn onLogin={login} onRegisterPatient={registerPatient} sessionMessage={session.message} />;
    }
    return <div className="site-layout">
        <SiteHeader />
        <main id="main-content" className={location.pathname === '/' ? 'home-content' : 'site-content'} tabIndex={-1}>
            <Routes>
                <Route index element={<HomePage gateway={gateway} onBook={openSignIn} />} />
                <Route path="doctors" element={<DoctorsPage gateway={gateway} canBook onBook={openSignIn} />} />
                <Route path="services" element={<ServicesPage gateway={gateway} canBook onBook={openSignIn} />} />
                <Route path="offices" element={<AddressesPage gateway={gateway} />} />
                <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
        </main>
        <SiteFooter />
    </div>;
}
