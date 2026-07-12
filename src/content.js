const GMAIL_THEMES = {
  dark: 'basicblack',
  light: 'basicwhite'
};
const extensionApi = globalThis.browser ?? globalThis.chrome;

const THEME_MARKER_CLASS = 'bof';
const ELEMENT_WAIT_TIMEOUT = 10000;
const THEME_CHANGE_TIMEOUT = 15000;
const SWITCHING_ATTRIBUTE = 'data-gmail-theme-switching';

let themeChange = Promise.resolve();
let pendingTheme = null;
let enabled = true;
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');

function isVisible(element) {
  const style = window.getComputedStyle(element);
  return style.display !== 'none' && style.visibility !== 'hidden' && element.getClientRects().length > 0;
}

function readLoadedTheme() {
  if (!document.documentElement) {
    return null;
  }

  const marker = document.createElement('span');
  marker.className = THEME_MARKER_CLASS;
  marker.hidden = true;
  document.documentElement.appendChild(marker);

  const theme = window.getComputedStyle(marker).content.replace(/^['"]|['"]$/g, '');
  marker.remove();

  return Object.values(GMAIL_THEMES).includes(theme) ? theme : null;
}

function waitFor(check, timeout, description) {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now();

    function poll() {
      const result = check();
      if (result) {
        resolve(result);
      } else if (Date.now() - startedAt >= timeout) {
        reject(new Error(`Timed out waiting for ${description}`));
      } else {
        window.setTimeout(poll, 100);
      }
    }

    poll();
  });
}

function findButtonByText(root, labels) {
  return Array.from(root.querySelectorAll('button, [role="button"]')).find(element => {
    const text = element.textContent.trim().replace(/\s+/g, ' ');
    return isVisible(element) && labels.some(label => label.test(text));
  });
}

function findViewAllThemesButton() {
  const defaultThemeTile = document.querySelector(
    '[data-theme-id="basicwhite"][data-is-custom-theme="false"]'
  );
  let themeSection = defaultThemeTile?.parentElement;

  for (let depth = 0; themeSection && depth < 3; depth += 1) {
    const button = Array.from(themeSection.querySelectorAll('button')).find(isVisible);
    if (button) {
      return button;
    }
    themeSection = themeSection.parentElement;
  }

  const accessibleButton = document.querySelector(
    'button[aria-label="View all"], button[aria-label="Alle ansehen"]'
  );
  return accessibleButton && isVisible(accessibleButton)
    ? accessibleButton
    : findButtonByText(document, [/^View all$/i, /^Alle ansehen$/i]);
}

function findSettingsButton() {
  const directMatch = document.querySelector(
    '[data-tooltip="Settings"] > [role="button"], [role="button"][aria-label="Settings"]'
  );
  if (directMatch && isVisible(directMatch)) {
    return directMatch;
  }

  const labels = [/^Settings\b/i, /^Einstellungen\b/i];
  return Array.from(document.querySelectorAll('button, a[role="button"], [role="button"]')).find(element => {
    if (!isVisible(element)) {
      return false;
    }

    const accessibleLabels = [
      element.getAttribute('aria-label'),
      element.getAttribute('data-tooltip'),
      element.getAttribute('title')
    ].filter(Boolean);
    return accessibleLabels.some(value => labels.some(label => label.test(value.trim())));
  });
}

function clickThemeTile(image) {
  const tile = image.closest('[role="radio"], [role="option"], button, [role="button"], [tabindex]');
  if (!tile) {
    throw new Error('Could not identify the Gmail theme tile');
  }
  tile.click();
}

async function switchGmailTheme(targetTheme) {
  const loadedTheme = await waitFor(
    () => readLoadedTheme(),
    THEME_CHANGE_TIMEOUT,
    'Gmail theme styles'
  );

  if (loadedTheme === targetTheme) {
    return;
  }

  const previousFocus = document.activeElement;
  const settingsButton = await waitFor(
    () => findSettingsButton(),
    ELEMENT_WAIT_TIMEOUT,
    'Gmail Settings button'
  );
  const wasSettingsOpen = settingsButton.getAttribute('aria-expanded') === 'true';
  document.documentElement.setAttribute(SWITCHING_ATTRIBUTE, '');
  if (!wasSettingsOpen) {
    settingsButton.click();
  }

  try {
    if (targetTheme === GMAIL_THEMES.light) {
      const defaultThemeTile = await waitFor(
        () => Array.from(document.querySelectorAll(
          '[data-theme-id="basicwhite"][data-is-custom-theme="false"]'
        )).find(isVisible),
        ELEMENT_WAIT_TIMEOUT,
        'Gmail Default theme tile'
      );
      clickThemeTile(defaultThemeTile);

      await waitFor(
        () => readLoadedTheme() === targetTheme,
        THEME_CHANGE_TIMEOUT,
        `Gmail to apply ${targetTheme}`
      );
      return;
    }

    const viewAllButton = await waitFor(
      () => findViewAllThemesButton(),
      ELEMENT_WAIT_TIMEOUT,
      'Gmail View all themes button'
    );
    viewAllButton.click();

    const themeImage = await waitFor(
      () => Array.from(document.querySelectorAll(
        `[data-theme-id="${targetTheme}"], img[src*="/themes/${targetTheme}/"]`
      )).find(isVisible),
      ELEMENT_WAIT_TIMEOUT,
      `${targetTheme} theme tile`
    );
    const dialog = themeImage.closest('[role="dialog"]') || document;
    clickThemeTile(themeImage);

    const saveButton = await waitFor(() => {
      const localizedButton = findButtonByText(dialog, [/^Save$/i, /^Speichern$/i]);
      if (localizedButton) {
        return localizedButton;
      }

      const buttons = Array.from(dialog.querySelectorAll('button, [role="button"]'))
        .filter(element => isVisible(element) && !element.hasAttribute('disabled'));
      return buttons.length >= 2 ? buttons.at(-1) : null;
    }, ELEMENT_WAIT_TIMEOUT, 'Gmail theme Save button');
    saveButton.click();

    await waitFor(
      () => readLoadedTheme() === targetTheme,
      THEME_CHANGE_TIMEOUT,
      `Gmail to apply ${targetTheme}`
    );
  } finally {
    if (!wasSettingsOpen && settingsButton.getAttribute('aria-expanded') === 'true') {
      settingsButton.click();
    }
    document.documentElement.removeAttribute(SWITCHING_ATTRIBUTE);
    if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
      previousFocus.focus({ preventScroll: true });
    }
  }
}

function applyTheme(isDark) {
  const targetTheme = isDark ? GMAIL_THEMES.dark : GMAIL_THEMES.light;
  if (pendingTheme === targetTheme) {
    return themeChange;
  }

  pendingTheme = targetTheme;
  themeChange = themeChange
    .then(() => switchGmailTheme(targetTheme))
    .catch(error => console.warn('Gmail Theme Switcher:', error.message))
    .finally(() => {
      if (pendingTheme === targetTheme) {
        pendingTheme = null;
      }
    });
  return themeChange;
}

function syncTheme() {
  if (enabled) {
    applyTheme(systemTheme.matches);
  }
}

systemTheme.addListener(syncTheme);

extensionApi.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.enabled) {
    enabled = changes.enabled.newValue !== false;
    syncTheme();
  }
});

extensionApi.storage.local.get('enabled').then(data => {
  enabled = data.enabled !== false;
  syncTheme();
});
