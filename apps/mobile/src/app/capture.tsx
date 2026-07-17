/**
 * /capture — Full-screen receipt capture screen.
 *
 * Reached via <CaptureFab /> on the Home screen (router.push('/capture')).
 * This is a focused screen — NO BottomNav. A back/close affordance (×) is
 * provided via router.back().
 *
 * ALL capture behavior preserved verbatim from the original index.tsx:
 *   - Permission state machine: unknown → priming card → request → granted | denied
 *   - drainQueue() on mount (cold-start offline recovery)
 *   - enqueueAndDrain() per capture (online upload + queue)
 *   - expo-camera CameraView + cameraRef.takePictureAsync
 *   - scanner.pickFromLibrary (gallery import)
 *   - Flash toggle (off ↔ on)
 *   - Thumbnail stack (last 3, count badge, upload status line)
 *   - router.push('/manual') for manual entry
 *
 * Controls restyled to IconButton / design-system tokens; no raw hex except
 * the camera background (#000 → theme.ink approximation via overlay).
 */

import { useRef, useState, useCallback, useEffect } from 'react'
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Platform,
  Image,
  ScrollView,
} from 'react-native'
import { useRouter } from 'expo-router'
import { CameraView } from 'expo-camera'
import type { FlashMode } from 'expo-camera'
import { theme } from '../lib/theme'
import { scanner } from '../lib/scanner'
import type { CapturedImage } from '../lib/scanner'
import { enqueueAndDrain, drainQueue } from '../lib/uploads'
import { IconButton } from '../components/ui/icon-button'

type PermissionState = 'unknown' | 'granted' | 'denied'

/** Upload status shown under the thumbnail stack. */
type UploadStatus =
  | { kind: 'idle' }
  | { kind: 'saving'; count: number }
  | { kind: 'waiting' }

