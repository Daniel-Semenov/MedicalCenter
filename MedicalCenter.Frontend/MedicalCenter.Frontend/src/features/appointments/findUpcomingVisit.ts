import type { AppointmentSummary } from '../../domain/medical';

export function findUpcomingVisit(visits: AppointmentSummary[], now: number): AppointmentSummary | undefined
{
    let next: AppointmentSummary | undefined;
    let earliest = Infinity;
    for (const visit of visits)
    {
        const start = Date.parse(visit.startTime);
        if (visit.status === 1 && start > now && start < earliest)
        {
            next = visit;
            earliest = start;
        }
    }
    return next;
}
