import type { MedicalCenterGateway } from '../application/MedicalCenterGateway';
import { resolvePhotoUrl } from './photoUrl';
import type {
    Account,
    AnalyticsFilter,
    AppointmentDetails,
    AppointmentSummary,
    CreateAppointmentInput,
    DemandForecast,
    Doctor,
    DoctorInput,
    LoginInput,
    OfficeInput,
    RegisterPatientInput,
    Office,
    Patient,
    Receptionist,
    ReceptionistInput,
    ResultInput,
    Role,
    ScheduleEntry,
    Service,
    ServiceInput,
    ServiceLoadAnalysis,
    ServiceUpdateInput,
    Slot,
    Specialization,
    SpecializationInput,
    SpecializationUpdateInput,
    StaffAccountInput,
    VisitResult,
} from '../domain/medical';

import {
    isAccountPhotoUrl, isAppointmentDetails, isAppointmentSummary, isArrayOf, isDemandForecast, isDoctor, isOffice, isPage,
    isPerson, isReceptionist, isRecord, isSchedule, isService, isServiceLoadAnalysis, isSession, isSlot,
    isSpecialization, isString, isVisitResult,
    readApiProblem, type DoctorDto, type PagedResult, type PersonDto, type ReceptionistDto, type Session,
} from './medicalCenterResponse';

type RequestOptions = {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: object;
    formData?: FormData;
    signal?: AbortSignal;
    requiresSession?: boolean;
    accept?: string;
};

const STORAGE_KEY = 'medicalcenter.http.session.v1';
const PAGE_SIZE = 10;
const REFRESH_MARGIN_MS = 45_000;
const REFRESH_RETRY_MS = 15_000;
const ROLES: readonly Role[] = ['Admin', 'Doctor', 'Patient', 'Receptionist', 'Guest'];
const ROLE_CLAIM = 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role';
const SESSION_EXPIRED = 'Сеанс завершён. Войдите снова.';
const UNAVAILABLE_MESSAGE = 'Не удалось связаться с медицинским центром. Попробуйте ещё раз немного позже.';
const CLUSTER_BY_RESOURCE: Record<string, string> = {
    auth: 'authorization',
    accounts: 'authorization',
    doctors: 'profiles',
    patients: 'profiles',
    receptionists: 'profiles',
    appointments: 'appointments',
    'appointment-results': 'appointments',
    v1: 'services',
    offices: 'offices',
};

export class MedicalCenterApiError extends Error
{
    constructor(message: string, public readonly status: number, public readonly code?: string)
    {
        super(message);
        this.name = 'MedicalCenterApiError';
    }
}

function loadStoredSession(): Session | null
{
    try
    {
        const saved = sessionStorage.getItem(STORAGE_KEY);
        const parsed: unknown = saved ? JSON.parse(saved) : null;
        return isSession(parsed) ? parsed : null;
    } catch
    {
        return null;
    }
}

function readRoles(token: string): Role[]
{
    try
    {
        const payload = token.split('.')[1];
        const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
        const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
        const claims: unknown = JSON.parse(new TextDecoder().decode(bytes));
        if (!isRecord(claims)) return [];
        const claim = claims[ROLE_CLAIM] ?? claims.role ?? claims.roles;
        const claimedRoles = Array.isArray(claim) ? claim : [claim];
        return ROLES.filter((role) => claimedRoles.includes(role));
    } catch
    {
        return [];
    }
}

function fullName(person: PersonDto): string
{
    return [person.lastName, person.firstName, person.middleName].filter(Boolean).join(' ');
}

function query(values: Record<string, string | number>): string
{
    return new URLSearchParams(
        Object.entries(values).map(([name, value]) => [name, String(value)]),
    ).toString();
}

function analyticsFilterValues(filter: AnalyticsFilter): Record<string, string>
{
    const values: Record<string, string> = {};
    if (filter.specializationId) values.specializationId = filter.specializationId;
    if (filter.officeId) values.officeId = filter.officeId;
    return values;
}

function mapDoctor(doctor: DoctorDto): Doctor
{
    return {
        id: doctor.id,
        accountId: doctor.accountId,
        fullName: fullName(doctor),
        firstName: doctor.firstName,
        lastName: doctor.lastName,
        middleName: doctor.middleName ?? undefined,
        specializationId: doctor.specializationId ?? undefined,
        specializationName: doctor.specializationName ?? undefined,
        officeId: doctor.officeId ?? undefined,
        officeName: doctor.officeName ?? undefined,
        officeAddress: doctor.officeAddress ?? undefined,
        serviceIds: doctor.services.map(({ serviceId }) => serviceId),
        // Published Profiles responses omit the active flag. Appointments supplies available slots.
        isActive: doctor.isActive ?? true,
        careerStartYear: doctor.careerStartYear,
        photoUrl: resolvePhotoUrl(doctor.photoUrl),
        rawPhotoUrl: doctor.photoUrl,
    };
}

