import { useEffect, useState, type JSX } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import type { Account, Role } from '../domain/medical';
import { Avatar } from '../shared/Components';
import { Brand } from './Brand';
import { ThemeToggle } from './ThemeToggle';
import { ROLE_LABELS } from './workspaceContext';

type SiteHeaderProps = { account?: Account; role?: Role; onBook?: () => void };

export function SiteHeader({ account, role, onBook }: SiteHeaderProps): JSX.Element
{
    const [menuOpen, setMenuOpen] = useState(false);
    const { pathname } = useLocation();
    useEffect(() =>
    {
        setMenuOpen(false);
        window.scrollTo({ top: 0 });
    }, [pathname]);
    useEffect(() =>
    {
        function closeOnEscape(event: KeyboardEvent): void
        {
            if (event.key === 'Escape') setMenuOpen(false);
        }
        window.addEventListener('keydown', closeOnEscape);
        return () => window.removeEventListener('keydown', closeOnEscape);
    }, []);

    return <header className="site-header">
        <a className="skip-link" href="#main-content" onClick={(event) =>
        {
            event.preventDefault();
            document.getElementById('main-content')?.focus();
        }}>К содержимому</a>
        <div className="site-header-main site-container">
            <div className="site-header-note"><span className="sun-dot" />Медицина с теплом<small>Забота начинается с внимания</small></div>
            <Link className="site-brand" to="/" aria-label="Solus — на главную"><Brand /></Link>
            <div className="site-header-actions">
                <ThemeToggle />
                {account ? <Link className="header-account" to="/account" aria-label="Мой профиль">
                    <Avatar name={account.displayName} photoUrl={account.photoUrl} />
                    <span><strong>{account.displayName}</strong><small>{role ? ROLE_LABELS[role] : 'Мой профиль'}</small></span>
                </Link> : <Link className="text-link" to="/login">Личный кабинет</Link>}
                {onBook ? <button type="button" className="button button-primary header-book" onClick={onBook}>Записаться</button>
                    : !account && <Link className="button button-primary header-book" to="/login">Записаться</Link>}
                <button className="button button-secondary site-menu-toggle" type="button" aria-expanded={menuOpen}
                    aria-controls="site-navigation" onClick={() => setMenuOpen((value) => !value)}>{menuOpen ? 'Закрыть' : 'Меню'}</button>
            </div>
        </div>
        <nav id="site-navigation" className={'site-navigation' + (menuOpen ? ' is-open' : '')} aria-label="Основное меню">
            <div className="site-container">
                <NavLink to="/" end>Главная</NavLink><NavLink to="/services">Услуги и цены</NavLink>
                <NavLink to="/doctors">Наши врачи</NavLink><NavLink to="/offices">Адреса</NavLink>
                {account && role && ['Patient', 'Doctor', 'Receptionist'].includes(role) &&
                    <NavLink to="/appointments">{role === 'Receptionist' ? 'Приёмы пациентов' : 'Мои приёмы'}</NavLink>}
                {role === 'Patient' && <NavLink to="/results">Результаты</NavLink>}
                {(role === 'Doctor' || role === 'Admin') && <NavLink to="/schedule">Расписание</NavLink>}
                {account && role && (role === 'Admin' || role === 'Receptionist') && <NavLink to="/analytics">Аналитика</NavLink>}
                {role === 'Admin' && <NavLink to="/receptionists">Регистраторы</NavLink>}
                {account && <NavLink to="/account">Мой профиль</NavLink>}
            </div>
        </nav>
    </header>;
}

export function SiteFooter(): JSX.Element
{
    return <footer className="site-footer"><div className="site-container">
        <p>Пусть в каждом дне<br />будет больше солнца.</p>
        <nav aria-label="Ссылки внизу страницы"><Link to="/doctors">Наши врачи</Link><Link to="/services">Услуги и цены</Link><Link to="/offices">Адреса центра</Link></nav>
        <span>Solus · Медицинский центр</span>
    </div></footer>;
}
