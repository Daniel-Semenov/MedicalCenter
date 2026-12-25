import type { JSX } from 'react';
import { useCallback, type ReactNode } from 'react';
import { Search } from 'lucide-react';
import type { MedicalCenterGateway } from '../../application/MedicalCenterGateway';
import { Loading, Retry } from '../../shared/Components';
import { useResource, type Resource, type ResourceState } from '../../shared/useResource';
import './directory.css';

export type DirectoryPageProps = {
    gateway: MedicalCenterGateway;
    canBook: boolean;
    onBook: (selection?: { doctorId?: string; serviceId?: string }) => void;
};

type LoadDirectory<T> = (gateway: MedicalCenterGateway, signal: AbortSignal) => Promise<T[]>;

export function useDirectory<T>(gateway: MedicalCenterGateway, load: LoadDirectory<T>): ResourceState<T[]>
{
    const loadItems = useCallback((signal: AbortSignal) => load(gateway, signal), [gateway, load]);
    return useResource(loadItems);
}

type DirectorySearchProps = {
    label: string;
    value: string;
    onChange: (value: string) => void;
};

export function DirectorySearch({ label, value, onChange }: DirectorySearchProps): JSX.Element
{
    return (
        <label className="directory-search">
            <Search size={18} aria-hidden="true" />
            <span className="directory-visually-hidden">{label}</span>
            <input
                className="input"
                type="search"
                value={value}
                placeholder={label}
                onChange={(event) => onChange(event.target.value)}
            />
        </label>
    );
}

type DirectoryStatusProps<T> = {
    state: Resource<T[]>;
    emptyMessage: string;
    retry: () => void;
    children: (items: T[]) => ReactNode;
};

export function DirectoryStatus<T>({ state, emptyMessage, retry, children }: DirectoryStatusProps<T>): ReactNode
{
    if (state.status === 'loading')
    {
        return <div className="panel directory-status"><Loading label="Загружаем список…" /></div>;
    }

    if (state.status === 'error')
    {
        return (
            <div className="panel directory-status">
                <Retry message={state.message} onRetry={retry} />
            </div>
        );
    }

    if (state.data.length === 0)
    {
        return <div className="panel directory-status" role="status">{emptyMessage}</div>;
    }

    return children(state.data);
}

export function NoMatches({ onReset }: { onReset: () => void }): JSX.Element
{
    return (
        <div className="panel directory-status" role="status">
            <Search size={24} aria-hidden="true" />
            <p>По вашим параметрам ничего не найдено.</p>
            <button className="button button-secondary" type="button" onClick={onReset}>Сбросить фильтры</button>
        </div>
    );
}

