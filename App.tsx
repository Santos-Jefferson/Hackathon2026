// On-device Photo Intelligence — demo entry point.
//
// Flow: ask for photo-library permission -> load recent photos from the camera
// roll -> run the on-device pipeline (face detect + embed + cluster + labels +
// OCR) -> show grouped people. Nothing leaves the device.

import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CameraRoll } from '@react-native-camera-roll/camera-roll';

import PeopleTab from './src/PeopleTab';
import { usePhotoPermission } from './src/usePhotoPermission';
import { processPhotos, type PersonCluster, type PhotoInput } from './src/facePipeline';

/** How many recent photos to scan in the demo. Keep small for a snappy demo. */
const PHOTO_LIMIT = 40;

type Phase = 'idle' | 'scanning' | 'done' | 'error';

export default function App() {
  const { hasAccess, status, request } = usePhotoPermission();
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [people, setPeople] = useState<PersonCluster[]>([]);
  const [error, setError] = useState<string | null>(null);

  const scan = useCallback(async () => {
    setError(null);
    try {
      const granted = hasAccess || (await request()) !== 'denied';
      if (!granted) {
        setError('Photo access is required to scan your library.');
        return;
      }

      setPhase('scanning');
      setProgress({ done: 0, total: 0 });

      const page = await CameraRoll.getPhotos({
        first: PHOTO_LIMIT,
        assetType: 'Photos',
        include: ['imageSize', 'filename'],
      });
      const photos: PhotoInput[] = page.edges.map((e) => ({
        uri: e.node.image.uri,
        width: e.node.image.width,
        height: e.node.image.height,
        filename: e.node.image.filename,
      }));

      const result = await processPhotos(photos, {
        onProgress: (done, total) => setProgress({ done, total }),
      });
      setPeople(result.people);
      setPhase('done');
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : String(err));
      setPhase('error');
    }
  }, [hasAccess, request]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <Text style={styles.title}>People</Text>
        <Text style={styles.subtitle}>On-device · {PHOTO_LIMIT} recent photos</Text>
      </View>

      <View style={styles.body}>
        {phase === 'scanning' ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" />
            <Text style={styles.progress}>
              {progress.total > 0
                ? `Scanning ${progress.done}/${progress.total}…`
                : 'Loading photos…'}
            </Text>
          </View>
        ) : (
          <PeopleTab people={people} />
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>

      <TouchableOpacity
        style={[styles.button, phase === 'scanning' && styles.buttonDisabled]}
        onPress={scan}
        disabled={phase === 'scanning'}
        activeOpacity={0.85}
      >
        <Text style={styles.buttonText}>
          {phase === 'done' || phase === 'error'
            ? 'Rescan library'
            : status === 'blocked'
              ? 'Open Settings to grant access'
              : 'Scan library'}
        </Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  title: { fontSize: 30, fontWeight: '800', color: '#111' },
  subtitle: { fontSize: 13, color: '#888', marginTop: 2 },
  body: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  progress: { marginTop: 12, fontSize: 15, color: '#555' },
  error: { color: '#c0392b', textAlign: 'center', padding: 16 },
  button: {
    backgroundColor: '#111',
    margin: 16,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
