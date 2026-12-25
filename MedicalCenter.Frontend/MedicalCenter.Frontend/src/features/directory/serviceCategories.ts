import { Activity, FlaskConical, Stethoscope, type LucideIcon } from 'lucide-react';
import type { ServiceCategory } from '../../domain/medical';

export const SERVICE_CATEGORIES = {
    1: { id: 1, name: 'Консультации', detail: 'Приём профильных специалистов', Icon: Stethoscope },
    2: { id: 2, name: 'Диагностика', detail: 'Инструментальные обследования', Icon: Activity },
    3: { id: 3, name: 'Анализы', detail: 'Лабораторные исследования', Icon: FlaskConical },
} satisfies Record<ServiceCategory, { id: ServiceCategory; name: string; detail: string; Icon: LucideIcon }>;