function mapReceptionist(receptionist: ReceptionistDto): Receptionist
{
    return {
        id: receptionist.id,
        accountId: receptionist.accountId,
        fullName: fullName(receptionist),
        firstName: receptionist.firstName,
        lastName: receptionist.lastName,
        middleName: receptionist.middleName ?? undefined,
        email: receptionist.email,
        officeId: receptionist.officeId ?? undefined,
        officeName: receptionist.officeName ?? undefined,
        officeAddress: receptionist.officeAddress ?? undefined,
        photoUrl: resolvePhotoUrl(receptionist.photoUrl),
        rawPhotoUrl: receptionist.photoUrl,
    };
}

export class HttpMedicalCenterGateway implements MedicalCenterGateway
{
    private readonly baseUrl: string;
    private session = loadStoredSession();
    private renewal: Promise<Session | null> | null = null;
    private refreshTimer: ReturnType<typeof setTimeout> | undefined;
    private signingOut = false;

    constructor(baseUrl: string)
    {
        this.baseUrl = baseUrl.trim().replace(/\/+$/, '').replace(/\/api$/i, '');
    }

    async restoreSession(): Promise<Account | null>
    {
        const session = await this.sessionForRequest();
        if (!session)
        {
            return null;
        }

        if (this.refreshTimer === undefined)
        {
            this.scheduleRefresh(session);
        }
        return this.loadAccount(session);
    }

    async login(input: LoginInput): Promise<Account>
    {
        const response = await this.send('/api/auth/login', {
            method: 'POST',
            body: { email: input.email.trim(), password: input.password },
        });
        const session = await this.readSession(response);
        this.setSession(session);
        return this.loadAccount(session);
    }

    async registerPatient(input: RegisterPatientInput): Promise<Account>
    {
        const response = await this.send('/api/auth/register-patient', { method: 'POST', body: input });
        const session = await this.readSession(response);
        this.setSession(session);
        return this.loadAccount(session);
    }

    async updateAccountPhoto(file: File): Promise<void>
    {
        const session = await this.sessionForRequest();
        if (!session) throw new MedicalCenterApiError(SESSION_EXPIRED, 401);
        const formData = new FormData();
        formData.append('file', file, file.name);
        await this.request('/api/accounts/' + encodeURIComponent(session.userId) + '/photo', {
            method: 'PUT', formData, requiresSession: true,
        });
    }

    async deleteAccountPhoto(): Promise<void>
    {
        const session = await this.sessionForRequest();
        if (!session) throw new MedicalCenterApiError(SESSION_EXPIRED, 401);
        await this.request('/api/accounts/' + encodeURIComponent(session.userId) + '/photo', {
            method: 'DELETE', requiresSession: true,
        });
    }

    async logout(): Promise<void>
    {
        this.signingOut = true;
        try
        {
            const session = await this.sessionForRequest().catch(() => null);
            this.setSession(null);
            if (session && Date.parse(session.expiresAt) > Date.now())
            {
                await this.send('/api/auth/logout', {
                    method: 'POST',
                    body: { refreshToken: session.refreshToken },
                }, session.accessToken);
            }
        } finally
        {
            this.signingOut = false;
        }
    }

    async listDoctors(signal?: AbortSignal): Promise<Doctor[]>
    {
        const doctors = await this.listPages('/api/doctors', 'page', isDoctor, { signal });
        return doctors.map(mapDoctor);
    }

    listServices(signal?: AbortSignal): Promise<Service[]>
    {
        return this.listPages('/api/v1/services', 'pageNumber', isService, { signal });
    }

    async listOffices(signal?: AbortSignal): Promise<Office[]>
    {
        const offices = await this.listPages('/api/offices', 'page', isOffice, { signal });
        return offices.map((office) => ({ ...office, photoUrl: resolvePhotoUrl(office.photoUrl) }));
    }

