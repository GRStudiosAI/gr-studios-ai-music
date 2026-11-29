import LegalPage from '../LegalPage';
import termsText from '../../content/legal/music/terms-of-service.txt?raw';
import privacyText from '../../content/legal/music/privacy-policy.txt?raw';
import refundText from '../../content/legal/music/refund-policy.txt?raw';

export type MusicPolicy = 'terms' | 'privacy' | 'refund';

const documents: Record<MusicPolicy, string> = {
  terms: termsText,
  privacy: privacyText,
  refund: refundText,
};

export default function MusicPolicyPage({ policy }: { policy: MusicPolicy }) {
  const content = documents[policy].trim().split(/\r?\n/);
  const title = content[0].replace('GR STUDIOS MUSIC — ', '');

  return (
    <LegalPage title={title} lastUpdated="Proposed October 20, 2026" version="DRAFT-2026-10-20">
      <div className="space-y-4 text-sm leading-7">
        {content.map((line, index) => {
          if (!line) return null;
          if (index === 0) {
            return <h2 key={index} className="text-xl font-black text-white">{line}</h2>;
          }
          if (line.startsWith('DRAFT FOR OWNER')) {
            return <p key={index} role="alert" className="rounded-lg border border-amber-500/40 bg-amber-950/30 p-3 font-bold text-amber-200">{line}</p>;
          }
          if (line.startsWith('Proposed effective date:')) {
            return <p key={index} className="text-xs text-slate-400">{line}</p>;
          }
          if (line.startsWith('OWNER REVIEW REQUIRED:')) {
            return <p key={index} className="border-l-2 border-amber-500 pl-3 text-amber-200">{line}</p>;
          }
          if (line.startsWith('SECTION ')) {
            return <h3 key={index} className="pt-4 text-base font-bold text-cyan-300">{line}</h3>;
          }
          if (line.startsWith('• ')) {
            return <p key={index} className="pl-4 text-slate-300">{line}</p>;
          }
          return <p key={index} className="text-slate-300">{line}</p>;
        })}
      </div>
    </LegalPage>
  );
}
