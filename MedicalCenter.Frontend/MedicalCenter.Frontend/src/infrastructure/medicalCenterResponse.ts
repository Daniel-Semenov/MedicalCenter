import type {
    AppointmentDetails, AppointmentSummary, DailyLoadPoint, DemandForecast, ForecastPoint,
    LoadLevel, Office, ScheduleEntry, Service, ServiceDemandForecast, ServiceLoadAnalysis,
    ServiceLoadItem, Slot, TrendDirection, VisitResult,
} from '../domain/medical';

type Check<T> = (value: unknown) => value is T;

export type Session = {
    userId: string;
    email: string;
    accessToken: string;
    refreshToken: string;
    expiresAt: string;
};

export type PersonDto = {
    id: string;
    accountId?: string;
    firstName: string;
    lastName: string;
    middleName?: string | null;
    email?: string | null;
    photoUrl?: string | null;
};

export type DoctorDto = PersonDto & {
    accountId: string;
    specializationId?: string | null;
    specializationName?: string | null;
    officeId?: string | null;
    officeName?: string | null;
    officeAddress?: string | null;
    photoUrl?: string | null;
    isActive?: boolean;
    careerStartYear?: number;
    services: { serviceId: string }[];
};

export type ReceptionistDto = PersonDto & {
    accountId: string;
    email: string;
    officeId?: string | null;
    officeName?: string | null;
    officeAddress?: string | null;
};

export type SpecializationDto = { id: string; name: string; status: number; services?: Service[] };

export type PagedResult<T> = { items: T[]; totalCount: number };

