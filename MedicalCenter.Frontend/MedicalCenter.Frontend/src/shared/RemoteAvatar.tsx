import type { JSX } from 'react';
import { useCallback } from 'react';
import type { MedicalCenterGateway } from '../application/MedicalCenterGateway';
import { Avatar } from './Components';
import { useResource } from './useResource';

// Profile photos live on the account; resolve a fresh presigned URL so any user can see them.
export function useAccountPhotoUrl(
    gateway: MedicalCenterGateway,
    accountId?: string | null,
    fallbackPhotoUrl?: string,
): string | undefined
{
    const load = useCallback((signal: AbortSignal) =>
        accountId ? gateway.getAccountPhotoUrl(accountId, signal) : Promise.resolve(null), [gateway, accountId]);
    const { resource } = useResource(load);
    return resource.status === 'ready' && resource.data ? resource.data : fallbackPhotoUrl;
}

type RemoteAvatarProps = {
    gateway: MedicalCenterGateway;
    accountId?: string | null;
    name: string;
    size?: 'normal' | 'large';
    fallbackPhotoUrl?: string;
};

export function RemoteAvatar({ gateway, accountId, name, size, fallbackPhotoUrl }: RemoteAvatarProps): JSX.Element
{
    const photoUrl = useAccountPhotoUrl(gateway, accountId, fallbackPhotoUrl);
    return <Avatar name={name} photoUrl={photoUrl} size={size} />;
}
