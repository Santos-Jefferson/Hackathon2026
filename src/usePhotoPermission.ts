// usePhotoPermission: a tiny cross-platform photo-library permission flow.
// iOS uses camera-roll's built-in helpers; Android uses PermissionsAndroid.
// "limited" (iOS 14+ partial access) counts as usable.

import { useCallback, useState } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import {
  iosReadGalleryPermission,
  iosRequestReadWriteGalleryPermission,
} from '@react-native-camera-roll/camera-roll';

export type PermissionState =
  | 'unknown'
  | 'granted'
  | 'limited'
  | 'denied'
  | 'blocked';

async function requestAndroid(): Promise<PermissionState> {
  // READ_MEDIA_IMAGES on Android 13+, READ_EXTERNAL_STORAGE below that.
  // On Android, Platform.Version is the numeric API level.
  const apiLevel = Number(Platform.Version);
  const permission =
    apiLevel >= 33
      ? PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES
      : PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;
  const result = await PermissionsAndroid.request(permission);
  if (result === PermissionsAndroid.RESULTS.GRANTED) return 'granted';
  if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) return 'blocked';
  return 'denied';
}

async function requestIOS(): Promise<PermissionState> {
  const existing = await iosReadGalleryPermission('readWrite');
  const status =
    existing === 'not-determined'
      ? await iosRequestReadWriteGalleryPermission()
      : existing;
  switch (status) {
    case 'granted':
      return 'granted';
    case 'limited':
      return 'limited';
    case 'blocked':
      return 'blocked';
    default:
      return 'denied';
  }
}

export function usePhotoPermission() {
  const [status, setStatus] = useState<PermissionState>('unknown');

  const request = useCallback(async () => {
    const next =
      Platform.OS === 'android' ? await requestAndroid() : await requestIOS();
    setStatus(next);
    return next;
  }, []);

  const hasAccess = status === 'granted' || status === 'limited';
  return { status, hasAccess, request };
}
