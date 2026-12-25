import { useCallback, type JSX, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Sun } from 'lucide-react';
import type { MedicalCenterGateway } from '../../application/MedicalCenterGateway';
import type { BookingSelection } from '../../app/workspaceContext';
import { Loading, Retry, SectionHeader } from '../../shared/Components';
import { RemoteAvatar } from '../../shared/RemoteAvatar';
import { useResource } from '../../shared/useResource';
import { formatBuildingAddress, formatPrice } from '../../shared/format';
import { SERVICE_CATEGORIES } from '../directory/serviceCategories';
import HERO_SUN from '../../assets/sun-artistic-style.avif';

type HomePageProps = { gateway: MedicalCenterGateway; onBook?: (selection?: BookingSelection) => void; children?: ReactNode };

function HomeServices({ gateway }: Pick<HomePageProps, 'gateway'>): JSX.Element
{
    const load = useCallback((signal: AbortSignal) => gateway.listServices(signal), [gateway]);
    const { resource, reload } = useResource(load);
    const services = resource.status === 'ready' ? resource.data.filter((service) => service.status === 1) : [];
    const categories = Object.values(SERVICE_CATEGORIES).filter(({ id }) => services.some((service) => service.category === id));

    return <section className="home-section home-services"><div className="site-container">
        <span className="eyebrow">Помогаем заботиться о себе</span>
        <SectionHeader title="Ваше здоровье — в центре внимания" action={<Link className="text-link" to="/services">Все услуги</Link>} />
        <p className="section-intro">От консультации до обследования. Выберите нужное направление, познакомьтесь со специалистами и найдите удобное время.</p>
        {resource.status === 'loading' ? <Loading label="Загружаем услуги…" />
            : resource.status === 'error' ? <Retry message={resource.message} onRetry={reload} />
            : categories.length === 0 ? <p className="home-empty">Услуги появятся здесь, когда центр откроет запись.</p>
            : <div className="home-service-grid">
                {categories.map(({ id, name, detail, Icon }) =>
                {
                    const categoryServices = services.filter((service) => service.category === id);
                    const minPrice = Math.min(...categoryServices.map((service) => service.price));
                    return <Link className="panel home-service" key={id} to={'/services?category=' + id}>
                        <span className="service-illustration"><Icon size={35} strokeWidth={1.5} /></span>
                        <div><h3>{name}</h3><p>{detail}</p><span className="service-examples">{categoryServices.slice(0, 2).map((service) => service.name).join(' · ')}</span></div>
                        <strong className="service-price">от {formatPrice(minPrice)}</strong>
                    </Link>;
                })}
                <Link className="panel home-service home-service-personal" to="/account">
                    <span className="service-illustration"><Sun size={35} strokeWidth={1.5} /></span>
                    <div><h3>Личный кабинет</h3><p>Всё важное — рядом</p><span className="service-examples">Записи на приём и результаты посещений</span></div>
                    <strong className="service-price">Открыть</strong>
                </Link>
            </div>}
    </div></section>;
}

function HomeDoctors({ gateway, onBook }: HomePageProps): JSX.Element
{
    const load = useCallback((signal: AbortSignal) => gateway.listDoctors(signal), [gateway]);
    const { resource, reload } = useResource(load);
    const doctors = resource.status === 'ready' ? resource.data.filter((doctor) => doctor.isActive).slice(0, 3) : [];
    return <section className="home-section home-doctors"><div className="site-container">
        <span className="eyebrow">Знакомьтесь с Solus</span>
        <SectionHeader title="Специалисты, которым вы доверяете" action={<Link className="text-link" to="/doctors">Все врачи</Link>} />
        <p className="section-intro">Выберите врача по направлению и запишитесь на консультацию.</p>
        {resource.status === 'loading' ? <Loading label="Загружаем специалистов…" />
            : resource.status === 'error' ? <Retry message={resource.message} onRetry={reload} />
            : doctors.length === 0 ? <p className="home-empty">Информация о специалистах скоро появится.</p>
            : <div className="home-doctor-grid">{doctors.map((doctor) => <article key={doctor.id} className="panel home-doctor">
                <div className="doctor-portrait-wrap"><RemoteAvatar gateway={gateway} accountId={doctor.accountId} name={doctor.fullName} fallbackPhotoUrl={doctor.photoUrl} size="large" /></div>
                <h3>{doctor.fullName}</h3><p>{doctor.specializationName || 'Врач медицинского центра'}</p>
                {doctor.officeAddress && <small>{formatBuildingAddress(doctor.officeAddress)}</small>}
                {onBook ? <button className="button button-secondary" type="button" onClick={() => onBook({ doctorId: doctor.id })}>Записаться</button>
                    : <Link className="text-link" to="/doctors">О враче</Link>}
            </article>)}</div>}
    </div></section>;
}

