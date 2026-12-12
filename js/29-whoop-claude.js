"use strict";
/* ---------- WHOOP IN CLAUDE CHATS: the address to add IRON's WHOOP connector in Claude ----------
   The connector (/api/whoop-mcp) only reads WHOOP through the login this phone already saved.
   Its address holds this phone's private WHOOP key, so it is shown only here and never sent anywhere. */
function whClaudeUrl(){return location.origin+'/api/whoop-mcp?k='+encodeURIComponent(S.whoop.key||'')}
function whClaudeOpen(){
  if(!S.whoop||!S.whoop.connected||!S.whoop.key){toast('Connect WHOOP first');return}
  openSheet(`<h4 class="disp">Use WHOOP in Claude chats</h4>
  <p style="font-size:14px">Add IRON as a connector in Claude, then ask things like “how did I sleep this week?” in any chat. Claude reads your recovery, sleep, strain and body measurements through IRON, read-only, with the same Green, Yellow and Red levels as the app.</p>
  <ol style="font-size:14px;padding-left:20px"><li>Copy your connector address below.</li><li>In Claude, open Settings, then Connectors, and choose Add custom connector.</li><li>Name it IRON WHOOP, paste the address, and add it.</li><li>In a chat, turn the IRON WHOOP connector on and ask about your WHOOP data.</li></ol>
  <div class="note" style="--c:var(--warn)"><b>Keep this address private.</b> Anyone who has it can read your WHOOP data. To cut off access, disconnect WHOOP here. If you connect again, IRON makes a new address.</div>
  <button class="cta" style="--c:var(--upper)" data-a="whclcopy">Copy connector address</button><button class="cta ghost" data-a="close">Done</button>`)
}
document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a="wclaude"],[data-a="whclcopy"]');if(!el)return;
  if(el.dataset.a==='wclaude'){whClaudeOpen();return}
  const u=whClaudeUrl();(navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(()=>toast('Connector address copied')).catch(()=>{window.prompt('Copy your connector address',u)})});
