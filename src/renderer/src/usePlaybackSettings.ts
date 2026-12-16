import { create } from 'zustand'
import { persist } from 'zustand/middleware'
interface PlaybackSettings {
  smartTransition: boolean
  setSmartTransition: (enabled: boolean) => void
}
export const usePlaybackSettings = create<PlaybackSettings>()(persist(set => ({
  smartTransition: false,
  setSmartTransition: enabled => set({ smartTransition: enabled })
}), { name:'prism.playback', partialize: state => ({ smartTransition:state.smartTransition }) }))
