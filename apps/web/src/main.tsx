import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.js';
import { applyLanguage, getLangMode } from './lib/trad.js';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('缺少 #root 挂载点');

// 挂载前先应用语言（自动检测或手动已存），避免首帧闪动；
// 观察器会在 React 挂载后继续转换后续渲染的文本。
applyLanguage(getLangMode());

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
