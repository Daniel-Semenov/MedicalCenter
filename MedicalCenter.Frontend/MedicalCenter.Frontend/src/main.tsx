import '@fontsource-variable/manrope';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { App } from './app/App';
import { HttpMedicalCenterGateway } from './infrastructure/HttpMedicalCenterGateway';
import './app/theme';
import './app/styles.css';
import './app/interaction.css';
import './app/site.css';
import './app/theme.css';

const API_BASE_URL: unknown = import.meta.env.VITE_API_BASE_URL;
const gateway = new HttpMedicalCenterGateway(typeof API_BASE_URL === 'string' ? API_BASE_URL : '');
const mount = document.getElementById('root');

if (!mount)
{
    throw new Error('The root element is missing.');
}

createRoot(mount).render(
    <StrictMode>
        <HashRouter><App gateway={gateway} /></HashRouter>
    </StrictMode>
);

