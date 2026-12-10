import { getGaminCNClient } from './utils/garmin_cn';
import { getGaminGlobalClient } from './utils/garmin_global';
import { syncGarminWellnessRecentDays } from './utils/garmin_wellness';
import { DIRECTION_LABEL, runWithNotify } from './utils/sync_notify';

runWithNotify({ label: DIRECTION_LABEL.CN2GLOBAL, action: 'Wellness 同步', scope: 'CN2GLOBAL_WELLNESS' }, async () => {
    const clientCN = await getGaminCNClient();
    const clientGlobal = await getGaminGlobalClient();
    if (!clientCN || !clientGlobal) {
        throw new Error('佳明登录失败，无法开始同步');
    }
    await syncGarminWellnessRecentDays(clientCN, clientGlobal, undefined, true);
});
