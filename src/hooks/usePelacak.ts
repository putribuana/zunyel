import { useSyncExternalStore } from 'react';
import { pelacak } from '../mesin/pelacak';

export const usePelacak = () => useSyncExternalStore(pelacak.langganan, pelacak.baca);

/** Kemajuan unduhan pelacak tangan, 0 sampai 99. */
export const usePersenPelacak = () => useSyncExternalStore(pelacak.langganan, pelacak.bacaPersen);
