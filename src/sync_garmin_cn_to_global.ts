import { syncGarminCN2GarminGlobal } from './utils/garmin_cn';
import { runWithNotify } from './utils/sync_notify';

runWithNotify({ label: 'Garmin CN -> Garmin Global', action: '同步', scope: 'CN2GLOBAL' }, syncGarminCN2GarminGlobal);
