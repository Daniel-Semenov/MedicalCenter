import type { JSX } from 'react';
import { useCallback, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useWorkspace } from '../../app/workspaceContext';
import type { Doctor, Office, Receptionist, Service, ServiceCategory, Specialization } from '../../domain/medical';
import { Dialog, Loading, Notice, Retry } from '../../shared/Components';
import { formatBuildingAddress } from '../../shared/format';
import { errorMessage, useResource } from '../../shared/useResource';
import { SERVICE_CATEGORIES } from '../directory/serviceCategories';
import {
    CAREER_MIN_YEAR, CITY_MAX_LENGTH, PERSON_NAME_MAX_LENGTH, STREET_MAX_LENGTH,
    findDuplicate, normalizePhone, validateEmail, validateName, validatePersonName, validatePhone, validatePrice,
} from './catalogValidation';
import './admin.css';

const CURRENT_YEAR = new Date().getFullYear();
const PROFILE_POLL_ATTEMPTS = 15;
const PROFILE_POLL_DELAY_MS = 1000;

// Profiles are created asynchronously from AccountCreated events; wait for the consumer.
async function awaitProfile<T>(lookup: () => Promise<T | null>): Promise<T>
{
    for (let attempt = 0; attempt < PROFILE_POLL_ATTEMPTS; attempt += 1)
    {
        const profile = await lookup();
        if (profile) return profile;
        await new Promise((resolve) => setTimeout(resolve, PROFILE_POLL_DELAY_MS));
    }
    throw new Error('Учётная запись создана, но профиль ещё не появился. Повторите сохранение через несколько секунд.');
}

type StaffDialogProps<T> = { existing?: T; onClose: () => void; onSaved: () => void };