    listAppointments(owner: 'patient' | 'doctor', id: string, signal?: AbortSignal): Promise<AppointmentSummary[]>
    {
        const path = '/api/appointments/' + owner + '/' + encodeURIComponent(id);
        return this.listPages(path, 'page', isAppointmentSummary, { signal, requiresSession: true });
    }

    getAppointment(id: string, signal?: AbortSignal): Promise<AppointmentDetails>
    {
        return this.json('/api/appointments/' + encodeURIComponent(id), isAppointmentDetails, { signal, requiresSession: true });
    }

    listSlots(doctorId: string, from: string, to: string, signal?: AbortSignal): Promise<Slot[]>
    {
        const path = '/api/appointments/doctors/' + encodeURIComponent(doctorId) + '/available-slots';
        return this.json(path + '?' + query({ from, to }), (value): value is Slot[] => isArrayOf(value, isSlot), { signal });
    }

    createAppointment(input: CreateAppointmentInput): Promise<string>
    {
        return this.json('/api/appointments', isString, { method: 'POST', body: input, requiresSession: true });
    }

    async rescheduleAppointment(id: string, newTimeSlotId: string): Promise<void>
    {
        const path = '/api/appointments/' + encodeURIComponent(id) + '/reschedule';
        await this.request(path, { method: 'PUT', body: { newTimeSlotId }, requiresSession: true });
    }

    async searchPatient(searchTerm: string, signal?: AbortSignal): Promise<Patient | null>
    {
        const term = searchTerm.trim();
        if (!term)
        {
            return null;
        }

        try
        {
            const patient = await this.json('/api/patients/search?' + query({ searchTerm: term }), isPerson, {
                signal,
                requiresSession: true,
            });
            return { id: patient.id, accountId: patient.accountId, fullName: fullName(patient), email: patient.email ?? undefined };
        } catch (error)
        {
            if (error instanceof MedicalCenterApiError && error.status === 404)
            {
                return null;
            }

            throw error;
        }
    }

    async getPatient(id: string, signal?: AbortSignal): Promise<Patient | null>
    {
        try
        {
            const patient = await this.json('/api/patients/' + encodeURIComponent(id), isPerson, {
                signal,
                requiresSession: true,
            });
            return { id: patient.id, accountId: patient.accountId, fullName: fullName(patient), email: patient.email ?? undefined };
        }
        catch (error)
        {
            if (error instanceof MedicalCenterApiError && error.status === 404) return null;
            throw error;
        }
    }

    async getAccountPhotoUrl(accountId: string, signal?: AbortSignal): Promise<string | null>
    {
        const response = await this.json('/api/accounts/' + encodeURIComponent(accountId) + '/photo-url', isAccountPhotoUrl, { signal });
        return resolvePhotoUrl(response.photoUrl) ?? null;
    }

    getResult(id: string, signal?: AbortSignal): Promise<VisitResult>
    {
        return this.json('/api/appointment-results/' + encodeURIComponent(id), isVisitResult, { signal, requiresSession: true });
    }

    async downloadResult(id: string): Promise<Blob>
    {
        const path = '/api/appointment-results/' + encodeURIComponent(id) + '/download';
        const response = await this.request(path, { requiresSession: true, accept: 'application/pdf' });
        return response.blob();
    }

    createResult(appointmentId: string, input: ResultInput): Promise<string>
    {
        return this.json('/api/appointment-results', isString, {
            method: 'POST',
            body: { appointmentId, ...input },
            requiresSession: true,
        });
    }

    async updateResult(id: string, input: ResultInput): Promise<void>
    {
        await this.request('/api/appointment-results/' + encodeURIComponent(id), {
            method: 'PUT',
            body: input,
            requiresSession: true,
        });
    }

    async getSchedule(doctorId: string, signal?: AbortSignal): Promise<ScheduleEntry[]>
    {
        const path = '/api/doctors/' + encodeURIComponent(doctorId) + '/schedule';
        const schedule = await this.json(path, isSchedule, { signal, requiresSession: true });
        return schedule.entries;
    }

    async saveSchedule(doctorId: string, entries: ScheduleEntry[]): Promise<void>
    {
        const path = '/api/doctors/' + encodeURIComponent(doctorId) + '/schedule';
        await this.request(path, { method: 'PUT', body: { entries }, requiresSession: true });
    }

