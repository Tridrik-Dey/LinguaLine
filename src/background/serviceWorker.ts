const DEFAULT_SETTINGS = {
  overlayEnabled: true
} as const;

async function readSettings() {
  return await new Promise<typeof DEFAULT_SETTINGS>((resolve) => {
    chrome.storage.local.get(DEFAULT_SETTINGS, (items) => resolve(items as typeof DEFAULT_SETTINGS));
  });
}

async function writeSettings(settings: Partial<typeof DEFAULT_SETTINGS>) {
  await new Promise<void>((resolve) => {
    chrome.storage.local.set(settings, () => resolve());
  });
}

chrome.runtime.onInstalled.addListener(async () => {
  const current = await readSettings();
  if (typeof current.overlayEnabled !== "boolean") {
    await writeSettings(DEFAULT_SETTINGS);
  }
});

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) {
    return;
  }

  const current = await readSettings();
  const next = !current.overlayEnabled;
  await writeSettings({ overlayEnabled: next });

  chrome.tabs.sendMessage(tab.id, {
    type: "lingualine-toggle-overlay",
    enabled: next
  }, () => chrome.runtime.lastError);
});

const translationCache = new Map<string, string>();

async function fetchTranslation(text: string) {
  const cached = translationCache.get(text);
  if (cached) {
    return cached;
  }

  try {
    const endpoint = new URL("https://api.mymemory.translated.net/get");
    endpoint.searchParams.set("q", text);
    endpoint.searchParams.set("langpair", "it|en");
    const response = await fetch(endpoint.toString(), {
      method: "GET",
      headers: {
        "Accept": "application/json"
      }
    });

    if (!response.ok) {
      throw new Error(`Translation API responded ${response.status}`);
    }

    const payload = await response.json() as {
      responseData?: { translatedText?: string };
      responseStatus?: string;
      matches?: Array<{ translation?: string; quality?: string | number }>
    };

    const translated = payload.responseData?.translatedText;
    if (translated && translated.toLowerCase() !== text.toLowerCase()) {
      if (translated) {
        translationCache.set(text, translated);
        return translated;
      }
    }

    const fallbackMatch = payload.matches?.find((match) => {
      if (!match.translation) {
        return false;
      }
      return match.translation.toLowerCase() !== text.toLowerCase();
    });

    if (fallbackMatch?.translation) {
      translationCache.set(text, fallbackMatch.translation);
      return fallbackMatch.translation;
    }
  } catch (error) {
    console.error("LinguaLine translation fetch failed", error);
  }

  return "";
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "lingualine-translate" && typeof message.text === "string") {
    fetchTranslation(message.text).then((translation) => {
      const hasValue = Boolean(translation && translation.trim());
      sendResponse({
        text: translation,
        status: hasValue ? "ok" : "error",
        error: hasValue ? undefined : "no-translation"
      });
    }).catch((error) => {
      console.error("LinguaLine translation error", error);
      sendResponse({
        text: "",
        status: "error",
        error: "request-failed"
      });
    });
    return true;
  }
  return undefined;
});
