/* eslint-env jest */
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-native-maps', () => ({ __esModule: true, default: 'MapView', Marker: 'Marker', Polyline: 'Polyline', PROVIDER_GOOGLE: 'google' }));
