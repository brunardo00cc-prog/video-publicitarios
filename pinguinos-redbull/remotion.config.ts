import {Config} from '@remotion/cli/config';
import fs from 'fs';
// En la nube usamos el Chromium preinstalado; en tu PC Remotion baja el suyo.
const CLOUD = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
if (fs.existsSync(CLOUD)) Config.setBrowserExecutable(CLOUD);
