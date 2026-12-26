import { Router } from 'express';
import { route } from '../../lib/route.js';
import { Settings, updateSettingsBody } from './settings.schema.js';
import { getSettings, updateSettings } from './settings.service.js';

export const settingsRouter = Router();
const tag = 'Settings';

route(settingsRouter, { method: 'get', path: '/settings', tag, summary: 'Read preferences', response: Settings }, ({ auth }) =>
  getSettings(auth.userId),
);

route(
  settingsRouter,
  {
    method: 'patch',
    path: '/settings',
    tag,
    summary: 'Change preferences',
    description: 'Changing the currency changes how amounts are shown. It does not convert them.',
    body: updateSettingsBody,
    response: Settings,
  },
  ({ auth, body }) => updateSettings(auth.userId, body),
);
