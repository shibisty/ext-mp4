/* Service worker: opens the viewer from the toolbar button, and the welcome screen after installation. */

export const viewerUrl = (query = ''): string => chrome.runtime.getURL('viewer.html' + query);

chrome.action.onClicked.addListener(() => {
  void chrome.tabs.create({ url: viewerUrl() });
});

chrome.runtime.onInstalled.addListener(({ reason }) => {
  // Only a fresh install shows the welcome (accessibility settings + tour), not updates.
  if (reason === chrome.runtime.OnInstalledReason.INSTALL) void chrome.tabs.create({ url: viewerUrl('?welcome') });
});