export function DoctorFormDialog({ existing, onClose, onSaved }: StaffDialogProps<Doctor>): JSX.Element
{
    const { gateway } = useWorkspace();
    const [lastName, setLastName] = useState(existing?.lastName ?? '');
    const [firstName, setFirstName] = useState(existing?.firstName ?? '');
    const [middleName, setMiddleName] = useState(existing?.middleName ?? '');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [specializationId, setSpecializationId] = useState(existing?.specializationId ?? '');
    const [officeId, setOfficeId] = useState(existing?.officeId ?? '');
    const [careerStartYear, setCareerStartYear] = useState(existing?.careerStartYear ?? CURRENT_YEAR);
    const [serviceIds, setServiceIds] = useState<string[]>(existing?.serviceIds ?? []);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const load = useCallback((signal: AbortSignal) =>
        Promise.all([gateway.listSpecializations(signal), gateway.listOffices(signal), gateway.listServices(signal)]), [gateway]);
    const { resource, reload } = useResource(load);
    const specializations = resource.status === 'ready' ? resource.data[0] : [];
    const offices = resource.status === 'ready' ? resource.data[1].filter((office) => office.isActive) : [];
    const services = resource.status === 'ready' ? resource.data[2].filter((service) => service.status === 1) : [];
    const compatibleServices = specializationId
        ? services.filter((service) => service.specializationId === specializationId)
        : [];

    function selectSpecialization(id: string): void
    {
        setSpecializationId(id);
        setServiceIds((current) => current.filter((serviceId) =>
            services.some((service) => service.id === serviceId && service.specializationId === id)));
    }

    function toggleService(id: string): void
    {
        setServiceIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
    }

    async function save(): Promise<void>
    {
        if (busy) return;
        const problem =
            validatePersonName(lastName, 'Фамилия')
            ?? validatePersonName(firstName, 'Имя')
            ?? (middleName.trim().length > PERSON_NAME_MAX_LENGTH ? `Отчество: не длиннее ${PERSON_NAME_MAX_LENGTH} символов.` : null)
            ?? (!specializationId ? 'Выберите специализацию.' : null)
            ?? (!officeId ? 'Выберите адрес здания.' : null)
            ?? (!Number.isInteger(careerStartYear) || careerStartYear < CAREER_MIN_YEAR || careerStartYear > CURRENT_YEAR
                ? `Год начала практики: целое число от ${CAREER_MIN_YEAR} до ${CURRENT_YEAR}.` : null);
        if (problem)
        {
            setError(problem);
            return;
        }
        if (!existing)
        {
            const emailProblem = validateEmail(email);
            if (emailProblem) { setError(emailProblem); return; }
            if (password.length < 8 || !/\d/.test(password))
            {
                setError('Пароль: минимум 8 символов, хотя бы одна цифра.');
                return;
            }
        }

        setBusy(true);
        setError('');
        try
        {
            const specialization = specializations.find((item) => item.id === specializationId);
            const office = offices.find((item) => item.id === officeId);
            const input = {
                firstName: firstName.trim(),
                lastName: lastName.trim(),
                middleName: middleName.trim() || undefined,
                specializationId,
                specializationName: specialization?.name,
                officeId,
                officeAddress: office ? formatBuildingAddress(office.fullAddress) : undefined,
                careerStartYear,
                photoUrl: existing?.rawPhotoUrl ?? null,
                services: serviceIds
                    .map((id) => services.find((service) => service.id === id))
                    .filter((service): service is Service => Boolean(service))
                    .map((service) => ({ serviceId: service.id, serviceName: service.name })),
            };

            let doctorId = existing?.id;
            if (!doctorId)
            {
                const accountId = await gateway.createStaffAccount({
                    email: email.trim(), password, firstName: firstName.trim(), lastName: lastName.trim(), role: 'Doctor',
                });
                const profile = await awaitProfile(() => gateway.getDoctorByAccount(accountId));
                doctorId = profile.id;
            }
            await gateway.updateDoctor(doctorId, input);
            onSaved();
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

    return (
        <Dialog title={existing ? 'Редактирование врача' : 'Новый врач'} onClose={onClose} locked={busy} wide>
            {resource.status === 'loading' ? <Loading label="Загружаем справочники…" /> : resource.status === 'error' ? (
                <Retry message={resource.message} onRetry={reload} />
            ) : (
                <div className="form-grid">
                    <label className="field">Фамилия
                        <input className="input" value={lastName} maxLength={PERSON_NAME_MAX_LENGTH} onChange={(event) => setLastName(event.target.value)} disabled={busy} />
                    </label>
                    <label className="field">Имя
                        <input className="input" value={firstName} maxLength={PERSON_NAME_MAX_LENGTH} onChange={(event) => setFirstName(event.target.value)} disabled={busy} />
                    </label>
                    <label className="field">Отчество
                        <input className="input" value={middleName} maxLength={PERSON_NAME_MAX_LENGTH} onChange={(event) => setMiddleName(event.target.value)} disabled={busy} />
                    </label>
                    <label className="field">Год начала практики
                        <input className="input" type="number" min={CAREER_MIN_YEAR} max={CURRENT_YEAR} value={careerStartYear}
                            onChange={(event) => setCareerStartYear(Number(event.target.value))} disabled={busy} />
                    </label>
                    {!existing && <>
                        <label className="field">Электронная почта
                            <input className="input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={busy} />
                        </label>
                        <label className="field">Пароль
                            <span className="password-field">
                                <input className="input" type={showPassword ? 'text' : 'password'} value={password}
                                    onChange={(event) => setPassword(event.target.value)} disabled={busy} />
                                <button type="button" className="icon-button password-toggle" onClick={() => setShowPassword((value) => !value)}
                                    aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'} disabled={busy}>
                                    {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                                </button>
                            </span>
                        </label>
                    </>}
                    <label className="field">Специализация
                        <select className="input" value={specializationId} onChange={(event) => selectSpecialization(event.target.value)} disabled={busy}>
                            <option value="">Выберите специализацию</option>
                            {specializations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                        </select>
                    </label>
                    <label className="field">Адрес здания
                        <select className="input" value={officeId} onChange={(event) => setOfficeId(event.target.value)} disabled={busy}>
                            <option value="">Выберите адрес</option>
                            {offices.map((item) => <option key={item.id} value={item.id}>{formatBuildingAddress(item.fullAddress)}</option>)}
                        </select>
                    </label>
                    <fieldset className="field admin-check-field">
                        <legend>Оказываемые услуги (в рамках специализации)</legend>
                        {!specializationId ? <p className="admin-hint">Сначала выберите специализацию.</p>
                            : compatibleServices.length === 0 ? <p className="admin-hint">В этой специализации пока нет активных услуг.</p>
                            : (
                                <div className="admin-check-list">
                                    {compatibleServices.map((service) => (
                                        <label key={service.id} className="admin-check">
                                            <input type="checkbox" checked={serviceIds.includes(service.id)} disabled={busy}
                                                onChange={() => toggleService(service.id)} />
                                            <span>{service.name}</span>
                                        </label>
                                    ))}
                                </div>
                            )}
                    </fieldset>
                </div>
            )}
            {error && <Notice tone="error">{error}</Notice>}
            <div className="dialog-actions">
                <button type="button" className="button button-secondary" onClick={onClose} disabled={busy}>Отмена</button>
                <button type="button" className="button button-primary" onClick={() => void save()}
                    disabled={busy || resource.status !== 'ready'}>
                    {busy ? 'Сохраняем…' : existing ? 'Сохранить' : 'Создать врача'}
                </button>
            </div>
        </Dialog>
    );
}

export function ReceptionistFormDialog({ existing, onClose, onSaved }: StaffDialogProps<Receptionist>): JSX.Element
{
    const { gateway } = useWorkspace();
    const [lastName, setLastName] = useState(existing?.lastName ?? '');
    const [firstName, setFirstName] = useState(existing?.firstName ?? '');
    const [middleName, setMiddleName] = useState(existing?.middleName ?? '');
    const [email, setEmail] = useState(existing?.email ?? '');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [officeId, setOfficeId] = useState(existing?.officeId ?? '');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const load = useCallback((signal: AbortSignal) => gateway.listOffices(signal), [gateway]);
    const { resource, reload } = useResource(load);
    const offices = resource.status === 'ready' ? resource.data.filter((office) => office.isActive) : [];

    async function save(): Promise<void>
    {
        if (busy) return;
        const problem =
            validatePersonName(lastName, 'Фамилия')
            ?? validatePersonName(firstName, 'Имя')
            ?? (middleName.trim().length > PERSON_NAME_MAX_LENGTH ? `Отчество: не длиннее ${PERSON_NAME_MAX_LENGTH} символов.` : null)
            ?? validateEmail(email)
            ?? (!officeId ? 'Выберите адрес работы.' : null);
        if (problem)
        {
            setError(problem);
            return;
        }
        if (!existing && (password.length < 8 || !/\d/.test(password)))
        {
            setError('Пароль: минимум 8 символов, хотя бы одна цифра.');
            return;
        }

        setBusy(true);
        setError('');
        try
        {
            const office = offices.find((item) => item.id === officeId);
            const input = {
                firstName: firstName.trim(),
                lastName: lastName.trim(),
                middleName: middleName.trim() || undefined,
                email: email.trim(),
                officeId,
                officeAddress: office ? formatBuildingAddress(office.fullAddress) : undefined,
                photoUrl: existing?.rawPhotoUrl ?? null,
            };

            let receptionistId = existing?.id;
            if (!receptionistId)
            {
                const accountId = await gateway.createStaffAccount({
                    email: email.trim(), password, firstName: firstName.trim(), lastName: lastName.trim(), role: 'Receptionist',
                });
                const profile = await awaitProfile(() => gateway.getReceptionistByAccount(accountId));
                receptionistId = profile.id;
            }
            await gateway.updateReceptionist(receptionistId, input);
            onSaved();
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

    return (
        <Dialog title={existing ? 'Редактирование регистратора' : 'Новый регистратор'} onClose={onClose} locked={busy}>
            {resource.status === 'loading' ? <Loading label="Загружаем адреса…" /> : resource.status === 'error' ? (
                <Retry message={resource.message} onRetry={reload} />
            ) : (
                <div className="form-grid">
                    <label className="field">Фамилия
                        <input className="input" value={lastName} maxLength={PERSON_NAME_MAX_LENGTH} onChange={(event) => setLastName(event.target.value)} disabled={busy} />
                    </label>
                    <label className="field">Имя
                        <input className="input" value={firstName} maxLength={PERSON_NAME_MAX_LENGTH} onChange={(event) => setFirstName(event.target.value)} disabled={busy} />
                    </label>
                    <label className="field">Отчество
                        <input className="input" value={middleName} maxLength={PERSON_NAME_MAX_LENGTH} onChange={(event) => setMiddleName(event.target.value)} disabled={busy} />
                    </label>
                    <label className="field">Электронная почта
                        <input className="input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={busy} />
                    </label>
                    {!existing && (
                        <label className="field">Пароль
                            <span className="password-field">
                                <input className="input" type={showPassword ? 'text' : 'password'} value={password}
                                    onChange={(event) => setPassword(event.target.value)} disabled={busy} />
                                <button type="button" className="icon-button password-toggle" onClick={() => setShowPassword((value) => !value)}
                                    aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'} disabled={busy}>
                                    {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                                </button>
                            </span>
                        </label>
                    )}
                    <label className="field">Адрес работы
                        <select className="input" value={officeId} onChange={(event) => setOfficeId(event.target.value)} disabled={busy}>
                            <option value="">Выберите адрес</option>
                            {offices.map((item) => <option key={item.id} value={item.id}>{formatBuildingAddress(item.fullAddress)}</option>)}
                        </select>
                    </label>
                </div>
            )}
            {error && <Notice tone="error">{error}</Notice>}
            <div className="dialog-actions">
                <button type="button" className="button button-secondary" onClick={onClose} disabled={busy}>Отмена</button>
                <button type="button" className="button button-primary" onClick={() => void save()}
                    disabled={busy || resource.status !== 'ready'}>
                    {busy ? 'Сохраняем…' : existing ? 'Сохранить' : 'Создать регистратора'}
                </button>
            </div>
        </Dialog>
    );
}

export function OfficeFormDialog({ existing, onClose, onSaved }: StaffDialogProps<Office>): JSX.Element
{
    const { gateway } = useWorkspace();
    const [city, setCity] = useState(existing?.city ?? '');
    const [street, setStreet] = useState(existing?.street ?? '');
    const [houseNumber, setHouseNumber] = useState(existing?.houseNumber ?? 1);
    const [phoneNumber, setPhoneNumber] = useState(existing?.phoneNumber ?? '');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    async function save(): Promise<void>
    {
        if (busy) return;
        const problem =
            (!city.trim() ? 'Город: обязательное поле.' : null)
            ?? (city.trim().length > CITY_MAX_LENGTH ? `Город: не длиннее ${CITY_MAX_LENGTH} символов.` : null)
            ?? (!street.trim() ? 'Улица: обязательное поле.' : null)
            ?? (street.trim().length > STREET_MAX_LENGTH ? `Улица: не длиннее ${STREET_MAX_LENGTH} символов.` : null)
            ?? (!Number.isInteger(houseNumber) || houseNumber <= 0 ? 'Номер дома: положительное целое число.' : null)
            ?? validatePhone(phoneNumber);
        if (problem)
        {
            setError(problem);
            return;
        }

        setBusy(true);
        setError('');
        try
        {
            const input = {
                city: city.trim(),
                street: street.trim(),
                houseNumber,
                // The schema stores a room number, but addresses are building-level; keep the existing value or 1.
                officeNumber: existing?.officeNumber ?? 1,
                phoneNumber: normalizePhone(phoneNumber),
            };
            if (existing) await gateway.updateOffice(existing.id, input);
            else await gateway.createOffice(input);
            onSaved();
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

    return (
        <Dialog title={existing ? 'Редактирование адреса' : 'Новый адрес'} onClose={onClose} locked={busy}>
            <div className="form-grid">
                <label className="field">Город
                    <input className="input" value={city} maxLength={CITY_MAX_LENGTH} onChange={(event) => setCity(event.target.value)} disabled={busy} />
                </label>
                <label className="field">Улица
                    <input className="input" value={street} maxLength={STREET_MAX_LENGTH} onChange={(event) => setStreet(event.target.value)} disabled={busy} />
                </label>
                <label className="field">Дом
                    <input className="input" type="number" min={1} value={houseNumber}
                        onChange={(event) => setHouseNumber(Number(event.target.value))} disabled={busy} />
                </label>
                <label className="field">Телефон
                    <input className="input" type="tel" value={phoneNumber} placeholder="+375291234567"
                        onChange={(event) => setPhoneNumber(event.target.value)} disabled={busy} />
                </label>
            </div>
            <p className="admin-hint">Адрес указывается для здания. Номер кабинета пациенту подскажут на ресепшене.</p>
            {error && <Notice tone="error">{error}</Notice>}
            <div className="dialog-actions">
                <button type="button" className="button button-secondary" onClick={onClose} disabled={busy}>Отмена</button>
                <button type="button" className="button button-primary" onClick={() => void save()} disabled={busy}>
                    {busy ? 'Сохраняем…' : existing ? 'Сохранить' : 'Создать адрес'}
                </button>
            </div>
        </Dialog>
    );
}

export function ServiceFormDialog({ existing, onClose, onSaved }: StaffDialogProps<Service>): JSX.Element
{
    const { gateway } = useWorkspace();
    const [name, setName] = useState(existing?.name ?? '');
    const [price, setPrice] = useState(existing?.price ?? 0);
    const [category, setCategory] = useState<ServiceCategory>(existing?.category ?? 1);
    const [specializationId, setSpecializationId] = useState(existing?.specializationId ?? '');
    const [status, setStatus] = useState(existing?.status ?? 1);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const load = useCallback((signal: AbortSignal) =>
        Promise.all([gateway.listSpecializations(signal), gateway.listServices(signal)]), [gateway]);
    const { resource, reload } = useResource(load);
    const specializations = resource.status === 'ready' ? resource.data[0] : [];
    const services = resource.status === 'ready' ? resource.data[1] : [];

    function validate(): string | null
    {
        const nameProblem = validateName(name, 'Название услуги');
        if (nameProblem) return nameProblem;

        const priceProblem = validatePrice(price);
        if (priceProblem) return priceProblem;

        if (!existing)
        {
            if (!specializationId) return 'Выберите специализацию.';
            if (!specializations.some((item) => item.id === specializationId)) return 'Выбранная специализация не найдена.';
            const duplicate = services.some((service) =>
                service.specializationId === specializationId && service.name === name.trim());
            if (duplicate) return 'Услуга с таким названием уже есть в этой специализации.';
        }

        return null;
    }

    async function save(): Promise<void>
    {
        if (busy) return;
        const problem = validate();
        if (problem)
        {
            setError(problem);
            return;
        }

        setBusy(true);
        setError('');
        try
        {
            if (existing)
            {
                await gateway.updateService(existing.id, { name: name.trim(), price, status });
            }
            else
            {
                await gateway.createService({ name: name.trim(), price, category, specializationId });
            }
            onSaved();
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

    return (
        <Dialog title={existing ? 'Редактирование услуги' : 'Новая услуга'} onClose={onClose} locked={busy}>
            {resource.status === 'loading' ? <Loading label="Загружаем справочники…" /> : resource.status === 'error' ? (
                <Retry message={resource.message} onRetry={reload} />
            ) : (
                <div className="form-grid">
                    <label className="field">Название
                        <input className="input" value={name} maxLength={200} onChange={(event) => setName(event.target.value)} disabled={busy} />
                    </label>
                    <label className="field">Цена, руб.
                        <input className="input" type="number" min={0.02} step="0.01" value={price}
                            onChange={(event) => setPrice(Number(event.target.value))} disabled={busy} />
                    </label>
                    {!existing && (
                        <label className="field">Категория
                            <select className="input" value={category} onChange={(event) => setCategory(Number(event.target.value) as ServiceCategory)} disabled={busy}>
                                {Object.values(SERVICE_CATEGORIES).map((option) => (
                                    <option key={option.id} value={option.id}>{option.name}</option>
                                ))}
                            </select>
                        </label>
                    )}
                    {!existing && (
                        <label className="field">Специализация
                            <select className="input" value={specializationId} onChange={(event) => setSpecializationId(event.target.value)} disabled={busy}>
                                <option value="">Выберите специализацию</option>
                                {specializations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                            </select>
                        </label>
                    )}
                    {existing && (
                        <label className="field">Доступность
                            <select className="input" value={status} onChange={(event) => setStatus(Number(event.target.value))} disabled={busy}>
                                <option value={1}>Доступна</option>
                                <option value={0}>Недоступна</option>
                            </select>
                        </label>
                    )}
                    {!existing && specializations.length === 0 && (
                        <p className="admin-hint">Сначала создайте специализацию на вкладке «Специализации».</p>
                    )}
                </div>
            )}
            {error && <Notice tone="error">{error}</Notice>}
            <div className="dialog-actions">
                <button type="button" className="button button-secondary" onClick={onClose} disabled={busy}>Отмена</button>
                <button type="button" className="button button-primary" onClick={() => void save()}
                    disabled={busy || resource.status !== 'ready' || (!existing && specializations.length === 0)}>
                    {busy ? 'Сохраняем…' : existing ? 'Сохранить' : 'Создать услугу'}
                </button>
            </div>
        </Dialog>
    );
}

type ServiceRow = { key: number; name: string; price: number; category: ServiceCategory };

export function SpecializationFormDialog({ existing, onClose, onSaved }: StaffDialogProps<Specialization>): JSX.Element
{
    const { gateway } = useWorkspace();
    const [name, setName] = useState(existing?.name ?? '');
    const [status, setStatus] = useState(existing?.status ?? 1);
    const [rows, setRows] = useState<ServiceRow[]>([{ key: 1, name: '', price: 0, category: 1 }]);
    const [nextKey, setNextKey] = useState(2);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const load = useCallback((signal: AbortSignal) => gateway.listSpecializations(signal), [gateway]);
    const { resource, reload } = useResource(load);
    const specializations = resource.status === 'ready' ? resource.data : [];

    function updateRow(key: number, patch: Partial<Omit<ServiceRow, 'key'>>): void
    {
        setRows((current) => current.map((row) => row.key === key ? { ...row, ...patch } : row));
    }

    function addRow(): void
    {
        setRows((current) => [...current, { key: nextKey, name: '', price: 0, category: 1 }]);
        setNextKey((value) => value + 1);
    }

    function removeRow(key: number): void
    {
        setRows((current) => current.filter((row) => row.key !== key));
    }

    function validate(): string | null
    {
        const nameProblem = validateName(name, 'Название специализации');
        if (nameProblem) return nameProblem;

        const duplicate = specializations.some((item) => item.name === name.trim() && item.id !== existing?.id);
        if (duplicate) return 'Специализация с таким названием уже существует.';

        if (!existing)
        {
            if (rows.length === 0) return 'Добавьте хотя бы одну услугу.';
            for (const [index, row] of rows.entries())
            {
                const rowNameProblem = validateName(row.name, `Услуга ${index + 1}`);
                if (rowNameProblem) return rowNameProblem;
                const rowPriceProblem = validatePrice(row.price);
                if (rowPriceProblem) return `Услуга ${index + 1}: ${rowPriceProblem.charAt(0).toLowerCase() + rowPriceProblem.slice(1)}`;
            }
            const duplicateRow = findDuplicate(rows.map((row) => row.name));
            if (duplicateRow) return `Названия услуг не должны повторяться: «${duplicateRow}».`;
        }

        return null;
    }

    async function save(): Promise<void>
    {
        if (busy) return;
        const problem = validate();
        if (problem)
        {
            setError(problem);
            return;
        }

        setBusy(true);
        setError('');
        try
        {
            if (existing)
            {
                await gateway.updateSpecialization(existing.id, { name: name.trim(), status });
            }
            else
            {
                await gateway.createSpecialization({
                    name: name.trim(),
                    services: rows.map((row) => ({ name: row.name.trim(), price: row.price, category: row.category })),
                });
            }
            onSaved();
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

    return (
        <Dialog title={existing ? 'Редактирование специализации' : 'Новая специализация'} onClose={onClose} locked={busy} wide>
            {resource.status === 'loading' ? <Loading label="Загружаем специализации…" /> : resource.status === 'error' ? (
                <Retry message={resource.message} onRetry={reload} />
            ) : (
                <div className="form-grid">
                    <label className="field">Название специализации
                        <input className="input" value={name} maxLength={200} onChange={(event) => setName(event.target.value)} disabled={busy} />
                    </label>
                    {existing && (
                        <label className="field">Доступность
                            <select className="input" value={status} onChange={(event) => setStatus(Number(event.target.value))} disabled={busy}>
                                <option value={1}>Действует</option>
                                <option value={0}>Недействует</option>
                            </select>
                        </label>
                    )}
                    {!existing && (
                        <fieldset className="field admin-check-field">
                            <legend>Услуги специализации (минимум одна)</legend>
                            <div className="spec-service-rows">
                                {rows.map((row, index) => (
                                    <div key={row.key} className="spec-service-row">
                                        <label className="field">Название услуги {index + 1}
                                            <input className="input" value={row.name} maxLength={200}
                                                onChange={(event) => updateRow(row.key, { name: event.target.value })} disabled={busy} />
                                        </label>
                                        <label className="field">Цена, руб.
                                            <input className="input" type="number" min={0.02} step="0.01" value={row.price}
                                                onChange={(event) => updateRow(row.key, { price: Number(event.target.value) })} disabled={busy} />
                                        </label>
                                        <label className="field">Категория
                                            <select className="input" value={row.category}
                                                onChange={(event) => updateRow(row.key, { category: Number(event.target.value) as ServiceCategory })} disabled={busy}>
                                                {Object.values(SERVICE_CATEGORIES).map((option) => (
                                                    <option key={option.id} value={option.id}>{option.name}</option>
                                                ))}
                                            </select>
                                        </label>
                                        <button type="button" className="button button-secondary spec-service-remove"
                                            onClick={() => removeRow(row.key)} disabled={busy || rows.length === 1}>
                                            Убрать
                                        </button>
                                    </div>
                                ))}
                            </div>
                            <button type="button" className="button button-secondary" onClick={addRow} disabled={busy}>
                                Добавить услугу
                            </button>
                        </fieldset>
                    )}
                </div>
            )}
            {error && <Notice tone="error">{error}</Notice>}
            <div className="dialog-actions">
                <button type="button" className="button button-secondary" onClick={onClose} disabled={busy}>Отмена</button>
                <button type="button" className="button button-primary" onClick={() => void save()}
                    disabled={busy || resource.status !== 'ready'}>
                    {busy ? 'Сохраняем…' : existing ? 'Сохранить' : 'Создать специализацию'}
                </button>
            </div>
        </Dialog>
    );
}
