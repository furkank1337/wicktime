import { registerRootComponent } from 'expo';

// Defines the background task at module scope (required for headless wake-ups).
import './src/state/background';
import App from './src/App';

registerRootComponent(App);
