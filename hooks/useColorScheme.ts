/**
 * The app always uses its dark design, whatever the phone's light/dark setting,
 * so it looks the same on every device. (app.config.js sets
 * userInterfaceStyle "dark" to match.)
 */
export function useColorScheme(): 'light' | 'dark' {
  return 'dark';
}
