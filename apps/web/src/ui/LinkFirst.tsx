import { askGoogle } from '../net/google';
import { Cta } from './parts';

/** Shown where only linked players may go on. */
export const LinkFirst = ({ what, onSettings }: { what: string; onSettings(): void }) => (
  <div className="join-board"><p><b>Link your account to {what}</b><span lang="ja">アカウント連携が必要です</span></p><Cta en="Link with Google" jp="Google で連携" onClick={askGoogle} /><button className="quiet" onClick={onSettings}>Use a transfer code</button><p className="note">It is free and keeps your progress. Your name, region, best results and multiplayer rank then also appear on the online board. We store your internet address, to keep out people we had to ban. <a href="privacy.html" target="_blank" rel="noopener">Privacy</a> · <a href="terms.html" target="_blank" rel="noopener">Terms</a></p></div>
);
