import * as ImagePicker from 'expo-image-picker'
import { Camera } from 'expo-camera'

export type CapturedImage = { localUri: string; ext: 'jpg' | 'png' }

export interface DocumentScanner {
  requestPermission(): Promise<boolean>
  checkPermission(): Promise<'granted' | 'denied' | 'unknown'>
  pickFromLibrary(): Promise<CapturedImage[]>
}

function extFromUri(uri: string): 'jpg' | 'png' {
  return uri.toLowerCase().endsWith('.png') ? 'png' : 'jpg'
}

// V1 implementation: plain camera + library. The VisionKit (iOS) / ML Kit
// (Android) edge-detection adapter replaces this behind the same interface
// once a dev build + device testing exist (decisions.md #15).
export const scanner: DocumentScanner = {
  async requestPermission() {
    const { status } = await Camera.requestCameraPermissionsAsync()
    return status === 'granted'
  },
  async checkPermission() {
    const { status, canAskAgain } = await Camera.getCameraPermissionsAsync()
    if (status === 'granted') return 'granted'
    if (status === 'denied' && !canAskAgain) return 'denied'
    return 'unknown'
  },
  async pickFromLibrary() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.8,
    })
    if (res.canceled) return []
    return res.assets.map((a) => ({ localUri: a.uri, ext: extFromUri(a.uri) }))
  },
}
