// One permit per physical call, held through response-body consumption.
// A local broker can issue these same permits across service identities.
import {AsyncLocalStorage} from 'node:async_hooks';
import net from 'node:net';

const instances = new WeakMap();
const lanes = ['booking','search','calendar','background'];
const windowMs = 60_000;
const maxWaitMs = 4_000;
const deadlineMs = 10_000;
const clock = () => performance.now();
function busy(ms = 1000) {
  return Object.assign(new Error('provider_busy'), {
    code:'provider_busy', status:429, retryAfter:Math.max(1,Math.ceil(ms/1000))
  });
}
// Operational hints only. Never log upstream text, URLs, credentials or identifiers.
// Local throttling is independent of the shared permit and pause decisions.
const warnings=new Map([[401,'provider_auth_check'],[403,'provider_access_check'],[429,'provider_rate_limited']]);
const nextWarning=new Map();
function warnOnce(status){
  const code=warnings.get(status),now=clock();
  if(!code||now<(nextWarning.get(status)??0))return;
  nextWarning.set(status,now+windowMs);
  try{console.warn(code);}catch{}
}
function pauseSeconds(response) {
  warnOnce(response?.status);
  const value = name => response?.headers?.get?.(name);
  if (response?.status !== 429 && value('x-ratelimit-remaining') !== '0') return;
  // Smoobu returns a Unix time in seconds. HTTP Retry-After can instead
  // be a delay in seconds or an HTTP date. Never automatically retry.
  const now = Date.now();
  const reset = Number(value('x-ratelimit-retry-after'))*1000 - now;
  const retry = value('retry-after');
  const standard = /^\d+$/.test(retry) ? Number(retry)*1000 : Date.parse(retry)-now;
  const ms = Math.max(reset || 0, standard || 0);
  return ms>0 && Number.isFinite(ms) ? Math.min(86400,Math.ceil(ms/1000)) : 60;
}

export function createProviderBudget({limit=60, waitMs=maxWaitMs, totalMs=deadlineMs,
                                     initialPauseMs=0, now=clock}={}) {
  if (!Number.isInteger(limit) || limit<12 || limit>700 ||
      !Number.isInteger(waitMs) || waitMs<1 || waitMs>=totalMs ||
      !Number.isInteger(totalMs) || totalMs>deadlineMs) throw Error('invalid_provider_budget');
  const reserve = Math.max(4,Math.ceil(limit/5));
  const pending = [], starts = [];
  const stats = {started:0, failed:0, rejected:0, paused:0, peak:0,
    peakWaiting:0, waitMs:0, longestWaitMs:0, lanes:Object.fromEntries(lanes.map(s=>[s,0]))};
  let pausedUntil=now()+initialPauseMs, active=0, regular=0, background=0, timer;
  function refresh(at) {
    while(starts.length && starts[0]<=at-windowMs) starts.shift();
  }
  // Never borrow the two protected slots or the minute reserve for browsing.
  // Leave one lower-priority minute credit for a pending wish check.
  function delay(lane,at) {
    const cap=lane==='booking' ? limit : limit-reserve-(lane==='background'?0:1);
    return Math.max(0,pausedUntil-at,starts.length<cap ? 0 : starts[starts.length-cap]+windowMs-at);
  }
  function available(lane) {
    return active<6 && (lane==='booking' || regular<4) && (lane!=='background' || !background);
  }
  function snapshot() {
    refresh(now());
    return {...stats,lanes:{...stats.lanes},active,waiting:pending.length,used:starts.length,
      limit,reserve,pausedMs:Math.ceil(Math.max(0,pausedUntil-now()))};
  }
  function pause(seconds) {
    if (!Number.isInteger(seconds) || seconds<1 || seconds>86400) throw Error('invalid_provider_pause');
    pausedUntil=Math.max(pausedUntil,now()+seconds*1000);
    stats.paused++;
    pump();
  }
  function observe(response) {
    const seconds=pauseSeconds(response);
    if(seconds) pause(seconds);
    return seconds;
  }
  function take(i) {
    const [item]=pending.splice(i,1);
    item.signal?.removeEventListener('abort',item.cancel);
    return item;
  }
  async function start(item,at) {
    const {lane,signal,task,resolve,reject}=item;
    const waited=at-item.since;
    stats.waitMs+=Math.ceil(waited);
    stats.longestWaitMs=Math.max(stats.longestWaitMs,Math.ceil(waited));
    stats.started++; stats.lanes[lane]++;
    starts.push(at); active++;
    if(lane!=='booking') regular++;
    if(lane==='background') background++;
    stats.peak=Math.max(stats.peak,active);
    const timeout=AbortSignal.timeout(Math.max(1,Math.ceil(totalMs-waited)));
    const timed=signal ? AbortSignal.any([timeout,signal]) : timeout;
    try {
      timed.throwIfAborted();
      const value=await task(timed);
      timed.throwIfAborted();
      if(now()-item.since>=totalMs) throw busy();
      resolve(value);
    } catch (e) {
      stats.failed++;reject(e);
    } finally {
      active--;
      if(lane!=='booking') regular--;
      if(lane==='background') background--;
      pump();
    }
  }
  function pump() {
    clearTimeout(timer);
    let at=now();
    refresh(at);
    while(pending.length) {
      let next=-1, rank=Infinity, wake=Infinity;
      for(let i=0;i<pending.length;i++) {
        const {lane,since,signal}=pending[i];
        const left=waitMs-(at-since), gap=delay(lane,at);
        if(signal?.aborted || left<=0 || gap>=left) {
          stats.rejected++;
          take(i--).reject(signal?.reason??busy(gap));
          continue;
        }
        wake=Math.min(wake,left);
        if(gap) { wake=Math.min(wake,gap);continue; }
        if(!available(lane)) continue;
        // Age non-critical work into FIFO after a short search preference.
        const priority=lane!=='booking' && at-since>=750 ? 1 : lanes.indexOf(lane);
        if(priority<rank) {next=i;rank=priority;}
      }
      if(next<0) {
        if(pending.length) timer=setTimeout(pump,Math.max(1,Math.ceil(wake)));
        return;
      }
      void start(take(next),at);
      at=now();
    }
  }
  async function run(lane,task,{signal}={}) {
    if(!lanes.includes(lane) || typeof task!=='function') throw Error('invalid_provider_job');
    signal?.throwIfAborted();
    const critical=lane==='booking';
    if(pending.filter(x=>(x.lane==='booking')===critical).length >= (critical?8:32) ||
        (lane==='background' && pending.filter(x=>x.lane===lane).length>=4)) {
      stats.rejected++;
      throw busy();
    }
    return new Promise((resolve,reject)=>{
      const cancel=signal ? ()=>pump() : undefined;
      pending.push({lane,task,signal,resolve,reject,cancel,since:now()});
      signal?.addEventListener('abort',cancel,{once:true});
      pump();
      stats.peakWaiting=Math.max(stats.peakWaiting,pending.length);
    });
  }
  return {run,snapshot,observe,pause};
}

