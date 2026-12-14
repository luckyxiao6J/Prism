import { create } from 'zustand'
export const useQueueLayoutStore = create<{ docked: boolean; setDocked: (docked: boolean) => void }>(set => ({ docked:false, setDocked:docked=>set({docked}) }))
