import { useRef, useState, useCallback } from 'react';
import { CameraView, useCameraPermissions } from 'expo-camera';
import type { CameraCapturedPicture } from 'expo-camera';
import { informer } from '../services/dialogue';

export type CameraState = 'idle' | 'active' | 'captured';

export function useCamera() {
  const cameraRef = useRef<CameraView | null>(null);
  const enCours = useRef(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraState, setCameraState] = useState<CameraState>('idle');
  const [capturedPhoto, setCapturedPhoto] = useState<CameraCapturedPicture | null>(null);

  const openCamera = useCallback(async () => {
    const accordee =
      permission?.granted || (await requestPermission().catch(() => null))?.granted;
    if (!accordee) {
      informer(
        'Caméra indisponible',
        "Autorisez l'accès à la caméra dans les réglages, ou choisissez une photo existante."
      );
      return;
    }
    setCapturedPhoto(null);
    setCameraState('active');
  }, [permission, requestPermission]);

  const closeCamera = useCallback(() => {
    setCameraState('idle');
    setCapturedPhoto(null);
  }, []);

  const takePicture = useCallback(async () => {
    if (!cameraRef.current || enCours.current) return;
    enCours.current = true;
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8 });
      if (photo) {
        setCapturedPhoto(photo);
        setCameraState('captured');
      }
    } catch {
      informer('Photo ratée', "La photo n'a pas pu être prise. Réessayez.");
    } finally {
      enCours.current = false;
    }
  }, []);

  const retake = useCallback(() => {
    setCapturedPhoto(null);
    setCameraState('active');
  }, []);

  return { cameraRef, cameraState, capturedPhoto, openCamera, closeCamera, takePicture, retake };
}
