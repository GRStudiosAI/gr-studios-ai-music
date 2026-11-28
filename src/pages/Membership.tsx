import { apiFetch } from "../../../packages/api-client/index.mjs";
import { CREDIT_PACKS } from '../shared/monetization';
import { auth } from '../lib/firebase';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Sparkles, Download, CheckCircle2, ShieldCheck, Zap, Globe, BarChart3, Cloud, Music, ArrowRight, CreditCard } from 'lucide-react';
import { Link } from 'react-router-dom';

interface SubscriptionInfo {
  status: string;
  currentPeriodEnd?: string;
}

interface UserSubscriptions {
  download?: SubscriptionInfo;
  artistPro?: SubscriptionInfo;
  artistVip?: SubscriptionInfo;
}

export default function Membership() {
  const { user, login, isAdmin } = useAuth();
  const [subscriptions, setSubscriptions] = useState<UserSubscriptions>({});
  const [loadingCheckout, setLoadingCheckout] = useState<'download' | 'artist_pro' | 'artist_vip' | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  useEffect(() => {
    setSubscriptions({});
    if (user?.uid) {
      user.getIdToken().then(token => apiFetch(`/api/user/subscriptions/${user.uid}`, { headers: { Authorization: `Bearer ${token}` } }))
        .then(res => res.json())
        .then(data => { if (auth.currentUser?.uid === user.uid) setSubscriptions(data); })
        .catch(err => console.warn('Error fetching subscription data:', err));
    }
  }, [user]);

  const handleSubscribe = async (priceType: 'download' | 'artist_pro' | 'artist_vip') => {
    if (!user) {
      login();
      return;
    }
    setLoadingCheckout(priceType);
    setCheckoutError(null);
    try {
      const res = await apiFetch('/api/music/stripe/create-subscription-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify({
          userId: user.uid,
          customerEmail: user.email,
          priceType
        })
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error(data.error || 'Failed to initialize subscription checkout');
      }
    } catch (err: any) {
      console.error(err);
      setCheckoutError(err.message || 'Error initializing subscription checkout');
      setLoadingCheckout(null);
    }
  };

  if (isAdmin) return <main className="pt-24 p-8 text-white"><h1 className="text-2xl font-bold">Founder</h1><p>Your account has full access.</p><Link className="text-cyan-300" to="/artist-studio">Open your studio</Link></main>;

  const managePlan=async(priceType:string)=>{
    if(!user)return;
    try{const response=await apiFetch('/api/music/stripe/customer-portal',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${await user.getIdToken()}`},body:JSON.stringify({priceType})});const data=await response.json();if(!response.ok)throw new Error(data.error);window.location.assign(data.url);}catch(e){setCheckoutError((e as Error).message)}
  };

  const downloadStatus = subscriptions.download?.status || 'none';
  const artistProStatus = subscriptions.artistPro?.status || 'none';
  const artistVipStatus = subscriptions.artistVip?.status || 'none';

  const plans = [
    {
      id: 'download',
      name: 'Music Download Subscription',
      price: '15.00',
      interval: 'month',
      description: 'The essential toolkit for collectors and offline listeners.',
      icon: <Download className="text-cyan-400" size={24} />,
      accent: 'cyan',
      features: [
        '1,000 downloads per month',
        'Offline listening in mobile apps',
        'Download the original uploaded audio files',
        'Offline listening',
        'Shared website and app access'
      ],
      status: downloadStatus,
      buttonText: downloadStatus === 'active' ? 'Manage downloads' : 'Subscribe Now'
    },
    {
      id: 'artist_pro',
      name: 'Artist Pro Subscription',
      price: '19.99',
      interval: 'month',
      description: 'The definitive creator suite for professional artists and labels.',
      icon: <Sparkles className="text-purple-400" size={24} />,
      accent: 'purple',
      features: [
        'Artist badge on your existing user profile',
        '150 tracks and 150 videos',
        'Your own studio and catalog',
        'Upload storage for music and videos',
        'Albums and playlists on your profile',
        'Optional separate download subscription'
      ],
      status: artistProStatus,
      buttonText: artistProStatus === 'active' ? 'Manage Artist Pro' : artistVipStatus === 'active' ? 'Change artist plan' : 'Subscribe Now'
    },
    {
      id: 'artist_vip', name: 'Artist VIP Subscription', price: '150.00', interval: 'month',
      description: 'Unlimited uploads and full studio access.', icon: <Sparkles className="text-amber-400" size={24}/>, accent:'purple',
      features:['Unlimited tracks and videos','Artist VIP badge on your existing profile','Full studio access','Covers, profile images, and banners','Optional separate download subscription'],
      status:artistVipStatus,buttonText:artistVipStatus==='active'?'Manage Artist VIP':artistProStatus==='active'?'Change artist plan':'Subscribe Now'
    }
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-white pt-28 pb-20 px-4 sm:px-6 lg:px-8 overflow-hidden relative">
      {/* Background Ambience */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-cyan-500/10 rounded-full blur-[120px] -z-10 animate-pulse" />
      <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-purple-600/10 rounded-full blur-[120px] -z-10" />

      <div className="max-w-6xl mx-auto space-y-12">
        <p className="text-sm text-slate-400 text-center">Free accounts can upload 20 tracks and 20 videos. Artist Pro and Artist VIP unlock the studio. Downloads are sold separately: add the $15/month subscription for 1,000 downloads, or buy credits. Audio tracks cost 160 credits when you choose a credit-funded download after included downloads are used. Videos are streaming only and cannot be downloaded.</p>
        <section className="bg-slate-900 p-5 rounded-xl space-y-3"><h2 className="text-xl font-bold">Download credits</h2><p className="text-slate-400">Credit packs are available to every account. Tracks use 160 credits; videos use 200. Included monthly downloads are used first.</p><div className="flex gap-3 flex-wrap">{Object.entries(CREDIT_PACKS).map(([key,pack])=><button key={key} className="px-4 py-3 rounded bg-slate-800" onClick={async()=>{if(!user){login();return;}try{const response=await apiFetch('/api/music/stripe/create-credit-checkout',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${await user.getIdToken()}`},body:JSON.stringify({pack:key})});const data=await response.json();if(!response.ok)throw new Error(data.error);window.location.assign(data.url);}catch(e){setCheckoutError((e as Error).message)}}}>{pack.credits.toLocaleString()} credits · ${(pack.amount/100).toFixed(2)}</button>)}</div></section>
        {/* Header */}
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <span className="px-3 py-1 bg-purple-500/10 border border-purple-500/30 rounded-full text-purple-300 text-[10px] font-mono uppercase tracking-widest inline-block">
            Artist Membership &amp; Subscriptions
          </span>
          <h1 className="text-4xl sm:text-6xl font-black uppercase tracking-tighter leading-none italic">
            Unlock the <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-purple-500 to-indigo-400">Next Dimension</span> of Sound
          </h1>
          <p className="text-sm sm:text-base text-slate-400 font-mono leading-relaxed max-w-2xl mx-auto">
            Scale your presence, master your distribution, and connect with your audience through professional-grade creator tools and subscription entitlements.
          </p>
        </div>

        {checkoutError && (
          <div className="max-w-md mx-auto p-4 bg-red-500/15 border border-red-500/30 rounded-2xl text-red-400 text-xs font-mono text-center">
            {checkoutError}
          </div>
        )}

        {/* Plans Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-5xl mx-auto">
          {plans.map((plan) => (
            <div 
              key={plan.id}
              className={`relative group bg-slate-900/60 border ${plan.accent === 'purple' ? 'border-purple-500/30' : 'border-white/10'} rounded-3xl p-8 backdrop-blur-xl transition-all hover:translate-y-[-4px] hover:shadow-[0_20px_50px_rgba(0,0,0,0.5)]`}
            >
              {plan.accent === 'purple' && (
                <div className="absolute -top-3 right-8 px-3 py-1 bg-gradient-to-r from-purple-600 to-indigo-600 rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg">
                  Recommended for Pros
                </div>
              )}

              <div className="flex items-center gap-4 mb-6">
                <div className={`p-3 rounded-2xl ${plan.accent === 'purple' ? 'bg-purple-500/20' : 'bg-cyan-500/20'}`}>
                  {plan.icon}
                </div>
                <div>
                  <h3 className="text-xl font-black uppercase italic">{plan.name}</h3>
                  <p className="text-[10px] font-mono text-slate-500 uppercase">{plan.id.replace('_', ' ')} tier</p>
                </div>
              </div>

              <div className="mb-8">
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-black">${plan.price}</span>
                  <span className="text-slate-500 font-mono text-xs italic">USD / {plan.interval}</span>
                </div>
                <p className="text-xs text-slate-400 mt-2 font-mono leading-relaxed">
                  {plan.description}
                </p>
              </div>

              <ul className="space-y-4 mb-10">
                {plan.features.map((feature, idx) => (
                  <li key={idx} className="flex items-start gap-3 group/item">
                    <CheckCircle2 size={16} className={`shrink-0 mt-0.5 ${plan.accent === 'purple' ? 'text-purple-400' : 'text-cyan-400'}`} />
                    <span className="text-xs text-slate-300 group-hover/item:text-white transition-colors">{feature}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                disabled={loadingCheckout !== null}
                onClick={() => {if(plan.status==='active')void managePlan(plan.id);else if(plan.id!=='download'&&(artistProStatus==='active'||artistVipStatus==='active'))void managePlan(artistVipStatus==='active'?'artist_vip':'artist_pro');else void handleSubscribe(plan.id as any);}}
                className={`w-full py-4 rounded-2xl font-black text-xs uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  plan.status === 'active'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-pointer'
                    : plan.accent === 'purple'
                      ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-[0_0_20px_rgba(168,85,247,0.3)]'
                      : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.3)]'
                }`}
              >
                {loadingCheckout === plan.id ? (
                  <>
                    <Zap size={14} className="animate-spin" />
                    Initializing Secure Checkout...
                  </>
                ) : plan.status === 'active' ? (
                  <>
                    <ShieldCheck size={14} />
                    {plan.buttonText}
                  </>
                ) : (
                  <>
                    {plan.buttonText}
                    <ArrowRight size={14} />
                  </>
                )}
              </button>
            </div>
          ))}
        </div>

        {/* Trust/Infrastructure Footer */}
        <div className="pt-12 border-t border-white/5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            <div className="space-y-2">
              <div className="flex justify-center"><CreditCard size={20} className="text-slate-500" /></div>
              <p className="text-[10px] font-mono uppercase text-slate-500 font-bold">Secure Billing via Stripe</p>
            </div>
            <div className="space-y-2">
              <div className="flex justify-center"><Globe size={20} className="text-slate-500" /></div>
              <p className="text-[10px] font-mono uppercase text-slate-500 font-bold">Global Availability</p>
            </div>
            <div className="space-y-2">
              <div className="flex justify-center"><BarChart3 size={20} className="text-slate-500" /></div>
              <p className="text-[10px] font-mono uppercase text-slate-500 font-bold">Real-time Analytics</p>
            </div>
            <div className="space-y-2">
              <div className="flex justify-center"><Cloud size={20} className="text-slate-500" /></div>
              <p className="text-[10px] font-mono uppercase text-slate-500 font-bold">Cloud-native Delivery</p>
            </div>
          </div>
          
          <div className="mt-12 text-center p-8 bg-slate-900/40 border border-white/5 rounded-3xl space-y-4">
            <Music size={32} className="mx-auto text-cyan-500/40" />
            <h4 className="text-sm font-bold uppercase italic tracking-widest">Enterprise &amp; Label Accounts</h4>
            <p className="text-xs text-slate-400 font-mono max-w-xl mx-auto">
              If you represent a professional record label or high-volume distribution network, please contact <a href="mailto:admin@grstudios.shop" className="text-cyan-400 hover:underline">admin@grstudios.shop</a> for enterprise tier onboarding and custom API quotas.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