// One local connection per job. Only a fixed priority word and, if applicable,
// an integer cooldown cross the process boundary. Never send provider data.
function brokerClient(path) {
  if(!path.startsWith('/') || Buffer.byteLength(path)>100) throw Error('invalid_provider_socket');
  const current=new AsyncLocalStorage();
  const stats={started:0,rejected:0,active:0,failed:0,waiting:0,paused:0};
  function observe(response) {
    const seconds=pauseSeconds(response);
    if(seconds) {
      stats.paused++;
      current.getStore()?.write('pause '+seconds+'\n');
    }
    return seconds;
  }
  async function run(lane,task,{signal}={}) {
    if(!lanes.includes(lane) || typeof task!=='function') throw Error('invalid_provider_job');
    signal?.throwIfAborted();
    if(stats.waiting>=48){stats.rejected++;throw busy();}
    const closed=new AbortController();
    const signals=[closed.signal,AbortSignal.timeout(deadlineMs)];
    if(signal) signals.push(signal);
    const timed=AbortSignal.any(signals);
    const socket=net.connect({path});
    const abort=()=>closed.abort(busy());
    socket.on('error',abort).on('close',abort);
    let entered=false, completed=false;
    stats.waiting++;
    try {
      await new Promise((resolve,reject)=>{
        const timeout=setTimeout(()=>finish(busy()),maxWaitMs+100);
        const stop=()=>finish(timed.reason);
        function finish(error) {
          clearTimeout(timeout);
          timed.removeEventListener('abort',stop);
          socket.off('data',read);
          if(error) reject(error); else resolve();
        }
        let reply='';
        function read(data) {
          reply+=data.toString('ascii');
          if(reply.length>24) return finish(busy());
          if(!reply.endsWith('\n')) return;
          const denied=/^busy (\d{1,5})\n$/.exec(reply);
          finish(reply==='go\n' ? null : busy(denied ? Number(denied[1])*1000 : 1000));
        }
        timed.addEventListener('abort',stop,{once:true});
        socket.on('data',read).once('end',abort);
        socket.once('connect',()=>socket.write(lane+'\n'));
      });
      timed.throwIfAborted();
      entered=true;stats.waiting--;stats.active++;stats.started++;
      const value=await current.run(socket,task,timed);
      timed.throwIfAborted();
      completed=true;
      return value;
    } catch(e) {
      if(entered) stats.failed++; else stats.rejected++;
      throw e;
    } finally {
      if(entered) {stats.active--;socket.end(completed?'done\n':'failed\n');}
      else {stats.waiting--;socket.destroy();}
    }
  }
  return {run,observe,snapshot:()=>({...stats})};
}

export function providerBudget(env) {
  const path=env.SMOOBU_BUDGET_SOCKET;
  if(!instances.has(env)){
    if(path!==undefined && !path) throw Error('invalid_provider_socket');
    const budget=path ? brokerClient(path) :
      createProviderBudget({limit:Number(env.SMOOBU_REQUESTS_PER_MINUTE??60)});
    instances.set(env,{path,budget});
  }
  const instance=instances.get(env);
  if(instance.path!==path) throw Error('provider_budget_config_changed');
  return instance.budget;
}

// The service entry points never start independent live minute windows.
export function requireSharedBudget(env) {
  if(!env.SMOOBU_BUDGET_SOCKET) throw Error('shared_provider_budget_required');
  return providerBudget(env);
}
