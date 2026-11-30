import React from 'react';
import { createRoot } from 'react-dom/client';
import OmniDockViewer from './OmniDock3D.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <OmniDockViewer />
  </React.StrictMode>
);
