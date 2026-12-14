import type { JsonObject, MembershipInfo } from '../shared/auth'
function record(value:unknown):Record<string,unknown>{return value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{}}
function expiration(value:unknown):number|null{const n=Number(value);return Number.isFinite(n)&&n>0?(n<1e12?n*1000:n):null}
export function normalizeMembership(raw:JsonObject,now=Date.now()):MembershipInfo{
 const active=(value:unknown)=>{const item=record(value),expiresAt=expiration(item.expireTime);return expiresAt&&expiresAt>now?expiresAt:null}
 const svip=active(raw.redplus)||active(raw.svip)
 const vip=active(raw.associator)
 if(svip)return{kind:'svip',expiresAt:svip,...(vip?{fallbackVipExpiresAt:vip}:{})}
 if(vip)return{kind:'vip',expiresAt:vip}
 const expiresAt=expiration(raw.vipExpireTime??raw.expireTime)
 if(expiresAt!==null&&expiresAt<=now)return{kind:'none',expiresAt:null}
 if(raw.isSvip===true||raw.isSVip===true)return{kind:'svip',expiresAt}
 // vipType 11 can mean annual black-vinyl VIP; it does not prove SVIP.
 if(raw.isBlackVip===true||[10,11].includes(Number(raw.vipType)))return{kind:'vip',expiresAt}
 return{kind:'none',expiresAt:null}
}
