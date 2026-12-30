import '@fontsource/noto-sans-bengali/bengali-400.css';
import '@fontsource/noto-sans-bengali/bengali-700.css';
import { AppRegistry } from 'react-native';
import App from '../App';
// @ts-expect-error Vite inlines the font as a URL.
import icons from '../android/app/src/main/assets/fonts/BtlasIcons.ttf?inline';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const d = (globalThis as any).document;
const s = d.createElement('style');
s.textContent = `@font-face{font-family:BtlasIcons;src:url(${icons})}[style*="BtlasIcons"]{font-family:BtlasIcons!important}`;
d.head.appendChild(s);
AppRegistry.registerComponent('Btlas', () => App);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(AppRegistry as any).runApplication('Btlas', { rootTag: d.getElementById('root') });
