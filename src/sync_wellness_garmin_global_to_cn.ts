import { getGaminCNClient } from './utils/garmin_cn';
import { getGaminGlobalClient } from './utils/garmin_global';
import { syncGarminWellnessRecentDays } from './utils/garmin_wellness';
import { runWithNotify } from './utils/sync_notify';

runWithNotify({ label: 'Garmin Global -> Garmin CN', action: 'Wellness 同步', scope: 'GLOBAL2CN_WELLNESS' }, async () => {
    const clientCN = await getGaminCNClient();
    const clientGlobal = await getGaminGlobalClient();
    if (!clientCN || !clientGlobal) {
        throw new Error('佳明登录失败，无法开始同步');
    }
    await syncGarminWellnessRecentDays(clientGlobal, clientCN, undefined, true);
});
