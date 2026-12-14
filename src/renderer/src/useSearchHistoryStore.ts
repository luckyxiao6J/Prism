import { create } from 'zustand'
const key = 'prism.search-history'
const normalize = (value: string) => value.normalize('NFKC').trim()
function load(): string[] {
  try { const saved: unknown = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(saved) ? [...new Set(saved.filter((item): item is string => typeof item === 'string' && !!item.trim()).map(normalize))].slice(0, 10) : [] } catch { return [] }
}
function save(history: string[]) { try { localStorage.setItem(key, JSON.stringify(history)) } catch { /* History remains available in memory. */ } }
export const useSearchHistoryStore = create<{ searchHistory: string[]; addSearch: (query: string) => void; clearHistory: () => void }>((set) => ({
 searchHistory: load(),
 addSearch: query => { const value = normalize(query).slice(0,120); if (!value) return; set(state => { const searchHistory = [value, ...state.searchHistory.filter(item => item.toLocaleLowerCase() !== value.toLocaleLowerCase())].slice(0,10); save(searchHistory); return { searchHistory } }) },
 clearHistory: () => { save([]); set({ searchHistory: [] }) }
}))