export default function Capture() {
  const router = useRouter()
  const cameraRef = useRef<CameraView>(null)

  const [permissionState, setPermissionState] = useState<PermissionState>('unknown')
  const [flash, setFlash] = useState<FlashMode>('off')
  const [captures, setCaptures] = useState<CapturedImage[]>([])
  const [cameraReady, setCameraReady] = useState(false)
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>({ kind: 'idle' })

  // Drain on mount: picks up any items left over from a previous session.
  // (Network listener in uploads.ts handles regain; enqueueAndDrain handles
  //  new captures — this covers the "cold start with queued items" case.)
  useEffect(() => {
    drainQueue()
      .then(({ waiting }) => {
        if (waiting > 0) setUploadStatus({ kind: 'waiting' })
      })
      .catch(() => {})
  }, [])

  const onCaptured = useCallback(async (images: CapturedImage[]) => {
    // Keep thumbnails updating immediately
    setCaptures((prev) => [...prev, ...images])
    setUploadStatus({ kind: 'saving', count: images.length })
    try {
      await enqueueAndDrain(images)
      setUploadStatus({ kind: 'idle' })
    } catch {
      // enqueueAndDrain is resilient; failure means item stays in queue for retry
      setUploadStatus({ kind: 'waiting' })
    }
  }, [])

  const handleRequestPermission = useCallback(async () => {
    const granted = await scanner.requestPermission()
    setPermissionState(granted ? 'granted' : 'denied')
  }, [])

  const handleShutter = useCallback(async () => {
    if (!cameraRef.current || !cameraReady) return
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8 })
      onCaptured([{ localUri: photo.uri, ext: 'jpg' }])
    } catch {
      // Camera not ready or unavailable — silent fail; user can retry
    }
  }, [cameraReady, onCaptured])

  const handleLibrary = useCallback(async () => {
    const images = await scanner.pickFromLibrary()
    if (images.length > 0) onCaptured(images)
  }, [onCaptured])

  const toggleFlash = useCallback(() => {
    setFlash((f) => (f === 'off' ? 'on' : 'off'))
  }, [])

  useEffect(() => {
    const checkPerms = async () => {
      const result = await scanner.checkPermission()
      if (result !== 'unknown') {
        setPermissionState(result)
      }
    }
    checkPerms()
  }, [])

  // Permission priming card — no BottomNav (focused screen)
  if (permissionState === 'unknown') {
    return (
      <View style={styles.screen}>
        {/* Back affordance */}
        <Pressable
          style={styles.closeButton}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Text style={styles.closeGlyph}>✕</Text>
        </Pressable>
        <PrimingCard onContinue={handleRequestPermission} />
      </View>
    )
  }

  // Permission denied state — no BottomNav (focused screen)
  if (permissionState === 'denied') {
    return (
      <View style={styles.screen}>
        {/* Back affordance */}
        <Pressable
          style={styles.closeButton}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Text style={styles.closeGlyph}>✕</Text>
        </Pressable>
        <DeniedCard
          onLibrary={handleLibrary}
          onManual={() => router.push('/manual')}
        />
      </View>
    )
  }

  // Camera granted — full-bleed capture screen; NO BottomNav
  return (
    <View style={styles.fullScreen}>
      {/* Back / close affordance — top left */}
      <Pressable
        style={styles.closeFab}
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Close camera"
      >
        <Text style={styles.closeFabGlyph}>✕</Text>
      </Pressable>

      {/* "Type it in" pill — top right */}
      <Pressable
        style={styles.manualPill}
        onPress={() => router.push('/manual')}
        accessibilityRole="button"
        accessibilityLabel="Type it in"
      >
        <Text style={styles.manualPillText}>Type it in</Text>
      </Pressable>

      {/* Full-bleed camera */}
      {Platform.OS !== 'web' ? (
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          flash={flash}
          onCameraReady={() => setCameraReady(true)}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.webCameraPlaceholder]}>
          <Text style={styles.webPlaceholderText}>Camera preview (device only)</Text>
        </View>
      )}

      {/* Thumbnail stack — bottom left */}
      {captures.length > 0 && (
        <View style={styles.thumbnailStack}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.thumbnailScroll}>
            {captures.slice(-3).map((cap, i) => (
              <Image
                key={`${cap.localUri}-${i}`}
                source={{ uri: cap.localUri }}
                style={styles.thumbnail}
                accessibilityLabel={`Captured receipt ${i + 1}`}
              />
            ))}
          </ScrollView>
          {captures.length > 1 && (
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{captures.length}</Text>
            </View>
          )}
          {/* Upload status line — minimal, one line under the stack */}
          {uploadStatus.kind === 'saving' && (
            <Text style={styles.uploadStatus}>
              Saving {uploadStatus.count}…
            </Text>
          )}
          {uploadStatus.kind === 'waiting' && (
            <Text style={styles.uploadStatus}>Waiting for connection</Text>
          )}
        </View>
      )}

      {/* Controls row — restyled to IconButton + design-system tokens */}
      <View style={styles.controls}>
        {/* Library import */}
        <IconButton
          variant="white"
          icon="image"
          onPress={handleLibrary}
          accessibilityLabel="Import from library"
        />

        {/* Shutter: 72px lime-ring charcoal circle */}
        <Pressable
          style={styles.shutter}
          onPress={handleShutter}
          accessibilityRole="button"
          accessibilityLabel="Take photo"
        >
          <View style={styles.shutterInner} />
        </Pressable>

        {/* Flash toggle */}
        <IconButton
          variant={flash === 'off' ? 'white' : 'lime'}
          icon="zap"
          onPress={toggleFlash}
          accessibilityLabel={flash === 'off' ? 'Flash off, tap to enable' : 'Flash on, tap to disable'}
        />
      </View>
    </View>
  )
}

// ---------- Sub-components ----------

function PrimingCard({ onContinue }: { onContinue: () => void }) {
  return (
    <View style={styles.primingWrap}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Point, shoot, done</Text>
        <Text style={styles.cardBody}>
          Expense Tally needs the camera to capture receipts.
        </Text>
        <Pressable
          style={styles.pillButton}
          onPress={onContinue}
          accessibilityRole="button"
          accessibilityLabel="Continue"
        >
          <Text style={styles.pillButtonText}>Continue</Text>
        </Pressable>
      </View>
    </View>
  )
}