    async getServiceLoadAnalysis(fromDay: string, toDay: string, filter: AnalyticsFilter, signal?: AbortSignal): Promise<ServiceLoadAnalysis>
    {
        const values: Record<string, string | number> = {
            from: fromDay + 'T00:00:00Z',
            to: toDay + 'T23:59:59Z',
            ...analyticsFilterValues(filter),
        };
        try
        {
            return await this.json('/api/appointments/analytics/service-load?' + query(values), isServiceLoadAnalysis, {
                signal,
                requiresSession: true,
            });
        }
        catch (error)
        {
            // 404 means the catalog has no services yet; show an empty dashboard instead of an error.
            if (error instanceof MedicalCenterApiError && error.status === 404)
            {
                return { fromDate: fromDay + 'T00:00:00Z', toDate: toDay + 'T23:59:59Z', totalAppointments: 0, services: [] };
            }
            throw error;
        }
    }

    async getDemandForecast(horizonDays: number, filter: AnalyticsFilter, signal?: AbortSignal): Promise<DemandForecast>
    {
        const values: Record<string, string | number> = {
            horizonDays,
            ...analyticsFilterValues(filter),
        };
        try
        {
            return await this.json('/api/appointments/analytics/demand-forecast?' + query(values), isDemandForecast, {
                signal,
                requiresSession: true,
            });
        }
        catch (error)
        {
            if (error instanceof MedicalCenterApiError && error.status === 404)
            {
                return { generatedAt: new Date().toISOString(), horizonDays, historyDays: 0, services: [] };
            }
            throw error;
        }
    }

    async createStaffAccount(input: StaffAccountInput): Promise<string>
    {
        const response = await this.send('/api/auth/register', {
            method: 'POST',
            body: { email: input.email.trim(), password: input.password, firstName: input.firstName, lastName: input.lastName },
        });
        const created = await this.readSession(response);
        await this.request('/api/auth/accounts/' + encodeURIComponent(created.userId) + '/roles', {
            method: 'POST',
            body: { role: input.role },
            requiresSession: true,
        });
        return created.userId;
    }

    async getDoctorByAccount(accountId: string, signal?: AbortSignal): Promise<Doctor | null>
    {
        try
        {
            const doctor = await this.json('/api/doctors/account/' + encodeURIComponent(accountId), isDoctor, { signal });
            return mapDoctor(doctor);
        }
        catch (error)
        {
            if (error instanceof MedicalCenterApiError && error.status === 404) return null;
            throw error;
        }
    }

    async updateDoctor(id: string, input: DoctorInput): Promise<void>
    {
        await this.request('/api/doctors/' + encodeURIComponent(id), {
            method: 'PUT',
            body: {
                firstName: input.firstName,
                lastName: input.lastName,
                middleName: input.middleName ?? null,
                specializationId: input.specializationId ?? null,
                specializationName: input.specializationName ?? null,
                officeId: input.officeId ?? null,
                // Profiles requires OfficeName; offices have no separate name, so the building address is used.
                officeName: input.officeAddress ?? null,
                officeAddress: input.officeAddress ?? null,
                careerStartYear: input.careerStartYear,
                photoUrl: input.photoUrl ?? null,
                services: input.services,
            },
            requiresSession: true,
        });
    }

    async deleteDoctor(id: string): Promise<void>
    {
        await this.request('/api/doctors/' + encodeURIComponent(id), { method: 'DELETE', requiresSession: true });
    }

    async listReceptionists(signal?: AbortSignal): Promise<Receptionist[]>
    {
        const receptionists = await this.listPages('/api/receptionists', 'page', isReceptionist, { signal, requiresSession: true });
        return receptionists.map(mapReceptionist);
    }

    async getReceptionistByAccount(accountId: string, signal?: AbortSignal): Promise<Receptionist | null>
    {
        try
        {
            const receptionist = await this.json('/api/receptionists/account/' + encodeURIComponent(accountId), isReceptionist, {
                signal,
                requiresSession: true,
            });
            return mapReceptionist(receptionist);
        }
        catch (error)
        {
            if (error instanceof MedicalCenterApiError && error.status === 404) return null;
            throw error;
        }
    }

    async updateReceptionist(id: string, input: ReceptionistInput): Promise<void>
    {
        await this.request('/api/receptionists/' + encodeURIComponent(id), {
            method: 'PUT',
            body: {
                firstName: input.firstName,
                lastName: input.lastName,
                middleName: input.middleName ?? null,
                email: input.email,
                officeId: input.officeId ?? null,
                officeName: input.officeAddress ?? null,
                officeAddress: input.officeAddress ?? null,
                photoUrl: input.photoUrl ?? null,
            },
            requiresSession: true,
        });
    }

