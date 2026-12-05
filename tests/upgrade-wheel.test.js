import test from 'node:test';
import assert from 'node:assert/strict';
import {upgradeWheelAngle,upgradeWheelRotation} from '../js/upgrade-wheel.js';

test('success sector is the exact probability share',()=>{
 assert.equal(upgradeWheelAngle(50),180);
 assert.equal(upgradeWheelAngle(25),90);
 assert.equal(upgradeWheelAngle(75),270);
});

test('terminal pointer lands inside both outcome sectors, including tiny odds',()=>{
 for(const chance of [75,50,25,1,0.01,0.0001]){
  const successRotation=upgradeWheelRotation(chance,true,0)%360;
  const successPointer=successRotation;
  assert.ok(successPointer>0&&successPointer<chance*3.6);
  const failureRotation=upgradeWheelRotation(chance,false,0)%360;
  const failurePointer=failureRotation;
  assert.ok(failurePointer>chance*3.6&&failurePointer<360);
 }
});

test('arrow terminal angle follows clockwise CSS sector direction',()=>{
 assert.equal(upgradeWheelRotation(50,true,0),90);
 assert.equal(upgradeWheelRotation(50,false,0),270);
});

test('wheel rejects impossible chances and invalid spins',()=>{
 assert.throws(()=>upgradeWheelAngle(76),RangeError);
 assert.throws(()=>upgradeWheelRotation(0,true),RangeError);
 assert.throws(()=>upgradeWheelRotation(25,false,-1),RangeError);
});
