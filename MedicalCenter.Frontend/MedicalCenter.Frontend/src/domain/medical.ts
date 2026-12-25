export type Role = 'Admin' | 'Doctor' | 'Patient' | 'Receptionist' | 'Guest';

export type AppointmentStatus = 1 | 2 | 3;
export type ServiceCategory = 1 | 2 | 3;

export type Account = {
    userId: string;
    email: string;
    displayName: string;
    firstName?: string;
    photoUrl?: string;
    roles: Role[];
    patientId?: string;
    doctorId?: string;
    receptionistId?: string;
};

export type LoginInput = {
    email: string;
    password: string;
};

export type RegisterPatientInput = LoginInput & {
    firstName: string;
    lastName: string;
};

export type Doctor = {
    id: string;
    accountId: string;
    fullName: string;
    firstName: string;
    lastName: string;
    middleName?: string;
    specializationId?: string;
    specializationName?: string;
    officeId?: string;
    officeName?: string;
    officeAddress?: string;
    serviceIds: string[];
    isActive: boolean;
    careerStartYear?: number;
    photoUrl?: string;
    rawPhotoUrl?: string | null;
};

export type Receptionist = {
    id: string;
    accountId: string;
    fullName: string;
    firstName: string;
    lastName: string;
    middleName?: string;
    email: string;
    officeId?: string;
    officeName?: string;
    officeAddress?: string;
    photoUrl?: string;
    rawPhotoUrl?: string | null;
};

export type Specialization = {
    id: string;
    name: string;
    status: number;
    services?: Service[];
};

export type SpecializationServiceInput = {
    name: string;
    price: number;
    category: ServiceCategory;
};

export type SpecializationInput = {
    name: string;
    services: SpecializationServiceInput[];
};

export type SpecializationUpdateInput = {
    name: string;
    status: number;
};

export type StaffAccountInput = {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    role: 'Doctor' | 'Receptionist';
};

export type DoctorInput = {
    firstName: string;
    lastName: string;
    middleName?: string;
    specializationId?: string;
    specializationName?: string;
    officeId?: string;
    officeAddress?: string;
    careerStartYear: number;
    photoUrl?: string | null;
    services: { serviceId: string; serviceName: string }[];
};

export type ReceptionistInput = {
    firstName: string;
    lastName: string;
    middleName?: string;
    email: string;
    officeId?: string;
    officeAddress?: string;
    photoUrl?: string | null;
};

export type OfficeInput = {
    city: string;
    street: string;
    houseNumber: number;
    officeNumber: number;
    phoneNumber: string;
};

export type ServiceInput = {
    name: string;
    price: number;
    category: ServiceCategory;
    specializationId: string;
};

export type ServiceUpdateInput = {
    name: string;
    price: number;
    status: number;
};

export type Patient = {
    id: string;
    accountId?: string;
    fullName: string;
    email?: string;
};

export type Service = {
    id: string;
    name: string;
    price: number;
    category: ServiceCategory;
    status: number;
    specializationId: string;
};

export type Office = {
    id: string;
    fullAddress: string;
    city?: string;
    street?: string;
    houseNumber?: number;
    officeNumber?: number;
    isActive: boolean;
    phoneNumber: string;
    photoUrl?: string;
};

export type Slot = {
    id: string;
    startTime: string;
    endTime: string;
};

export type CreateAppointmentInput = {
    patientId: string;
    serviceId: string;
    timeSlotId: string;
};

export type AppointmentSummary = {
    id: string;
    appointmentDate: string;
    startTime: string;
    endTime: string;
    doctorFullName: string;
    serviceName: string;
    status: AppointmentStatus;
    resultId?: string | null;
    canReschedule: boolean;
};

export type AppointmentDetails = {
    id: string;
    doctorId: string;
    patientId: string;
    serviceId: string;
    officeId: string;
    appointmentDate: string;
    startTime: string;
    endTime: string;
    doctorFullName: string;
    patientFullName: string;
    serviceName: string;
    specializationName: string;
    officeAddress: string;
    status: AppointmentStatus;
};

export type ResultInput = {
    complaints: string;
    conclusion: string;
    recommendations: string;
};

export type VisitResult = ResultInput & {
    id: string;
    appointmentId: string;
    patientFullName?: string;
    doctorFullName?: string;
    serviceName?: string;
    createdAt?: string;
};

export type ScheduleEntry = {
    dayOfWeek: number;
    startTime: string;
    endTime: string;
};

export type LoadLevel = 'Low' | 'Medium' | 'High' | 'Critical';
export type TrendDirection = 'Growing' | 'Stable' | 'Declining' | 'InsufficientData';

export type AnalyticsFilter = {
    specializationId?: string;
    officeId?: string;
};

export type DailyLoadPoint = {
    date: string;
    totalAppointments: number;
    cancelledAppointments: number;
};

export type ServiceLoadItem = {
    serviceId: string;
    serviceName: string;
    specializationId: string;
    specializationName: string;
    totalAppointments: number;
    completedAppointments: number;
    scheduledAppointments: number;
    cancelledAppointments: number;
    cancellationRatePercent: number;
    shareOfDemandPercent: number;
    previousPeriodAppointments: number;
    trendPercentChange: number | null;
    peakDayOfWeek: number | null;
    peakHour: number | null;
    loadLevel: LoadLevel;
    recommendation: string;
    dailySeries: DailyLoadPoint[];
};

export type ServiceLoadAnalysis = {
    fromDate: string;
    toDate: string;
    totalAppointments: number;
    services: ServiceLoadItem[];
};

export type ForecastPoint = {
    date: string;
    predictedDemand: number;
    lowerBound: number;
    upperBound: number;
};

export type ServiceDemandForecast = {
    serviceId: string;
    serviceName: string;
    specializationId: string;
    specializationName: string;
    historicalDailyAverage: number;
    trendDirection: TrendDirection;
    totalForecastDemand: number;
    peakDayOfWeek: number | null;
    method: string;
    isReliable: boolean;
    recommendation: string;
    points: ForecastPoint[];
};

export type DemandForecast = {
    generatedAt: string;
    horizonDays: number;
    historyDays: number;
    services: ServiceDemandForecast[];
};
