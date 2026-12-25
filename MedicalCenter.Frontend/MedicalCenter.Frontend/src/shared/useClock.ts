import { useEffect, useState } from 'react';

const CLOCK_INTERVAL_MS = 30_000;

export function useClock(): number
{
    const [now, setNow] = useState(Date.now);
    useEffect(() =>
    {
        const timer = window.setInterval(() => setNow(Date.now()), CLOCK_INTERVAL_MS);
        return () => window.clearInterval(timer);
    }, []);
    return now;
}
