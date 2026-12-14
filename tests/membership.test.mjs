import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeMembership } from '../src/main/membership.ts'
const now=Date.UTC(2026,11,13),future=now+100000,past=now-100000
test('effective associator means black VIP, redplus upgrades to SVIP',()=>{
 assert.deepEqual(normalizeMembership({associator:{vipCode:100,expireTime:future}},now),{kind:'vip',expiresAt:future})
 assert.deepEqual(normalizeMembership({associator:{expireTime:future},redplus:{vipCode:300,expireTime:future}},now),{kind:'svip',expiresAt:future,fallbackVipExpiresAt:future})
})
test('expired SVIP downgrades to active VIP, historical level and music packages never imply black VIP',()=>{
 assert.equal(normalizeMembership({associator:{expireTime:future},redplus:{expireTime:past}},now).kind,'vip')
 for(const raw of [{redVipLevel:7},{associator:{expireTime:past},redplus:{expireTime:past}},{musicPackage:{expireTime:future,vipCode:230}},{redplus:{expireTime:0}}])assert.equal(normalizeMembership(raw,now).kind,'none')
})
test('explicit flags are respected, annual vipType 11 is VIP, known expiry wins',()=>{
 assert.equal(normalizeMembership({vipType:11},now).kind,'vip')
 assert.equal(normalizeMembership({isSvip:true},now).kind,'svip')
 assert.equal(normalizeMembership({isSvip:true,expireTime:past},now).kind,'none')
 assert.equal(normalizeMembership({associator:{expireTime:Math.floor(future/1000)}},now).kind,'vip')
})
