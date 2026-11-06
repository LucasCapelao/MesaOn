import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { Providers } from './app/Providers';
import { Rotas } from './app/Rotas';
import './index.css';

const raiz = document.getElementById('root');
if (!raiz) throw new Error('Elemento #root não encontrado.');

createRoot(raiz).render(
  <StrictMode>
    <Providers>
      <BrowserRouter>
        <Rotas />
      </BrowserRouter>
    </Providers>
  </StrictMode>,
);
