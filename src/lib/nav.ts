import { router, type Href } from 'expo-router';

/**
 * Closes the current screen. In a browser a form can be opened directly (a
 * refresh, a pasted link), with nothing to go back to: then go to `fallback`.
 */
export function goBack(fallback: Href = '/'): void {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
