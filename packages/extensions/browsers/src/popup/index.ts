import { isEnabled, setEnabled } from '../settings/storage';
import { createLogger } from '../shared/logger';

const log = createLogger('popup');

const toggle = document.getElementById(
  'enabledToggle'
) as HTMLInputElement | null;
const status = document.getElementById('status');

const showStatus = (message: string): void => {
  if (status) {
    status.textContent = message;
  }
};

const main = async (): Promise<void> => {
  if (!toggle) {
    return;
  }
  toggle.checked = await isEnabled();
  toggle.addEventListener('change', () => {
    void setEnabled(toggle.checked).then(() => {
      log.info('enabled =', toggle.checked);
      showStatus(
        toggle.checked
          ? 'GitHub links open in new tabs; repo badges on.'
          : 'Disabled — links behave normally.'
      );
    });
  });
};

void main();