function DeniedCard({
  onLibrary,
  onManual,
}: {
  onLibrary: () => void
  onManual: () => void
}) {
  return (
    <View style={styles.primingWrap}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Camera access needed</Text>
        <Text style={styles.cardBody}>
          Camera permission was denied. Enable it in Settings, or add receipts another way.
        </Text>
        <Pressable
          style={styles.pillButton}
          onPress={onLibrary}
          accessibilityRole="button"
          accessibilityLabel="Import from library"
        >
          <Text style={styles.pillButtonText}>Import from library</Text>
        </Pressable>
        <Pressable
          style={[styles.pillButton, styles.pillButtonSecondary]}
          onPress={onManual}
          accessibilityRole="button"
          accessibilityLabel="Type it in"
        >
          <Text style={styles.pillButtonTextSecondary}>Type it in</Text>
        </Pressable>
      </View>
    </View>
  )
}

// ---------- Styles ----------

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.bg,
    paddingBottom: 40,
  },
  fullScreen: {
    flex: 1,
    // Camera background — closest token is theme.ink (#1A1A1A); genuine black
    // (#000) preferred for camera viewfinder legibility.
    backgroundColor: theme.ink,
  },

  // Back/close affordance for priming/denied states
  closeButton: {
    position: 'absolute',
    top: 56,
    left: 20,
    zIndex: 10,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeGlyph: {
    fontSize: 20,
    color: theme.ink,
    fontFamily: theme.font.medium,
  },

  // Close FAB for full-screen camera state
  closeFab: {
    position: 'absolute',
    top: 56,
    left: 20,
    zIndex: 10,
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: theme.blackA40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeFabGlyph: {
    fontSize: 18,
    color: theme.surface,
    fontFamily: theme.font.medium,
  },

  // Priming / denied
  primingWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.card,
    padding: 28,
  },
  cardTitle: {
    fontSize: 24,
    fontFamily: theme.font.medium,
    color: theme.ink,
    marginBottom: 12,
  },
  cardBody: {
    fontSize: 15,
    color: theme.muted,
    lineHeight: 22,
    marginBottom: 24,
    fontFamily: theme.font.regular,
  },
  pillButton: {
    backgroundColor: theme.pill,
    borderRadius: theme.radius.pill,
    paddingVertical: 16,
    alignItems: 'center',
    minHeight: 48,
    marginBottom: 12,
  },
  pillButtonText: {
    color: theme.surface,
    fontSize: 16,
    fontFamily: theme.font.medium,
  },
  pillButtonSecondary: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: theme.pill,
    marginBottom: 0,
  },
  pillButtonTextSecondary: {
    color: theme.ink,
    fontSize: 16,
    fontFamily: theme.font.medium,
  },

  // Web placeholder
  webCameraPlaceholder: {
    backgroundColor: theme.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webPlaceholderText: {
    color: theme.muted,
    fontSize: 14,
    fontFamily: theme.font.regular,
  },

  // "Type it in" pill
  manualPill: {
    position: 'absolute',
    top: 56,
    right: 20,
    zIndex: 10,
    backgroundColor: theme.blackA40,
    borderRadius: theme.radius.pill,
    paddingVertical: 10,
    paddingHorizontal: 18,
    minHeight: 48,
    justifyContent: 'center',
  },
  manualPillText: {
    color: theme.surface,
    fontSize: 14,
    fontFamily: theme.font.medium,
  },

  // Thumbnail stack
  thumbnailStack: {
    position: 'absolute',
    bottom: 128,
    left: 20,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  thumbnailScroll: {
    maxWidth: 160,
  },
  thumbnail: {
    width: 48,
    height: 64,
    borderRadius: 8,
    marginRight: 4,
    borderWidth: 2,
    borderColor: theme.accent,
  },
  countBadge: {
    position: 'absolute',
    top: -8,
    left: -8,
    backgroundColor: theme.accent,
    borderRadius: 999,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 11,
  },
  countBadgeText: {
    color: theme.ink,
    fontSize: 12,
    fontFamily: theme.font.bold,
  },

  // Upload status
  uploadStatus: {
    position: 'absolute',
    bottom: -20,
    left: 0,
    fontSize: 11,
    color: theme.darkCardMuted,
    fontFamily: theme.font.regular,
  },

  // Controls row
  controls: {
    position: 'absolute',
    bottom: 60,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 32,
  },

  // Shutter: 72px lime-ring charcoal circle
  shutter: {
    width: 72,
    height: 72,
    borderRadius: 999,
    backgroundColor: theme.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 56,
    height: 56,
    borderRadius: 999,
    backgroundColor: theme.pill,
  },
})
