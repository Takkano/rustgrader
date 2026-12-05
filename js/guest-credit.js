import {validateState} from './domain.js';

const SAVE_KEY='rustup.guest.v1';
const BACKUP_KEY='rustup.guest-credit.backup.v1';
const MARKER_KEY='rustup.guest-credit.once.v1';
export const CREDIT_AMOUNT=1_000_000_000;

export function creditGuestBalance(storage=globalThis.localStorage){
  if(storage.getItem(MARKER_KEY)) throw Error('This one-time credit has already been attempted in this browser. No second credit is available.');
  const sourceRaw=storage.getItem(SAVE_KEY);
  if(sourceRaw===null) throw Error('No guest save exists for this origin. Nothing was changed; open the game first.');
  let state;
  try { state=validateState(JSON.parse(sourceRaw)); }
  catch(error) { throw Error(`The guest save is invalid and was left untouched: ${error.message}`); }
  if(!Number.isSafeInteger(state.balance)||state.balance<0||!Number.isSafeInteger(state.balance+CREDIT_AMOUNT))
    throw Error('The current guest balance cannot safely accept this credit. The save was left untouched.');

  // Preserve the exact source bytes separately, and verify the backup before arming idempotency.
  if(storage.getItem(BACKUP_KEY)!==null) throw Error('A backup already exists for this utility; refusing to overwrite it.');
  storage.setItem(BACKUP_KEY,sourceRaw);
  if(storage.getItem(BACKUP_KEY)!==sourceRaw) throw Error('Could not verify the original-save backup; the game save was not changed.');

  const updated={...state,balance:state.balance+CREDIT_AMOUNT,revision:state.revision+1};
  if(!Number.isSafeInteger(updated.revision)) throw Error('Save revision cannot safely be incremented; the game save was not changed.');
  const targetRaw=JSON.stringify(updated);
  // Arm before writing the game state, so reloads or repeated clicks cannot apply twice.
  const marker=JSON.stringify({sourceRaw,targetRaw,balance:updated.balance});
  storage.setItem(MARKER_KEY,marker);
  if(storage.getItem(MARKER_KEY)!==marker) throw Error('Could not verify one-time marker; the game save was not changed.');
  storage.setItem(SAVE_KEY,targetRaw);
  const readback=storage.getItem(SAVE_KEY);
  if(readback!==targetRaw) throw Error('Save write could not be verified. The one-time marker remains set; do not retry.');
  const validated=validateState(JSON.parse(readback));
  if(validated.balance!==updated.balance||validated.revision!==updated.revision)
    throw Error('Readback did not match the requested credit. The one-time marker remains set; do not retry.');
  return {balance:validated.balance,revision:validated.revision};
}
