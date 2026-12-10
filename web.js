/* Accendra Notes — web (iPhone) edition bridge. Stands in for the Android side.
   Notes are kept in this browser's storage. The Private section is encrypted with CryptoJS
   (PBKDF2 + AES + HMAC) because Web Crypto is async and the app's vault calls are not. */
(function () {
  'use strict';
  var KEY = 'accendra-notes-v1';
  var mem = {};
  var storageOk = (function () { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return true; } catch (e) { return false; } })();
  function get(k) { try { return storageOk ? localStorage.getItem(k) : mem[k]; } catch (e) { return mem[k]; } }
  function put(k, v) { try { if (storageOk) localStorage.setItem(k, v); else mem[k] = v; return true; } catch (e) { return false; } }

  var C = window.CryptoJS, vKey = null, vSalt = null, ITER = 20000;
  function derive(pin, salt) { return C.PBKDF2(pin, salt, { keySize: 512 / 32, iterations: ITER, hasher: C.algo.SHA256 }); }
  function split(k) { var w = k.words; return { enc: C.lib.WordArray.create(w.slice(0, 8)), mac: C.lib.WordArray.create(w.slice(8, 16)) }; }
  function seal(plain) {
    var iv = C.lib.WordArray.random(16), k = split(vKey);
    var ct = C.AES.encrypt(plain, k.enc, { iv: iv }).ciphertext;
    var body = iv.toString() + ':' + ct.toString(C.enc.Base64);
    return JSON.stringify({ v: 'web1', iter: ITER, salt: vSalt.toString(), body: body, mac: C.HmacSHA256(body, k.mac).toString() });
  }

  window.WebBridge = {
    web: true,
    storageOk: storageOk,
    load: function () { return get(KEY) || ''; },
    save: function (s) { return put(KEY, s); },
    version: function () { return '0.10.0 (iPhone test)|10'; },
    vaultCreate: function (pin) { if (!C) return false; vSalt = C.lib.WordArray.random(16); vKey = derive(pin, vSalt); return true; },
    vaultUnlock: function (pin, blob) {
      try {
        var o = JSON.parse(blob); if (o.v !== 'web1' || !C) return null;
        var salt = C.enc.Hex.parse(o.salt), key = derive(pin, salt), k = split(key);
        if (C.HmacSHA256(o.body, k.mac).toString() !== o.mac) return null;   // wrong PIN
        var parts = o.body.split(':');
        var pt = C.AES.decrypt({ ciphertext: C.enc.Base64.parse(parts[1]) }, k.enc, { iv: C.enc.Hex.parse(parts[0]) }).toString(C.enc.Utf8);
        vKey = key; vSalt = salt;
        return pt;
      } catch (e) { return null; }
    },
    vaultSeal: function (plain) { try { return vKey ? seal(plain) : ''; } catch (e) { return ''; } },
    vaultLock: function () { vKey = null; },
    open: function (u) {
      try { var w = window.open(u, '_blank'); if (w) return; } catch (e) {}
      var t = u.replace(/^(tel|sms|mailto):/, '');
      if (window.__toast) window.__toast(t + ' (copy it into your phone app)');
    },
    share: function (title, text) {
      try { navigator.clipboard.writeText(text).then(function () { window.__toast && window.__toast('Copied. Paste it into Messages or Mail.'); }, function () {}); } catch (e) {}
    },
    copy: function (label, text) { try { navigator.clipboard.writeText(text); } catch (e) {} },
    toast: function (m) { window.__toast && window.__toast(m); },
    secureScreen: function () {}
  };
})();
