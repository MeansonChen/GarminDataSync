import { syncAllGarminCN2GarminGlobal } from './utils/garmin_cn';
import { runWithNotify } from './utils/sync_notify';

runWithNotify({ label: 'Garmin CN -> Garmin Global', action: '全量同步', scope: 'CN2GLOBAL' }, syncAllGarminCN2GarminGlobal);
