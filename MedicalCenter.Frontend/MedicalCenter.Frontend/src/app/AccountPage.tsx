import { useRef, useState, type JSX } from 'react';
import { Link } from 'react-router-dom';
import { Sun } from 'lucide-react';
import type { Account } from '../domain/medical';
import type { MedicalCenterGateway } from '../application/MedicalCenterGateway';
import { Avatar, Notice, PageHeader } from '../shared/Components';
import { errorMessage } from '../shared/useResource';
import { ROLE_LABELS } from './workspaceContext';
import { ThemeToggle } from './ThemeToggle';
import { useProfilePhoto } from './useProfilePhoto';
import HERO_SUN from '../assets/sun-artistic-style.avif';

type AccountPageProps = {
    account: Account;
    gateway: MedicalCenterGateway;
    onRefreshAccount: () => Promise<void>;
    onLogout: () => Promise<void>;
};

export function AccountPage({ account, gateway, onRefreshAccount, onLogout }: AccountPageProps): JSX.Element
{
    const fileInput = useRef<HTMLInputElement>(null);
    const photo = useProfilePhoto(gateway, onRefreshAccount);
    const [error, setError] = useState('');
    const [loggingOut, setLoggingOut] = useState(false);

    async function logout(): Promise<void>
    {
        setLoggingOut(true);
        setError('');
        try { await onLogout(); }
        catch (reason) { setError(errorMessage(reason)); }
        finally { setLoggingOut(false); }
    }

    return <div className="profile-page">
        <PageHeader title="Мой профиль" description="Ваше личное пространство заботы" />
        <section className="profile-sun-banner">
            <div><span className="eyebrow">Solus рядом</span><h2>Пусть день будет солнечным</h2><p>А забота о себе — привычной и простой.</p></div>
            <img src={HERO_SUN} alt="" aria-hidden="true" />
        </section>
        <div className="profile-grid">
            <section className="panel profile-details">
                <div className="account-heading"><Avatar name={account.displayName} photoUrl={account.photoUrl} size="large" />
                    <div><h2>{account.displayName}</h2><p>{account.email}</p></div></div>
                <dl className="data-list"><div><dt>Роль</dt><dd>{account.roles.map((role) => ROLE_LABELS[role]).join(', ') || 'Роль не назначена'}</dd></div>
                    <div><dt>Электронная почта</dt><dd>{account.email}</dd></div></dl>
                <div className="profile-warm-note"><Sun size={25} strokeWidth={1.5} /><p>Немного внимания к себе сегодня — хорошее начало для завтрашнего дня.</p></div>
                <div className="profile-theme-row"><span>Оформление кабинета</span><ThemeToggle withLabel /></div>
                {error && <Notice tone="error">{error}</Notice>}
                <div className="profile-links"><Link className="text-link" to="/">На главную</Link>
                    <button className="button button-danger" type="button" onClick={() => void logout()} disabled={loggingOut || photo.busy}>{loggingOut ? 'Выходим…' : 'Выйти из кабинета'}</button></div>
            </section>
            <section className="panel profile-photo" aria-labelledby="profile-photo-heading" aria-busy={photo.busy}>
                <h2 id="profile-photo-heading">Фотография профиля</h2><p>Добавьте немного индивидуальности вашему кабинету.</p>
                <div className="photo-sun-frame"><Avatar name={account.displayName} photoUrl={photo.previewUrl ?? account.photoUrl} size="large" /></div>
                <input ref={fileInput} className="visually-hidden" tabIndex={-1} type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" aria-label="Фотография профиля"
                    disabled={photo.busy || loggingOut} onChange={(event) => { photo.select(event.currentTarget.files?.[0]); event.currentTarget.value = ''; }} />
                <p id="photo-help" className="photo-help">JPG или PNG, до 10 МБ</p>
                <div className="photo-actions">
                    <button className="button button-secondary" type="button" aria-describedby="photo-help" onClick={() => fileInput.current?.click()} disabled={photo.busy || loggingOut}>
                        {photo.file ? 'Выбрать другое фото' : account.photoUrl ? 'Изменить фотографию' : 'Выбрать фотографию'}</button>
                    {!photo.file && account.photoUrl && (
                        <button className="button button-secondary" type="button" onClick={() => void photo.remove()} disabled={photo.busy || loggingOut}>
                            {photo.busy ? 'Удаляем…' : 'Удалить фото'}
                        </button>
                    )}
                </div>
                {photo.file && <><p className="photo-filename">{photo.file.name}</p><div className="photo-actions">
                    <button className="button button-primary" type="button" disabled={photo.busy || loggingOut} onClick={() => void photo.save()}>{photo.busy ? 'Сохраняем…' : 'Сохранить фото'}</button>
                    <button className="text-link" type="button" disabled={photo.busy} onClick={photo.cancel}>Отмена</button></div></>}
                {photo.error && <Notice tone="error">{photo.error}</Notice>}{photo.message && <Notice tone="success">{photo.message}</Notice>}
            </section>
        </div>
    </div>;
}
