import { Alert, Platform, Share } from 'react-native';

/**
 * Shares a text summary through the phone's share sheet (Messenger, SMS,
 * Viber…). In a desktop browser without a share sheet, it copies the text.
 */
export async function shareText(text: string): Promise<void> {
  if (Platform.OS === 'web') {
    const nav = typeof navigator !== 'undefined' ? navigator : undefined;
    if (nav?.share) {
      try {
        await nav.share({ text });
        return;
      } catch {
        // Cancelled or blocked: fall back to copying.
      }
    }
    try {
      await nav?.clipboard?.writeText(text);
      window.alert('Copied! Paste it into Messenger, SMS or Viber.');
    } catch {
      window.prompt('Copy this text:', text);
    }
    return;
  }
  try {
    await Share.share({ message: text });
  } catch (e) {
    Alert.alert('Could not share', String(e));
  }
}