export function isRecord(value: unknown): value is Record<string, unknown>
{
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isString(value: unknown): value is string
{
    return typeof value === 'string';
}

function isOptionalString(value: unknown): value is string | undefined
{
    return value === undefined || isString(value);
}

function isNullableString(value: unknown): value is string | null | undefined
{
    return value === null || isOptionalString(value);
}

function isDate(value: unknown): value is string
{
    return isString(value) && Number.isFinite(Date.parse(value));
}

function isStatus(value: unknown): value is 1 | 2 | 3
{
    return value === 1 || value === 2 || value === 3;
}

export function isArrayOf<T>(value: unknown, check: Check<T>): value is T[]
{
    return Array.isArray(value) && value.every((item: unknown) => check(item));
}

export function isPage<T>(value: unknown, check: Check<T>): value is PagedResult<T>
{
    return isRecord(value) && typeof value.totalCount === 'number' &&
        Number.isSafeInteger(value.totalCount) && value.totalCount >= 0 && isArrayOf(value.items, check);
}

export function isSession(value: unknown): value is Session
{
    return isRecord(value) && isString(value.userId) && isString(value.email) &&
        isString(value.accessToken) && isString(value.refreshToken) && isDate(value.expiresAt);
}

export function isPerson(value: unknown): value is PersonDto
{
    return isRecord(value) && isString(value.id) && isString(value.firstName) &&
        isString(value.lastName) && isNullableString(value.middleName) && isNullableString(value.email) && isNullableString(value.photoUrl) &&
        isOptionalString(value.accountId);
}

export function isAccountPhotoUrl(value: unknown): value is { photoUrl?: string | null }
{
    return isRecord(value) && isNullableString(value.photoUrl);
}

export function isDoctor(value: unknown): value is DoctorDto
{
    if (!isRecord(value)) return false;
    return isString(value.accountId) && isNullableString(value.specializationId) && isNullableString(value.specializationName) &&
        isNullableString(value.officeId) && isNullableString(value.officeName) && isNullableString(value.officeAddress) &&
        isNullableString(value.photoUrl) && (value.isActive === undefined || typeof value.isActive === 'boolean') &&
        (value.careerStartYear === undefined || typeof value.careerStartYear === 'number') &&
        isArrayOf(value.services, (item): item is { serviceId: string } => isRecord(item) && isString(item.serviceId)) && isPerson(value);
}

export function isOffice(value: unknown): value is Omit<Office, 'photoUrl'> & { photoUrl?: string | null }
{
    return isRecord(value) && isString(value.id) && isString(value.fullAddress) &&
        typeof value.isActive === 'boolean' && isString(value.phoneNumber) && isNullableString(value.photoUrl) &&
        isOptionalString(value.city) && isOptionalString(value.street) &&
        (value.houseNumber === undefined || typeof value.houseNumber === 'number') &&
        (value.officeNumber === undefined || typeof value.officeNumber === 'number');
}

export function isReceptionist(value: unknown): value is ReceptionistDto
{
    return isRecord(value) && isString(value.accountId) && isString(value.email) &&
        isNullableString(value.officeId) && isNullableString(value.officeName) &&
        isNullableString(value.officeAddress) && isPerson(value);
}

export function isSpecialization(value: unknown): value is SpecializationDto
{
    return isRecord(value) && isString(value.id) && isString(value.name) &&
        typeof value.status === 'number' && Number.isInteger(value.status) &&
        (value.services === undefined || isArrayOf(value.services, isService));
}

export function isService(value: unknown): value is Service
{
    return isRecord(value) && isString(value.id) && isString(value.name) && isString(value.specializationId) &&
        typeof value.price === 'number' && Number.isFinite(value.price) && isStatus(value.category) &&
        typeof value.status === 'number' && Number.isInteger(value.status);
}

export function isSlot(value: unknown): value is Slot
{
    return isRecord(value) && isString(value.id) && isDate(value.startTime) && isDate(value.endTime);
}

function hasVisitFields(value: Record<string, unknown>): boolean
{
    return isDate(value.appointmentDate) && isString(value.doctorFullName) &&
        isString(value.serviceName) && isStatus(value.status) && isSlot(value);
}

export function isAppointmentSummary(value: unknown): value is AppointmentSummary
{
    return isRecord(value) && hasVisitFields(value) && isNullableString(value.resultId) &&
        typeof value.canReschedule === 'boolean';
}

export function isAppointmentDetails(value: unknown): value is AppointmentDetails
{
    return isRecord(value) && hasVisitFields(value) && isString(value.doctorId) &&
        isString(value.patientId) && isString(value.serviceId) && isString(value.officeId) &&
        isString(value.patientFullName) && isString(value.specializationName) && isString(value.officeAddress);
}

export function isVisitResult(value: unknown): value is VisitResult
{
    return isRecord(value) && isString(value.id) && isString(value.appointmentId) &&
        isString(value.complaints) && isString(value.conclusion) && isString(value.recommendations) &&
        isOptionalString(value.patientFullName) && isOptionalString(value.doctorFullName) &&
        isOptionalString(value.serviceName) && (value.createdAt === undefined || isDate(value.createdAt));
}

export function isScheduleEntry(value: unknown): value is ScheduleEntry
{
    return isRecord(value) && typeof value.dayOfWeek === 'number' && Number.isInteger(value.dayOfWeek) &&
        value.dayOfWeek >= 0 && value.dayOfWeek <= 6 && isString(value.startTime) && isString(value.endTime);
}

export function isSchedule(value: unknown): value is { entries: ScheduleEntry[] }
{
    return isRecord(value) && isArrayOf(value.entries, isScheduleEntry);
}

function isNullableNumber(value: unknown): value is number | null
{
    return value === null || (typeof value === 'number' && Number.isFinite(value));
}

function isLoadLevel(value: unknown): value is LoadLevel
{
    return value === 'Low' || value === 'Medium' || value === 'High' || value === 'Critical';
}

function isTrendDirection(value: unknown): value is TrendDirection
{
    return value === 'Growing' || value === 'Stable' || value === 'Declining' || value === 'InsufficientData';
}

export function isDailyLoadPoint(value: unknown): value is DailyLoadPoint
{
    return isRecord(value) && isDate(value.date) &&
        typeof value.totalAppointments === 'number' && typeof value.cancelledAppointments === 'number';
}

export function isServiceLoadItem(value: unknown): value is ServiceLoadItem
{
    return isRecord(value) && isString(value.serviceId) && isString(value.serviceName) &&
        isString(value.specializationId) && isString(value.specializationName) &&
        typeof value.totalAppointments === 'number' && typeof value.completedAppointments === 'number' &&
        typeof value.scheduledAppointments === 'number' && typeof value.cancelledAppointments === 'number' &&
        typeof value.cancellationRatePercent === 'number' && typeof value.shareOfDemandPercent === 'number' &&
        typeof value.previousPeriodAppointments === 'number' && isNullableNumber(value.trendPercentChange) &&
        isNullableNumber(value.peakDayOfWeek) && isNullableNumber(value.peakHour) &&
        isLoadLevel(value.loadLevel) && isString(value.recommendation) && isArrayOf(value.dailySeries, isDailyLoadPoint);
}

export function isServiceLoadAnalysis(value: unknown): value is ServiceLoadAnalysis
{
    return isRecord(value) && isDate(value.fromDate) && isDate(value.toDate) &&
        typeof value.totalAppointments === 'number' && isArrayOf(value.services, isServiceLoadItem);
}

export function isForecastPoint(value: unknown): value is ForecastPoint
{
    return isRecord(value) && isDate(value.date) &&
        typeof value.predictedDemand === 'number' && typeof value.lowerBound === 'number' && typeof value.upperBound === 'number';
}

export function isServiceDemandForecast(value: unknown): value is ServiceDemandForecast
{
    return isRecord(value) && isString(value.serviceId) && isString(value.serviceName) &&
        isString(value.specializationId) && isString(value.specializationName) &&
        typeof value.historicalDailyAverage === 'number' && isTrendDirection(value.trendDirection) &&
        typeof value.totalForecastDemand === 'number' && isNullableNumber(value.peakDayOfWeek) &&
        isString(value.method) && typeof value.isReliable === 'boolean' &&
        isString(value.recommendation) && isArrayOf(value.points, isForecastPoint);
}

export function isDemandForecast(value: unknown): value is DemandForecast
{
    return isRecord(value) && isDate(value.generatedAt) &&
        typeof value.horizonDays === 'number' && typeof value.historyDays === 'number' &&
        isArrayOf(value.services, isServiceDemandForecast);
}

type ApiProblem = { code?: string; message?: string; detail?: string; title?: string; validation?: string };

export function readApiProblem(value: unknown): ApiProblem
{
    if (!isRecord(value)) return {};
    const messages = isRecord(value.errors)
        ? Object.values(value.errors).flatMap((messages) => isArrayOf(messages, isString) ? messages : [])
        : [];
    return {
        code: isString(value.code) ? value.code : undefined,
        message: isString(value.message) ? value.message : undefined,
        detail: isString(value.detail) ? value.detail : undefined,
        title: isString(value.title) ? value.title : undefined,
        validation: messages.join(' '),
    };
}
