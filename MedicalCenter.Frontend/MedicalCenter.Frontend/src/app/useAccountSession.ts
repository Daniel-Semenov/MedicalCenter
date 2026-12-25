import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { MedicalCenterGateway } from '../application/MedicalCenterGateway';
import type { Account, LoginInput, RegisterPatientInput } from '../domain/medical';

type Session = { state: 'loading' } | { state: 'ready'; account: Account | null; message?: string };

type AccountSession = {
    session: Session;
    login: (input: LoginInput) => Promise<void>;
    registerPatient: (input: RegisterPatientInput) => Promise<void>;
    logout: () => Promise<void>;
    refreshAccount: () => Promise<void>;
};

export function useAccountSession(gateway: MedicalCenterGateway): AccountSession
{
    const [session, setSession] = useState<Session>({ state: 'loading' });
    const navigate = useNavigate();

    useEffect(() =>
    {
        let active = true;

        void gateway.restoreSession().then(
            (account) => { if (active) setSession({ state: 'ready', account }); },
            () => { if (active) setSession({ state: 'ready', account: null, message: 'Не удалось восстановить сеанс. Войдите снова.' }); }
        );

        function expire(): void
        {
            setSession({ state: 'ready', account: null, message: 'Сеанс завершён. Войдите снова.' });
        }

        window.addEventListener('medicalcenter:session-expired', expire);

        return () =>
        {
            active = false;
            window.removeEventListener('medicalcenter:session-expired', expire);
        };
    }, [gateway]);

    const pendingPatient = session.state === 'ready' && session.account?.roles.includes('Patient')
        && !session.account.patientId ? session.account.userId : undefined;

    useEffect(() =>
    {
        if (!pendingPatient) return;
        let active = true;
        let retry: number;
        async function refreshProfile(): Promise<void>
        {
            const account = await gateway.restoreSession().catch(() => null);
            if (!active) return;
            if (account && account.userId === pendingPatient && account.patientId)
            {
                setSession((current) => current.state === 'ready' && current.account?.userId === pendingPatient
                    ? { state: 'ready', account } : current);
                return;
            }
            retry = window.setTimeout(() => void refreshProfile(), 3000);
        }
        retry = window.setTimeout(() => void refreshProfile(), 1000);
        return () => { active = false; window.clearTimeout(retry); };
    }, [gateway, pendingPatient]);

    const login = useCallback(async (input: LoginInput): Promise<void> =>
    {
        const account = await gateway.login(input);
        setSession({ state: 'ready', account });
        navigate('/', { replace: true });
    }, [gateway, navigate]);

    const registerPatient = useCallback(async (input: RegisterPatientInput): Promise<void> =>
    {
        const account = await gateway.registerPatient(input);
        setSession({ state: 'ready', account });
        navigate('/', { replace: true });
    }, [gateway, navigate]);

    const logout = useCallback(async (): Promise<void> =>
    {
        try
        {
            await gateway.logout();
        }
        finally
        {
            setSession({ state: 'ready', account: null });
            navigate('/', { replace: true });
        }
    }, [gateway, navigate]);

    const refreshAccount = useCallback(async (): Promise<void> =>
    {
        const account = await gateway.restoreSession();
        if (!account) throw new Error('Сеанс завершён. Войдите снова.');
        setSession((current) => current.state === 'ready' && current.account?.userId === account.userId
            ? { state: 'ready', account } : current);
    }, [gateway]);

    return { session, login, registerPatient, logout, refreshAccount };
}
