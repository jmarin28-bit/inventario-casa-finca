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
  apiKey: 'AIzaSyBJ8DoBLoZUDEJQ5NdMqO20ALaRzPbMMzE',
  authDomain: 'inventario-casa-finca.firebaseapp.com',
  projectId: 'inventario-casa-finca',
  storageBucket: 'inventario-casa-finca.firebasestorage.app',
  messagingSenderId: '278685933174',
  appId: '1:278685933174:web:a3f02b87bfb74a2304c957',
  measurementId: 'G-GZXM44FG2K'
};

export function isFirebaseConfigured() {
  const { apiKey, projectId } = firebaseConfig;
  if (!apiKey || !projectId) return false;
  if (apiKey.startsWith('TU_') || projectId.startsWith('TU_')) return false;
  return true;
}
