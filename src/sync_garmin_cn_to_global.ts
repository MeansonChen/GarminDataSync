import { syncGarminCN2GarminGlobal } from './utils/garmin_cn';
import { DIRECTION_LABEL, runWithNotify } from './utils/sync_notify';

runWithNotify({ label: DIRECTION_LABEL.CN2GLOBAL, action: '同步', scope: 'CN2GLOBAL' }, syncGarminCN2GarminGlobal);
