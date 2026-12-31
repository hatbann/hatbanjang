// Firebase 로그인과 저장. 기록은 users/{내 uid}/ 아래에만 둡니다.
import {initializeApp} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {getAuth, onAuthStateChanged, signInWithPopup, signOut, GoogleAuthProvider, connectAuthEmulator} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator, collection, doc, onSnapshot, setDoc, deleteDoc} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';
import {firebaseConfig} from './config.js';

// 개발용: localhost에서 ?emulator를 붙이면 Firebase 에뮬레이터에 연결
const emulator = location.hostname === 'localhost' && new URLSearchParams(location.search).has('emulator');
const config = emulator ? {apiKey: 'demo', projectId: 'demo-hatbanjang', authDomain: 'localhost'} : firebaseConfig;
export const configured = Boolean(config.apiKey && config.projectId);

let auth, store;
if (configured) {
  const app = initializeApp(config);
  auth = getAuth(app);
  store = initializeFirestore(app, {localCache: persistentLocalCache({tabManager: persistentMultipleTabManager()})});
  if (emulator) {
    connectAuthEmulator(auth, 'http://localhost:9099', {disableWarnings: true});
    connectFirestoreEmulator(store, 'localhost', 8080);
  }
}

const userStore = uid => ({
  collection: name => ({
    onSnapshot: (next, error) => onSnapshot(collection(store, 'users', uid, name), {includeMetadataChanges: true}, next, error),
  }),
  doc: path => {
    const ref = doc(store, 'users', uid, ...path.split('/'));
    // 오프라인이면 서버 응답이 오지 않으므로 기다리지 않음. Firestore가 기기에 보관했다가 연결되면 보냄.
    const sent = write => Promise.race([write, new Promise(done => setTimeout(done, 8000))]);
    return {set: data => sent(setDoc(ref, data)), delete: () => sent(deleteDoc(ref))};
  },
});

export function connect({onUser, onSignedOut}) {
  let uid;
  onAuthStateChanged(auth, user => {
    if (uid && user?.uid !== uid) return location.reload(); // 로그아웃하면 화면에 남은 기록을 비움
    if (user && !uid) { uid = user.uid; onUser(userStore(uid)); }
    if (!user) onSignedOut();
  });
}
export const signIn = () => signInWithPopup(auth, new GoogleAuthProvider());
export const logOut = () => signOut(auth);
