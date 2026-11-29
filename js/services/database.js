import { firebase } from '../authentication/auth.js';
const segments=path=>path.split('/').filter(Boolean);
const convert=d=>d.exists()?{...d.data(),id:d.id}:null;
export async function get(path){const {f,db}=await firebase();return convert(await f.getDoc(f.doc(db,...segments(path))));}
export async function list(path,filters=[],order=null,max=100){const {f,db}=await firebase();const constraints=filters.map(([key,op,value])=>f.where(key,op,value));if(order)constraints.push(f.orderBy(...order));constraints.push(f.limit(max));return (await f.getDocs(f.query(f.collection(db,...segments(path)),...constraints))).docs.map(d=>({...d.data(),id:d.id}));}
export async function watch(path,callback,options={}) {
  const {f,db}=await firebase();const constraints=(options.filters||[]).map(args=>f.where(...args));if(options.order)constraints.push(f.orderBy(...options.order));constraints.push(f.limit(options.max||100));
  const ref=options.document?f.doc(db,...segments(path)):f.query(f.collection(db,...segments(path)),...constraints);
  return f.onSnapshot(ref,s=>callback(options.document?convert(s):s.docs.map(d=>({...d.data(),id:d.id}))),()=>options.error?.());
}
export async function set(path,data,merge=true){const {f,db}=await firebase();return f.setDoc(f.doc(db,...segments(path)),{...data,updatedAt:f.serverTimestamp()},{merge});}
export async function update(path,data){const {f,db}=await firebase();return f.updateDoc(f.doc(db,...segments(path)),{...data,updatedAt:f.serverTimestamp()});}
export async function add(path,data){const {f,db}=await firebase();return f.addDoc(f.collection(db,...segments(path)),{...data,timestamp:f.serverTimestamp(),createdAt:f.serverTimestamp()});}
export async function remove(path){const {f,db}=await firebase();return f.deleteDoc(f.doc(db,...segments(path)));}
