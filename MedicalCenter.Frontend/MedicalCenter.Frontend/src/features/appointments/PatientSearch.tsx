import type { JSX } from 'react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { MedicalCenterGateway } from '../../application/MedicalCenterGateway';
import type { Patient } from '../../domain/medical';
import { Loading, Notice } from '../../shared/Components';
import { RemoteAvatar } from '../../shared/RemoteAvatar';
import { errorMessage } from '../../shared/useResource';

export function PatientSearch({ gateway, selected, onSelect }: {
    gateway: MedicalCenterGateway; selected: Patient | null; onSelect: (patient: Patient | null) => void;
}): JSX.Element
{
    const [query, setQuery] = useState('');
    const [pending, setPending] = useState(false);
    const [message, setMessage] = useState('');
    const [candidate, setCandidate] = useState<Patient | null>(null);
    const request = useRef<AbortController | null>(null);

    useEffect(() => () => request.current?.abort(), []);

    async function search(event: FormEvent<HTMLFormElement>): Promise<void>
    {
        event.preventDefault();
        const searchTerm = query.trim();

        if (searchTerm.length < 2)
        {
            setMessage('Введите хотя бы два символа имени или фамилии.');
            return;
        }

        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setPending(true);
        setMessage('');
        setCandidate(null);

        try
        {
            const patient = await gateway.searchPatient(searchTerm, controller.signal);

            if (!controller.signal.aborted)
            {
                setCandidate(patient);
                if (!patient) setMessage('Пациент не найден. Уточните имя и фамилию.');
            }
        }
        catch (error)
        {
            if (!controller.signal.aborted) setMessage(errorMessage(error));
        }
        finally
        {
            if (!controller.signal.aborted) setPending(false);
        }
    }

    return (
        <div className="patient-search">
            {selected ? (
                <div className="selected-person">
                    <RemoteAvatar gateway={gateway} accountId={selected.accountId} name={selected.fullName} />
                    <div><strong>{selected.fullName}</strong><small>Выбранный пациент</small></div>
                    <button type="button" className="text-link" onClick={() => { onSelect(null); setCandidate(null); }}>Сменить</button>
                </div>
            ) : (
                <>
                    <form className="inline-search" onSubmit={search}>
                        <label className="field">Поиск пациента
                            <input className="input" type="search" placeholder="Имя или фамилия" required value={query}
                                onChange={(event) => setQuery(event.target.value)} />
                        </label>
                        <button type="submit" className="button button-secondary" disabled={pending}>Найти</button>
                    </form>
                    {pending && <Loading label="Ищем пациента…" />}
                    {message && <Notice>{message}</Notice>}
                    {candidate && (
                        <div className="selected-person">
                            <RemoteAvatar gateway={gateway} accountId={candidate.accountId} name={candidate.fullName} />
                            <div><strong>{candidate.fullName}</strong>{candidate.email && <small>{candidate.email}</small>}</div>
                            <button type="button" className="button button-secondary" onClick={() => onSelect(candidate)}>Выбрать</button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

