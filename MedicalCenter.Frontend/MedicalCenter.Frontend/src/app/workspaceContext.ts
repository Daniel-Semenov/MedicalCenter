import { createContext, useContext } from 'react';
import type { MedicalCenterGateway } from '../application/MedicalCenterGateway';
import type { Account, Patient, Role } from '../domain/medical';

export type BookingSelection = {
    doctorId?: string;
    serviceId?: string;
    patient?: Patient;
};

type WorkspaceContextValue = {
    gateway: MedicalCenterGateway;
    account: Account;
    role: Role;
    revision: number;
    refresh: () => void;
    book: (selection?: BookingSelection) => void;
    receptionPatient: Patient | null;
    setReceptionPatient: (patient: Patient | null) => void;
};

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export const ROLE_LABELS: Record<Role, string> = {
    Patient: 'Пациент',
    Doctor: 'Врач',
    Receptionist: 'Регистратор',
    Admin: 'Администратор',
    Guest: 'Гость'
};

const ROLE_PRIORITY: readonly Role[] = ['Doctor', 'Receptionist', 'Patient', 'Admin', 'Guest'];

export function workspaceRole(account: Account): Role
{
    return ROLE_PRIORITY.find((role) => account.roles.includes(role)) ?? 'Guest';
}

export function useWorkspace(): WorkspaceContextValue
{
    const workspace = useContext(WorkspaceContext);

    if (!workspace)
    {
        throw new Error('WorkspaceContext is not available.');
    }

    return workspace;
}

// Public catalog pages also render for anonymous visitors, outside the Workspace provider.
export function useOptionalWorkspace(): WorkspaceContextValue | null
{
    return useContext(WorkspaceContext);
}

