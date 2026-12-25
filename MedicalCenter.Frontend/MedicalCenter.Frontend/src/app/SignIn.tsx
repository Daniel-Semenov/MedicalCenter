import type { JSX } from 'react';
import { useState, type FormEvent } from 'react';
import type { LoginInput, RegisterPatientInput } from '../domain/medical';
import { Notice } from '../shared/Components';
import { errorMessage } from '../shared/useResource';
import { Link } from 'react-router-dom';
import { Brand } from './Brand';

type SignInProps = {
    onLogin: (input: LoginInput) => Promise<void>;
    sessionMessage?: string;
    onRegisterPatient?: (input: RegisterPatientInput) => Promise<void>;
};

export function SignIn({ onLogin, onRegisterPatient, sessionMessage }: SignInProps): JSX.Element
{
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const [registering, setRegistering] = useState(false);

    async function submit(input: LoginInput, patient?: RegisterPatientInput): Promise<void>
    {
        setBusy(true);
        setError('');

        try
        {
            if (patient && onRegisterPatient) await onRegisterPatient(patient);
            else await onLogin(input);
        }
        catch (reason)
        {
            setError(errorMessage(reason));
        }
        finally
        {
            setBusy(false);
        }
    }

    function submitCredentials(event: FormEvent<HTMLFormElement>): void
    {
        event.preventDefault();
        const credentials = { email: email.trim(), password };
        if (!registering)
        {
            void submit(credentials);
            return;
        }
        const fields = new FormData(event.currentTarget);
        const firstName = String(fields.get('firstName')).trim();
        const lastName = String(fields.get('lastName')).trim();
        if (!firstName || !lastName)
        {
            setError('Укажите имя и фамилию.');
            return;
        }
        void submit(credentials, { ...credentials, firstName, lastName });
    }

    return (
        <main className="signin">
            <div className="signin-layout">
                <Link className="signin-brand" to="/" aria-label="Solus — на главную"><Brand /></Link>
                <div className="signin-card panel">
                    <h1>{registering ? 'Регистрация пациента' : 'Вход в кабинет'}</h1>
                    <p>{registering ? 'После регистрации откроется кабинет пациента.' : 'Войдите под учётной записью Solus.'}</p>
                    {sessionMessage && <Notice>{sessionMessage}</Notice>}
                    {error && <Notice tone="error">{error}</Notice>}
                    <form className="form-stack" onSubmit={submitCredentials}>
                        {registering && <>
                            <label className="field">Имя
                                <input className="input" name="firstName" autoComplete="given-name" maxLength={100} required />
                            </label>
                            <label className="field">Фамилия
                                <input className="input" name="lastName" autoComplete="family-name" maxLength={100} required />
                            </label>
                        </>}
                        <label className="field">Электронная почта
                            <input className="input" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
                        </label>
                        <label className="field">Пароль
                            <input className="input" type="password" autoComplete={registering ? 'new-password' : 'current-password'}
                                minLength={registering ? 8 : undefined} maxLength={registering ? 15 : undefined} required value={password} onChange={(event) => setPassword(event.target.value)} />
                        </label>
                        <button className="button button-primary signin-submit" type="submit" disabled={busy}>
                            {registering ? (busy ? 'Регистрация…' : 'Зарегистрироваться') : (busy ? 'Вход…' : 'Войти')}
                        </button>
                        {onRegisterPatient && <button className="text-link signin-switch" type="button" disabled={busy} onClick={() =>
                        {
                            setRegistering((value) => !value);
                            setPassword('');
                            setError('');
                        }}>{registering ? 'Вернуться ко входу' : 'Зарегистрироваться как пациент'}</button>}
                    </form>
                </div>
                <Link className="signin-home text-link" to="/">На главную</Link>
            </div>
        </main>
    );
}

