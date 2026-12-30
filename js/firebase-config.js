/**
 * Configuración de Firebase (Plan gratuito Spark - Cloud Firestore).
 *
 * Reemplaza los valores con los de tu proyecto en Firebase Console:
 * Configuración del proyecto -> Tus apps -> App web -> firebaseConfig.
 *
 * Nota: Mientras estos valores sigan siendo los de ejemplo ("TU_..."),
 * la aplicación arrancará automáticamente en Modo Demo Local (localStorage)
 * para que puedas probar toda la interfaz sin errores.
 */
export const firebaseConfig = {
  apiKey: 'TU_API_KEY',
  authDomain: 'TU_PROYECTO.firebaseapp.com',
  projectId: 'TU_PROYECTO',
  storageBucket: 'TU_PROYECTO.firebasestorage.app',
  messagingSenderId: 'TU_MESSAGING_SENDER_ID',
  appId: 'TU_APP_ID'
};

export function isFirebaseConfigured() {
  const { apiKey, projectId } = firebaseConfig;
  if (!apiKey || !projectId) return false;
  if (apiKey.startsWith('TU_') || projectId.startsWith('TU_')) return false;
  return true;
}
