import { useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { sendEmailVerification, sendPasswordResetEmail } from 'firebase/auth';
import { useAuth } from '../contexts/AuthContext';
import { auth, db } from '../lib/firebase';
import { Link } from 'react-router-dom';
export default function AccountSettings(){
 const {user,isAdmin,isArtistPro,isArtistVip,isPaidSubscriber,logout}=useAuth();
 const [settings,setSettings]=useState<Record<string,any>>({}),[error,setError]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{setSettings({});if(!user)return;return onSnapshot(doc(db,'users',user.uid,'preferences','account'),d=>setSettings(d.data()||{}),e=>setError(e.message));},[user?.uid]);
 async function save(key:string,value:any){if(!user)return;try{await setDoc(doc(db,'users',user.uid,'preferences','account'),{[key]:value,updatedAt:serverTimestamp()},{merge:true});setNotice('Settings saved and synced.')}catch(e){setError((e as Error).message)}}
 if(!user)return <main className="pt-24 p-8 text-white">Sign in to manage your settings.</main>;
 return <main className="pt-20 p-5 max-w-3xl mx-auto text-white space-y-6"><h1 className="text-2xl font-bold">Settings</h1>
  {error&&<p role="alert" className="text-red-300">{error}</p>}{notice&&<p role="status" className="text-cyan-300">{notice}</p>}
  <section className="bg-slate-900 rounded-xl p-5 space-y-3"><h2 className="font-semibold">Your account</h2><p>{user.email}</p><p>{isAdmin?'Founder':isArtistVip?'Artist VIP':isArtistPro?'Artist Pro':isPaidSubscriber?'Premium':'Free account'}</p>
   <Link to="/watch" className="block text-cyan-300">Connect your Music watch</Link>
   <Link to="/profile" className="block text-cyan-300">View or edit your profile</Link>{!isAdmin&&<Link to="/membership" className="block text-cyan-300">Manage subscription</Link>}
   {!user.emailVerified&&<button onClick={()=>void sendEmailVerification(user).then(()=>setNotice('Verification email sent.')).catch(e=>setError(e.message))}>Send verification email</button>}
   <button className="block text-cyan-300" onClick={()=>{if(user.email)void sendPasswordResetEmail(auth,user.email).then(()=>setNotice('Password reset email sent.')).catch(e=>setError(e.message))}}>Reset password</button>
  </section>
  <section className="bg-slate-900 rounded-xl p-5 space-y-4"><h2 className="font-semibold">Shared preferences</h2>
   {['socialNotifications','pushNotifications','releaseNotifications','patchNotifications'].map(key=><label key={key} className="flex gap-3"><input type="checkbox" checked={settings[key]!==false} onChange={e=>void save(key,e.target.checked)}/>{{socialNotifications:'Social activity',pushNotifications:'Push notifications',releaseNotifications:'New uploads',patchNotifications:'Patch notices',autoplay:'Autoplay'}[key]}</label>)}

  </section>
  <section className="bg-slate-900 rounded-xl p-5 space-y-3"><h2 className="font-semibold">Help</h2><Link className="text-cyan-300" to="/support">Support tickets and bug reports</Link></section>
  <button className="bg-slate-800 rounded px-5 py-3" onClick={()=>void logout()}>Sign out</button>
 </main>;
}
