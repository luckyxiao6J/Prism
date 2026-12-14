import test from 'node:test'
import assert from 'node:assert/strict'
import { projectCoverRelease } from '../src/renderer/src/coverFlowPhysics.ts'

test('slow drag snaps to one slot; small movement returns',()=>{
 assert.equal(projectCoverRelease(10,-1.1,0,250),11)
 assert.equal(projectCoverRelease(10,.15,0,250),10)
})
test('fast flick crosses multiple slots in either direction',()=>{
 assert.equal(projectCoverRelease(10,-.3,-2200,250),12)
 assert.equal(projectCoverRelease(10,.3,2200,250),8)
})
test('extreme velocity is bounded; reduced motion ignores momentum',()=>{
 assert.equal(projectCoverRelease(10,-3,-100000,250),15)
 assert.equal(projectCoverRelease(10,3,100000,250),5)
 assert.equal(projectCoverRelease(10,-.3,-2200,250,true),10)
})
