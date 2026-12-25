import { useCallback, useEffect, useState } from 'react';

export type Resource<T> =
    | { status: 'loading' }
    | { status: 'ready'; data: T }
    | { status: 'error'; message: string };

export type ResourceState<T> = { resource: Resource<T>; reload: () => void };

export function errorMessage(error: unknown): string
{
    return error instanceof Error ? error.message : 'Произошла ошибка. Попробуйте снова.';
}

export function useResource<T>(load: (signal: AbortSignal) => Promise<T>): ResourceState<T>
{
    const [request, setRequest] = useState(0);
    const [completed, setCompleted] = useState<{
        load: typeof load; request: number; resource: Resource<T>;
    }>();

    useEffect(() =>
    {
        const controller = new AbortController();

        async function fetchResource(): Promise<void>
        {
            try
            {
                const data = await load(controller.signal);

                if (!controller.signal.aborted)
                {
                    setCompleted({ load, request, resource: { status: 'ready', data } });
                }
            }
            catch (error)
            {
                if (!controller.signal.aborted)
                {
                    setCompleted({ load, request, resource: { status: 'error', message: errorMessage(error) } });
                }
            }
        }

        void fetchResource();
        return () => controller.abort();
    }, [load, request]);

    const resource: Resource<T> = completed?.load === load && completed.request === request
        ? completed.resource : { status: 'loading' };

    const reload = useCallback(() => setRequest((previous) => previous + 1), []);
    return { resource, reload };
}

