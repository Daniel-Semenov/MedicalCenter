import type { JSX } from 'react';
import LOGO from '../assets/solus.png';

export function Brand(): JSX.Element
{
    return <div className="brand">
        <img src={LOGO} width="112" height="70" alt="Solus" />
        <small>Медицинский центр</small>
    </div>;
}