    async deleteReceptionist(id: string): Promise<void>
    {
        await this.request('/api/receptionists/' + encodeURIComponent(id), { method: 'DELETE', requiresSession: true });
    }

    async createOffice(input: OfficeInput): Promise<void>
    {
        await this.request('/api/offices', { method: 'POST', body: input, requiresSession: true });
    }

    async updateOffice(id: string, input: OfficeInput): Promise<void>
    {
        await this.request('/api/offices/' + encodeURIComponent(id), { method: 'PUT', body: input, requiresSession: true });
    }

    async deleteOffice(id: string): Promise<void>
    {
        await this.request('/api/offices/' + encodeURIComponent(id), { method: 'DELETE', requiresSession: true });
    }

    listSpecializations(signal?: AbortSignal): Promise<Specialization[]>
    {
        return this.listPages('/api/v1/specializations', 'pageNumber', isSpecialization, { signal });
    }

    createSpecialization(input: SpecializationInput): Promise<string>
    {
        return this.json('/api/v1/specializations', isString, { method: 'POST', body: input, requiresSession: true });
    }

    async updateSpecialization(id: string, input: SpecializationUpdateInput): Promise<void>
    {
        await this.request('/api/v1/specializations/' + encodeURIComponent(id), { method: 'PUT', body: input, requiresSession: true });
    }

    async deleteSpecialization(id: string): Promise<void>
    {
        await this.request('/api/v1/specializations/' + encodeURIComponent(id), { method: 'DELETE', requiresSession: true });
    }

    async createService(input: ServiceInput): Promise<void>
    {
        await this.request('/api/v1/services', { method: 'POST', body: input, requiresSession: true });
    }

    async updateService(id: string, input: ServiceUpdateInput): Promise<void>
    {
        await this.request('/api/v1/services/' + encodeURIComponent(id), { method: 'PUT', body: input, requiresSession: true });
    }

    async deleteService(id: string): Promise<void>
    {
        await this.request('/api/v1/services/' + encodeURIComponent(id), { method: 'DELETE', requiresSession: true });
    }

    private async listPages<T>(path: string, pageParameter: 'page' | 'pageNumber', check: (value: unknown) => value is T, options: RequestOptions): Promise<T[]>
    {
        const items: T[] = [];
        for (let page = 1; ; page += 1)
        {
            const response = await this.json(path + '?' + query({ [pageParameter]: page, pageSize: PAGE_SIZE }),
                (value): value is PagedResult<T> => isPage(value, check), options);

            items.push(...response.items);
            if (response.items.length === 0 || page * PAGE_SIZE >= response.totalCount)
            {
                return items;
            }
        }
    }

    private async loadAccount(session: Session): Promise<Account>
    {
        const accountRoles = readRoles(session.accessToken);
        const id = encodeURIComponent(session.userId);
        const lookup = async (path: string): Promise<PersonDto | null> =>
        {
            try
            {
                return await this.json(path, isPerson, { requiresSession: true });
            } catch
            {
                // Profiles are propagated asynchronously and can be absent after an account is provisioned.
                return null;
            }
        };

        const [account, patient, doctor, receptionist] = await Promise.all([
            lookup('/api/accounts/' + id),
            accountRoles.includes('Patient') ? lookup('/api/patients/account/' + id) : null,
            accountRoles.includes('Doctor') ? lookup('/api/doctors/account/' + id) : null,
            accountRoles.includes('Receptionist') ? lookup('/api/receptionists/account/' + id) : null,
        ]);
        const person = account ?? patient ?? doctor ?? receptionist;

        return {
            userId: session.userId,
            email: session.email,
            displayName: (person && fullName(person)) || session.email,
            firstName: person?.firstName,
            photoUrl: resolvePhotoUrl(account?.photoUrl),
            roles: accountRoles,
            patientId: patient?.id,
            doctorId: doctor?.id,
            receptionistId: receptionist?.id,
        };
    }

    private setSession(session: Session | null): void
    {
        this.session = session;

        try
        {
            if (session)
            {
                sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
            } else
            {
                sessionStorage.removeItem(STORAGE_KEY);
            }
        } catch
        {
            // The session remains usable in memory when browser storage is blocked.
        }

        clearTimeout(this.refreshTimer);
        this.refreshTimer = undefined;
        if (session)
        {
            this.scheduleRefresh(session);
        }
    }

