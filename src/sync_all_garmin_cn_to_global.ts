import { syncAllGarminCN2GarminGlobal } from './utils/garmin_cn';
import { DIRECTION_LABEL, runWithNotify } from './utils/sync_notify';

runWithNotify({ label: DIRECTION_LABEL.CN2GLOBAL, action: '全量同步', scope: 'CN2GLOBAL' }, syncAllGarminCN2GarminGlobal);
