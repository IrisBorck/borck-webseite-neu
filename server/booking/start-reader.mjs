import {requireSharedBudget} from '../provider-budget.mjs';
import {offerReader} from './stage-reader.mjs';
if(!process.env.SMOOBU_API_KEY||!process.env.SMOOBU_API_SECRET||
 !/^[1-9]\d*$/.test(process.env.SMOOBU_CUSTOMER_ID||'')||
 !['major','minor'].includes(process.env.SMOOBU_PRICE_UNIT))throw Error('Missing reader configuration');
if(process.env.LISTEN_PID!==String(process.pid)||process.env.LISTEN_FDS!=='1')throw Error('Systemd socket required');
requireSharedBudget(process.env);
offerReader(process.env).listen({fd:3});