function HomeAddresses({ gateway }: Pick<HomePageProps, 'gateway'>): JSX.Element
{
    const load = useCallback((signal: AbortSignal) => gateway.listOffices(signal), [gateway]);
    const { resource, reload } = useResource(load);
    const offices = resource.status === 'ready' ? resource.data.filter((office) => office.isActive).slice(0, 3) : [];
    return <section className="home-section home-addresses"><div className="site-container">
        <span className="eyebrow">Будем рады встрече</span>
        <SectionHeader title="Забота ближе, чем кажется" action={<Link className="text-link" to="/offices">Все адреса</Link>} />
        <p className="section-intro">Адреса и контакты медицинского центра.</p>
        {resource.status === 'loading' ? <Loading label="Загружаем адреса…" />
            : resource.status === 'error' ? <Retry message={resource.message} onRetry={reload} />
            : offices.length === 0 ? <p className="home-empty">Контакты центра пока не опубликованы.</p>
            : <div className="home-address-grid">{offices.map((office) => <article className="panel home-address" key={office.id}>
                <span className="icon-chip"><MapPin size={24} /></span><h3>{formatBuildingAddress(office.fullAddress)}</h3>
                {office.phoneNumber && <a className="text-link" href={'tel:' + office.phoneNumber.replace(/[^+\d]/g, '')}>{office.phoneNumber}</a>}
                <Link className="text-link" to="/offices">Подробнее об адресе</Link>
            </article>)}</div>}
    </div></section>;
}

export function HomePage({ gateway, onBook, children }: HomePageProps): JSX.Element
{
    return <div className="clinic-home">
        <section className="home-hero"><div className="site-container hero-layout">
            <div className="hero-copy"><span className="eyebrow"><span className="sun-dot" />Медицинский центр Solus</span>
                <h1>С заботой о здоровье.<br /><em>С теплом к вам.</em></h1>
                <p>Специалисты, обследования и результаты приёмов — всё, что нужно для заботы о себе, в одном месте.</p>
                <div className="hero-actions">{onBook ? <button className="button button-primary" type="button" onClick={() => onBook()}>Записаться на приём</button>
                    : <Link className="button button-primary" to="/doctors">Наши специалисты</Link>}
                    <Link className="text-link" to="/services">Услуги и цены</Link></div>
                <span className="hero-footnote">Ваш солнечный маршрут к заботе о себе</span>
            </div>
            <div className="hero-art" aria-hidden="true"><div className="hero-sun-orbit" /><img src={HERO_SUN} alt="" fetchPriority="high" /></div>
        </div></section>
        {children}
        <HomeServices gateway={gateway} /><HomeDoctors gateway={gateway} onBook={onBook} /><HomeAddresses gateway={gateway} />
        <section className="home-account-banner"><div className="site-container"><Sun size={42} strokeWidth={1.3} aria-hidden="true" />
            <div><h2>Забота о себе начинается с простого шага</h2><p>Записывайтесь к врачу и возвращайтесь к результатам приёмов в личном кабинете.</p></div>
            <Link className="button button-primary" to="/account">Мой кабинет</Link></div></section>
    </div>;
}
