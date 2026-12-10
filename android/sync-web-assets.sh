#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_WEB="${1:-}"

if [ -n "$REPO_WEB" ] && [ -d "$REPO_WEB" ]; then
  REPO_WEB="$(cd "$REPO_WEB" && pwd)"
elif [ -n "$REPO_WEB" ] && [ -d "$SCRIPT_DIR/../$REPO_WEB" ]; then
  REPO_WEB="$(cd "$SCRIPT_DIR/../$REPO_WEB" && pwd)"
fi

cd "$SCRIPT_DIR"
DEST="$SCRIPT_DIR/app/src/main/assets"
mkdir -p "$DEST/css" "$DEST/js" "$DEST/assets"

if [ -n "$REPO_WEB" ] && [ -d "$REPO_WEB" ]; then
  cp -a "$REPO_WEB/index.html" "$DEST/"
  cp -a "$REPO_WEB/css/." "$DEST/css/" 2>/dev/null || true
  cp -a "$REPO_WEB/js/." "$DEST/js/" 2>/dev/null || true
  cp -a "$REPO_WEB/assets/." "$DEST/assets/" 2>/dev/null || true
else
  BASE="https://raw.githubusercontent.com/awwsheeshh-ui/Shytphone/main/web"
  curl -fsSL -o "$DEST/index.html" "$BASE/index.html"
  curl -fsSL -o "$DEST/css/app.css" "$BASE/css/app.css"
  curl -fsSL -o "$DEST/css/goals.css" "$BASE/css/goals.css"
  curl -fsSL -o "$DEST/js/app.js" "$BASE/js/app.js"
  curl -fsSL -o "$DEST/js/launcher.js" "$BASE/js/launcher.js"
  curl -fsSL -o "$DEST/js/goals.js" "$BASE/js/goals.js"
  curl -fsSL -o "$DEST/js/preferences.js" "$BASE/js/preferences.js"
  curl -fsSL -o "$DEST/assets/goals-logo.png" "$BASE/assets/goals-logo.png" || true
fi

python3 - <<'PY'
from pathlib import Path
p = Path("app/src/main/assets/index.html")
html = p.read_text(encoding="utf-8")
html = html.replace('href="/css/', 'href="css/').replace('src="/js/', 'src="js/')
html = html.replace('href="/assets/', 'href="assets/').replace('src="/assets/', 'src="assets/')
mock = """
<script>
(function(){
  if (window.Telegram && window.Telegram.WebApp) return;
  window.Telegram = window.Telegram || {};
  window.Telegram.WebApp = {
    ready:function(){}, expand:function(){}, close:function(){},
    MainButton:{text:'',isVisible:false,show:function(){},hide:function(){},onClick:function(){},offClick:function(){},setText:function(){},enable:function(){},disable:function(){}},
    BackButton:{isVisible:false,show:function(){},hide:function(){},onClick:function(){},offClick:function(){}},
    themeParams:{}, colorScheme:'dark', initData:'',
    initDataUnsafe:{user:{id:1,first_name:'Shytphone',username:'local'}},
    platform:'android', version:'8.0', isExpanded:true,
    viewportHeight:window.innerHeight, viewportStableHeight:window.innerHeight,
    setHeaderColor:function(){}, setBackgroundColor:function(){},
    enableClosingConfirmation:function(){}, disableClosingConfirmation:function(){},
    onEvent:function(){}, offEvent:function(){}, sendData:function(){},
    openLink:function(u){window.open(u,'_blank');},
    openTelegramLink:function(u){window.open(u,'_blank');},
    showPopup:function(p,cb){if(cb)cb('ok');}, showAlert:function(m,cb){alert(m);if(cb)cb();},
    showConfirm:function(m,cb){var r=confirm(m);if(cb)cb(r);},
    HapticFeedback:{impactOccurred:function(){},notificationOccurred:function(){},selectionChanged:function(){}},
    CloudStorage:null, Serverless:null, isVersionAtLeast:function(){return true;}
  };
})();
</script>
"""
if "telegram-web-app.js" in html:
    html = html.replace('src="https://telegram.org/js/telegram-web-app.js"></script>',
                        'src="https://telegram.org/js/telegram-web-app.js"></script>\n' + mock, 1)
else:
    html = html.replace('<script src="js/launcher.js"', mock + '\n<script src="js/launcher.js"', 1)
p.write_text(html, encoding="utf-8")
print("assets ready", p.stat().st_size)
PY
