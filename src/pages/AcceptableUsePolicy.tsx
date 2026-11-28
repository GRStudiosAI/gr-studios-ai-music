import LegalPage from '../components/LegalPage';
import { useBranding } from '../contexts/BrandingContext';

export default function AcceptableUsePolicy() {
  return (
    <LegalPage title="Acceptable Use Policy" lastUpdated="May 20, 2026" version="2.1.0-GOV">
      <section className="space-y-4 border-b border-white/5 pb-8">
        <h1 className="text-2xl font-black text-white uppercase tracking-tighter italic">GR Studios AI Acceptable Use Policy</h1>
        <p className="text-slate-300">
          Welcome to the GR Studios AI Acceptable Use Protocol Network.
        </p>
        <p className="text-slate-400 text-sm">
          This Acceptable Use Policy ("AUP") governs authorized usage of GR Studios AI infrastructure, cloud relays, creator systems, wearable ecosystems, GR Store environments, authentication services, and connected digital platforms.
        </p>
        <div className="p-4 bg-cyber-cyan/5 border border-cyber-cyan/20 rounded-xl mt-4">
          <p className="text-[10px] text-cyber-cyan font-bold uppercase mb-2 italic tracking-widest underline decoration-cyber-cyan/20 underline-offset-4 font-mono">Platform_Relay_Notice:</p>
          <p className="text-[10px] text-slate-400 leading-relaxed uppercase tracking-wider font-mono">
            DIFFERENT_GR_STUDIOS_AI_PLATFORMS_MAY_MAINTAIN_SEPARATE_USAGE_SYSTEMS: [MEDIASTORE] / [WATCHFACES] / [CREATOR_UPLOADS] / [CLOUD_SERVICES] / [STREAMING] / [API_SYSTEMS] / [AUTH_RELAYS]
          </p>
        </div>
      </section>

      <div className="space-y-12 py-8">
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-cyber-cyan uppercase italic tracking-wider">01. Authorized_Access</h2>
          <p className="text-slate-400 text-sm">
            Users may access systems only through authorized interfaces and verified relay connections.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[10px] text-red-400/70 font-mono uppercase italic">
            <li>// NO_INFRASTRUCTURE_BYPASS</li>
            <li>// NO_RELAY_EXPLOITATION</li>
            <li>// NO_AUTH_MANIPULATION</li>
            <li>// NO_SYNC_INTERFERENCE</li>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-cyber-cyan uppercase italic tracking-wider">02. Platform-Specific_Usage</h2>
          <p className="text-slate-400 text-xs">
            Different GR Studios AI services maintain separate usage rules. Users are responsible for reviewing the specific policies associated with the signals they access.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-cyber-cyan uppercase italic tracking-wider">03. Binary_Purity_Protocols</h2>
          <p className="text-slate-400 text-xs mb-4">
            GR Studios AI maintains strict content integrity standards. Prohibited transmissions include:
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {[
              "No_NSFW_Games", "No_Porn", "No_Explicit", "No_Gore", "No_Hate_Speech", "No_Malware", "No_Doxxing", "No_Credential_Theft", "No_Exploits"
            ].map(protocol => (
              <div key={protocol} className="p-2 border border-red-500/20 bg-red-950/10 text-red-500 text-[9px] font-mono font-bold text-center uppercase tracking-tighter">
                {protocol}
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-cyber-cyan uppercase italic tracking-wider">04. Infrastructure_Integrity</h2>
          <p className="text-slate-400 text-sm">
            Users may not overload relay systems, deploy malicious traffic, or attack cloud infrastructure. Integrity protections remain active 24/7.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-cyber-cyan uppercase italic tracking-wider">05. Creator_and_Upload_Standards</h2>
          <p className="text-slate-400 text-xs">
            Uploads must possess valid ownership, contain no malicious payloads, and follow relay standards. Content may be restricted or removed for compliance.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-cyber-cyan uppercase italic tracking-wider">06. Intellectual_Property</h2>
          <p className="text-slate-500 text-[10px] uppercase font-mono tracking-widest italic animate-pulse">
            // PROTECTED_SYSTEMS: COPYRIGHTS // TRADEMARKS // CREATOR_PROTECTIONS // LICENSING // INFRASTRUCTURE
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-cyber-cyan uppercase italic tracking-wider">07. Authentication_Security</h2>
          <p className="text-slate-400 text-xs border-l border-white/10 pl-4">
            Credential sharing or unauthorized access attempts result in immediate relay termination. Users are responsible for all activity under their authentication credentials.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-cyber-cyan uppercase italic tracking-wider">08. Third-Party_Systems</h2>
          <p className="text-slate-500 text-[10px] font-mono uppercase">
            CLOUD_PROVIDERS // CDN_INFRASTRUCTURE // WEARABLES // PAYMENT_PROCESSORS // EXTERNAL_APIS
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-cyber-cyan uppercase italic tracking-wider">09. Enforcement_Protocols</h2>
          <p className="text-slate-400 text-sm italic">
            We reserve the right to restrict access or terminate relays to protect platform security and creator protections.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-cyber-cyan uppercase italic tracking-wider">10. Abuse_Prevention</h2>
          <div className="p-4 bg-white/5 border border-white/10 rounded-xl">
             <p className="text-[9px] text-slate-500 uppercase leading-relaxed font-mono text-center tracking-widest">
               FRAUD_DETECTION // MALICIOUS_AUTOMATION // CREDENTIAL_ABUSE // INFRASTRUCTURE_EXPLOITATION
             </p>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-cyber-cyan uppercase italic tracking-wider">11. Regional_Compliance</h2>
          <p className="text-slate-400 text-xs italic text-center">
            Usage must comply with local laws, regional regulations, and digital platform requirements.
          </p>
        </section>

        <div className="p-4 bg-white/5 border border-white/10 rounded-lg">
          <p className="font-bold text-white uppercase tracking-wider text-center">GR Studios AI</p>
          <p className="text-[10px] text-slate-500 italic mt-1 uppercase text-center tracking-[0.5em]">AUP_Enforcement_Active</p>
        </div>

        <section className="space-y-4 pt-4 border-t border-white/5">
          <h2 className="text-xl font-bold text-white uppercase italic tracking-wider">Agreement</h2>
          <p className="text-slate-500 text-xs italic text-center">
            By accessing or using GR Studios AI systems, infrastructure, services, creator environments, or connected digital platforms, you acknowledge that you have reviewed and agreed to this Acceptable Use Policy.
          </p>
        </section>
      </div>
    </LegalPage>
  );
}
