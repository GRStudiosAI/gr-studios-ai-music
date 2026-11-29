import { config } from '../core/config.js';
let user=null, modules=null, pending=null, initialized=false;
export const authEvents=new EventTarget();
export const currentUser=()=>user;
export async function firebase() {
  if(pending)return pending;
  pending=(async()=>{
    const c=config.firebase;
    if(!c?.apiKey||!c.projectId)throw new Error('Existing Firebase public browser configuration is required.');
    if(!/^\d+\.\d+\.\d+$/.test(config.firebaseSdkVersion))throw new Error('Invalid Firebase SDK version.');
    const base='https://www.gstatic.com/firebasejs/'+config.firebaseSdkVersion+'/';
    const [app,a,f]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-firestore.js')]);
    const instance=app.initializeApp({apiKey:c.apiKey,projectId:c.projectId,authDomain:c.authDomain||c.projectId+'.firebaseapp.com'});
    modules={a,f,auth:a.getAuth(instance),db:c.databaseId?f.getFirestore(instance,c.databaseId):f.getFirestore(instance)};
    a.onIdTokenChanged(modules.auth, next=>{user=next;initialized=true;authEvents.dispatchEvent(new Event('change'));});
    await modules.auth.authStateReady(); user=modules.auth.currentUser; initialized=true; return modules;
  })().catch(error=>{pending=null;throw error;});return pending;
}
export async function initAuth(){try{await firebase();}catch{initialized=true;authEvents.dispatchEvent(new Event('unavailable'));}}
export const authReady=()=>initialized;
export async function google(){const {a,auth}=await firebase();return a.signInWithPopup(auth,new a.GoogleAuthProvider());}
export async function emailLogin(email,password){const {a,auth}=await firebase();return a.signInWithEmailAndPassword(auth,email,password);}
export async function register(email,password,displayName){const {a,auth,f,db}=await firebase();const result=await a.createUserWithEmailAndPassword(auth,email,password);await a.updateProfile(result.user,{displayName});await f.setDoc(f.doc(db,'users',result.user.uid),{displayName,email,createdAt:f.serverTimestamp()},{merge:true});await a.sendEmailVerification(result.user);return result;}
export async function resetPassword(email){const {a,auth}=await firebase();return a.sendPasswordResetEmail(auth,email);}
export async function verifyEmail(){const {a}=await firebase();return a.sendEmailVerification(user);}
export async function logout(){const {a,auth}=await firebase();await a.signOut(auth);}
export async function completeCallback(data){const {a,auth}=await firebase();if(data.customToken)return a.signInWithCustomToken(auth,data.customToken);if(data.idToken)return a.signInWithCredential(auth,a.GoogleAuthProvider.credential(data.idToken));throw new Error('Missing authentication response.');}
export async function claims(){return user?(await user.getIdTokenResult()).claims:{};}
