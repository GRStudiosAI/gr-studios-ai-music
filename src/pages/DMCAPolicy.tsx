import LegalPage from '../components/LegalPage';
import { useBranding } from '../contexts/BrandingContext';

export default function DMCAPolicy() {
  return (
    <LegalPage title="DMCA Policy" lastUpdated="May 20, 2026" version="2.1.0-REG">
      <section className="space-y-4 border-b border-white/5 pb-8">
        <h1 className="text-2xl font-black text-white uppercase tracking-tighter italic">GR Studios AI DMCA Policy</h1>
        <p className="text-slate-300">
          GR Studios AI respects intellectual property rights and expects all connected agents, creators, users, and relay operators to do the same.
        </p>
        <p className="text-slate-400 text-sm">
          This DMCA Policy defines the core copyright enforcement protocols governing GR Studios AI systems, cloud relays, creator infrastructure, GR Store environments, wearable ecosystems, and connected digital services.
        </p>
      </section>

      <div className="space-y-12 py-8">
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white uppercase italic tracking-wider">01. Intellectual_Property_Protection</h2>
          <p className="text-slate-400">
            All GR Studios AI branding, infrastructure systems, and proprietary digital materials remain protected intellectual property.
          </p>
          <div className="p-4 bg-white/5 border border-white/10 rounded-xl space-y-2">
            <p className="text-[10px] text-white font-bold uppercase underline decoration-white/10 underline-offset-4 mb-2">Unauthorized Actions Prohibited:</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1 text-[10px] text-slate-500 font-mono uppercase">
              <li>// REPLICATION // REDISTRIBUTION</li>
              <li>// REVERSE_ENGINEERING // RESALE</li>
              <li>// UNAUTHORIZED_UPLOADS</li>
              <li>// RELAY_DUPLICATION</li>
              <li>// ASSET_THEFT // CLONING</li>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white uppercase italic tracking-wider">02. Platform-Specific_Enforcement</h2>
          <p className="text-slate-400">
            Different GR Studios AI services may maintain separate DMCA systems and enforcement protocols depending on platform category and infrastructure.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            {[
              "MEDIASTORE", "WATCHFACES", "CREATOR_RELAY", "CLOUDSYNC", "STREAM_HUB"
            ].map(type => (
              <span key={type} className="px-2 py-1 bg-white/5 border border-white/10 text-[9px] font-mono text-slate-400 font-bold uppercase tracking-widest">
                // {type}_PROTOCOLS
              </span>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white uppercase italic tracking-wider">03. Filing_a_DMCA_Notice</h2>
          <div className="p-4 bg-slate-900/50 border border-white/5 rounded-xl space-y-4 text-sm text-slate-400">
            <p>Required notice components:</p>
            <ul className="list-disc pl-5 space-y-1 text-xs">
              <li>Full legal name & contact information</li>
              <li>Identification of the copyrighted work</li>
              <li>Exact URL or relay location of infringing content</li>
              <li>Statement of unauthorized use & accuracy statement</li>
              <li>Physical or electronic signature</li>
            </ul>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white uppercase italic tracking-wider">04. Counter_Notification_Protocols</h2>
          <p className="text-slate-400 text-sm">
            If you believe content was removed or restricted in error, you may submit a counter notification including legal identification and a statement under penalty of perjury.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white uppercase italic tracking-wider">05. Repeat_Infringement_Enforcement</h2>
          <p className="text-slate-400">
            GR Studios AI reserves the right to suspend relays or terminate accounts for repeated intellectual property violations or malicious infringement activity.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white uppercase italic tracking-wider">06. Unauthorized_Content_Restrictions</h2>
          <div className="p-4 bg-red-950/10 border border-red-500/20 rounded-xl">
            <p className="text-[10px] text-red-400 font-bold uppercase tracking-widest mb-2 font-mono italic underline decoration-red-500/20 underline-offset-4">Blacklisted Activity:</p>
            <p className="text-[9px] text-slate-500 uppercase leading-relaxed font-mono">
              STOLEN_UPLOADS // ASSET_REDISTRIBUTION // PREMIUM_LEAKS // APK_MODDING // FALSE_OWNERSHIP_CLAIMS
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white uppercase italic tracking-wider">07. Third-Party_Platforms</h2>
          <p className="text-slate-400 text-xs italic">
            Third-party systems such as cloud providers and CDNs may maintain independent copyright enforcement procedures and legal policies.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white uppercase italic tracking-wider">08. Good_Faith_Reporting</h2>
          <p className="text-slate-400">
            False or malicious DMCA submissions may result in relay restrictions, account enforcement, or legal escalation.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white uppercase italic tracking-wider">09. Infrastructure_Integrity</h2>
          <p className="text-slate-500 text-xs border-l-2 border-white/10 pl-4">
            We investigate unauthorized uploads and infringement patterns to preserve platform integrity and creator protections.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-white uppercase italic tracking-wider">10. Policy_Modifications</h2>
          <p className="text-slate-400">
            GR Studios AI may periodically revise copyright procedures. Updates will be published within the Legal Portal.
          </p>
        </section>

        <div className="p-4 bg-white/5 border border-white/10 rounded-lg">
          <p className="font-bold text-white uppercase tracking-wider text-center">GR Studios AI</p>
          <p className="text-[10px] text-slate-500 italic mt-1 uppercase text-center tracking-[0.5em]">DMCA_Protocol_Enabled</p>
        </div>

        <section className="space-y-4 pt-4 border-t border-white/5">
          <h2 className="text-xl font-bold text-white uppercase italic tracking-wider">Agreement</h2>
          <p className="text-slate-500 text-xs italic text-center">
            By accessing or using GR Studios AI systems, services, creator relays, or connected digital infrastructure, you acknowledge that you have reviewed and agreed to this DMCA Policy.
          </p>
        </section>
      </div>
    </LegalPage>
  );
}
