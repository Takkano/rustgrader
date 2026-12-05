export class ActiveClock {
 constructor(){this.last=null;this.buffer=0;this.suspended=false}
 suspend(now){this.last=now;this.suspended=true}
 tick(now,visible,paused){if(!visible||paused){this.last=now;this.suspended=true;return 0}if(this.last===null||this.suspended){this.last=now;this.suspended=false;return 0}const elapsed=Math.floor((now-this.last)/1000);this.last=now;if(elapsed<=0||elapsed>15)return 0;this.buffer+=elapsed;return elapsed}
 takeBuffer(){const n=this.buffer;this.buffer=0;return n}
}
