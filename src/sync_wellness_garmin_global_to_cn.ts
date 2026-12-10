import { getGaminCNClient } from './utils/garmin_cn';
import { getGaminGlobalClient } from './utils/garmin_global';
import { syncGarminWellnessRecentDays } from './utils/garmin_wellness';
import { DIRECTION_LABEL, runWithNotify } from './utils/sync_notify';

runWithNotify({ label: DIRECTION_LABEL.GLOBAL2CN, action: 'Wellness 同步', scope: 'GLOBAL2CN_WELLNESS' }, async () => {
    const clientCN = await getGaminCNClient();
    const clientGlobal = await getGaminGlobalClient();
    if (!clientCN || !clientGlobal) {
        throw new Error('佳明登录失败，无法开始同步');
    }
    await syncGarminWellnessRecentDays(clientGlobal, clientCN, undefined, true);
});
