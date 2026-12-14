export type SearchCatalogType = 100 | 1000
export interface SearchPlaylist { id:number; name:string; cover:string; creator:string; trackCount:number; playCount:number }
export interface SearchArtist { id:number; name:string; cover:string; albumCount:number; musicCount:number }
export type SearchCatalogResult = {type:1000;playlists:SearchPlaylist[]} | {type:100;artists:SearchArtist[]}
export interface BatchPlaylistResult { added:number[]; duplicates:number[]; failed:{songId:number;error:string}[] }