    private scheduleRefresh(session: Session, delay = Math.max(0, Date.parse(session.expiresAt) - Date.now() - REFRESH_MARGIN_MS)): void
    {
        clearTimeout(this.refreshTimer);
        this.refreshTimer = setTimeout(() =>
        {
            this.refreshTimer = undefined;
            if (this.session === session)
            {
                void this.sessionForRequest().catch(() => undefined);
            }
        }, delay + 20);
    }

    private async sessionForRequest(): Promise<Session | null>
    {
        const current = this.session;
        if (!current)
        {
            return null;
        }

        const remaining = Date.parse(current.expiresAt) - Date.now();
        if (remaining > REFRESH_MARGIN_MS)
        {
            return current;
        }

        if (!this.renewal)
        {
            this.renewal = this.refresh(current).finally(() => { this.renewal = null; });
        }
        return this.renewal;
    }

    private async refresh(previous: Session): Promise<Session | null>
    {
        try
        {
            const response = await this.send('/api/auth/refresh', {
                method: 'POST',
                body: { refreshToken: previous.refreshToken },
            });
            const next = await this.readSession(response);
            if (this.session !== previous)
            {
                return null;
            }
            this.setSession(next);
            return next;
        } catch (error)
        {
            if (this.session !== previous)
            {
                return null;
            }
            if (error instanceof MedicalCenterApiError && [400, 401, 403].includes(error.status))
            {
                this.setSession(null);
                if (!this.signingOut && typeof window !== 'undefined')
                {
                    window.dispatchEvent(new Event('medicalcenter:session-expired'));
                }
                return null;
            }
            this.scheduleRefresh(previous, REFRESH_RETRY_MS);
            if (Date.parse(previous.expiresAt) <= Date.now())
            {
                throw error;
            }
            return previous;
        }
    }

    private async readSession(response: Response): Promise<Session>
    {
        const session: unknown = await response.json();
        if (!isSession(session) || Date.parse(session.expiresAt) <= Date.now())
        {
            throw new MedicalCenterApiError('Сервер авторизации не вернул действующий сеанс.', 502);
        }
        return session;
    }

    private async json<T>(path: string, check: (value: unknown) => value is T, options: RequestOptions): Promise<T>
    {
        const response = await this.request(path, options);
        const value: unknown = await response.json().catch(() => undefined);
        if (!check(value))
        {
            throw new MedicalCenterApiError('Сервер вернул ответ в неожиданном формате.', 502);
        }
        return value;
    }

    private async request(path: string, options: RequestOptions): Promise<Response>
    {
        const session = await this.sessionForRequest();
        if (options.requiresSession && !session)
        {
            throw new MedicalCenterApiError(SESSION_EXPIRED, 401);
        }

        return this.send(path, options, session?.accessToken);
    }

    private async send(path: string, options: RequestOptions, token?: string): Promise<Response>
    {
        const headers = new Headers({ Accept: options.accept ?? 'application/json' });
        if (options.body)
        {
            headers.set('Content-Type', 'application/json');
        }
        if (token)
        {
            headers.set('Authorization', 'Bearer ' + token);
        }

        let response: Response;
        try
        {
            const resource = path.split(/[/?]/)[2];
            const cluster = CLUSTER_BY_RESOURCE[resource];
            response = await fetch(this.baseUrl + '/' + cluster + path, {
                method: options.method ?? 'GET',
                body: options.formData ?? (options.body ? JSON.stringify(options.body) : undefined),
                signal: options.signal,
                headers,
                cache: 'no-store',
            });
        } catch (error)
        {
            if (options.signal?.aborted)
            {
                throw error;
            }
            throw new MedicalCenterApiError(UNAVAILABLE_MESSAGE, 0);
        }

        if (response.ok && response.headers.get('content-type')?.includes('text/html'))
        {
            throw new MedicalCenterApiError('Запрос попал на веб-страницу. Проверьте адрес и маршруты API Gateway.', 502);
        }

        if (!response.ok)
        {
            const body: unknown = await response.json().catch(() => null);
            const problem = readApiProblem(body);
            const fallback = [502, 503, 504].includes(response.status)
                ? UNAVAILABLE_MESSAGE
                : response.status === 404 && path === '/api/auth/login'
                    ? 'Шлюз не нашёл маршрут входа. Запустите MedicalCenter с конфигурацией из папки integration.'
                    : 'MedicalCenter вернул ошибку HTTP ' + response.status + '.';
            throw new MedicalCenterApiError(
                problem.message || problem.detail || problem.validation || problem.title || fallback,
                response.status,
                problem.code,
            );
        }

        return response;
    }
}
