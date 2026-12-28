import { useSyncExternalStore } from 'react';
import { kamera } from '../mesin/kamera';

export const useKamera = () => useSyncExternalStore(kamera.langganan, kamera.baca);
