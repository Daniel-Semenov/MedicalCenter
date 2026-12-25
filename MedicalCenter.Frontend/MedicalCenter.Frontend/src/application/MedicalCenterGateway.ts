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

export type MedicalCenterGateway =
{
    registerPatient(input: RegisterPatientInput): Promise<Account>;
    updateAccountPhoto(file: File): Promise<void>;
    deleteAccountPhoto(): Promise<void>;
    restoreSession(): Promise<Account | null>;
    login(input: LoginInput): Promise<Account>;
    logout(): Promise<void>;
    listDoctors(signal?: AbortSignal): Promise<Doctor[]>;
    listServices(signal?: AbortSignal): Promise<Service[]>;
    listOffices(signal?: AbortSignal): Promise<Office[]>;
    listAppointments(owner: 'patient' | 'doctor', id: string, signal?: AbortSignal): Promise<AppointmentSummary[]>;
    getAppointment(id: string, signal?: AbortSignal): Promise<AppointmentDetails>;
    listSlots(doctorId: string, from: string, to: string, signal?: AbortSignal): Promise<Slot[]>;
    createAppointment(input: CreateAppointmentInput): Promise<string>;
    rescheduleAppointment(id: string, newTimeSlotId: string): Promise<void>;
    searchPatient(query: string, signal?: AbortSignal): Promise<Patient | null>;
    getPatient(id: string, signal?: AbortSignal): Promise<Patient | null>;
    getAccountPhotoUrl(accountId: string, signal?: AbortSignal): Promise<string | null>;
    getResult(id: string, signal?: AbortSignal): Promise<VisitResult>;
    downloadResult(id: string): Promise<Blob>;
    createResult(appointmentId: string, input: ResultInput): Promise<string>;
    updateResult(id: string, input: ResultInput): Promise<void>;
    getSchedule(doctorId: string, signal?: AbortSignal): Promise<ScheduleEntry[]>;
    saveSchedule(doctorId: string, entries: ScheduleEntry[]): Promise<void>;
    getServiceLoadAnalysis(fromDay: string, toDay: string, filter: AnalyticsFilter, signal?: AbortSignal): Promise<ServiceLoadAnalysis>;
    getDemandForecast(horizonDays: number, filter: AnalyticsFilter, signal?: AbortSignal): Promise<DemandForecast>;
    createStaffAccount(input: StaffAccountInput): Promise<string>;
    getDoctorByAccount(accountId: string, signal?: AbortSignal): Promise<Doctor | null>;
    updateDoctor(id: string, input: DoctorInput): Promise<void>;
    deleteDoctor(id: string): Promise<void>;
    listReceptionists(signal?: AbortSignal): Promise<Receptionist[]>;
    getReceptionistByAccount(accountId: string, signal?: AbortSignal): Promise<Receptionist | null>;
    updateReceptionist(id: string, input: ReceptionistInput): Promise<void>;
    deleteReceptionist(id: string): Promise<void>;
    createOffice(input: OfficeInput): Promise<void>;
    updateOffice(id: string, input: OfficeInput): Promise<void>;
    deleteOffice(id: string): Promise<void>;
    listSpecializations(signal?: AbortSignal): Promise<Specialization[]>;
    createSpecialization(input: SpecializationInput): Promise<string>;
    updateSpecialization(id: string, input: SpecializationUpdateInput): Promise<void>;
    deleteSpecialization(id: string): Promise<void>;
    createService(input: ServiceInput): Promise<void>;
    updateService(id: string, input: ServiceUpdateInput): Promise<void>;
    deleteService(id: string): Promise<void>;
}
