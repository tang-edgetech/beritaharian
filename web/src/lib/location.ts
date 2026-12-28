/* The reader's position, asked for only when it is needed and never put in a page address or kept. */

export interface Position {
  latitude: number;
  longitude: number;
}

/** Whether this site may already read the location: "granted" means asking shows no browser question. */
export async function locationPermission(): Promise<PermissionState> {
  try {
    return (await navigator.permissions.query({ name: "geolocation" })).state;
  } catch {
    return "prompt";
  }
}

/** Where the reader is, to about 100 metres; null when they said no or the device can't tell. The browser asks first if it has to. */
export function currentPosition(): Promise<Position | null> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: Number(coords.latitude.toFixed(3)), longitude: Number(coords.longitude.toFixed(3)) }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 },
    );
  });
}
