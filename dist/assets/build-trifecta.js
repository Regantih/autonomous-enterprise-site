/* Browser + Node lethal trifecta checker for personal agents (pure JS, no network or storage calls). */
(function (g) {
  'use strict';
  var AE = (g.AE = g.AE || {});

  var DEFAULT_ITEMS = [
    { name: 'Personal email inbox', privateData: true, untrustedInput: true, canSendOut: false },
    { name: 'Local work notes folder', privateData: true, untrustedInput: false, canSendOut: false },
    { name: 'Web page reader', privateData: false, untrustedInput: true, canSendOut: false },
    { name: 'Send email or webhook tool', privateData: false, untrustedInput: false, canSendOut: true },
  ];

  function evaluate(rawItems) {
    var list = Array.isArray(rawItems) ? rawItems : [];
    var active = [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i] || {};
      var name = String(it.name || '').trim();
      if (!name) continue;
      active.push({
        name: name,
        privateData: Boolean(it.privateData),
        untrustedInput: Boolean(it.untrustedInput),
        canSendOut: Boolean(it.canSendOut),
      });
    }

    var privateItems = [];
    var untrustedItems = [];
    var sendItems = [];
    var allThreeItems = [];
    for (var j = 0; j < active.length; j++) {
      if (active[j].privateData) privateItems.push(active[j].name);
      if (active[j].untrustedInput) untrustedItems.push(active[j].name);
      if (active[j].canSendOut) sendItems.push(active[j].name);
      if (active[j].privateData && active[j].untrustedInput && active[j].canSendOut) {
        allThreeItems.push(active[j].name);
      }
    }

    var hasPrivate = privateItems.length > 0;
    var hasUntrusted = untrustedItems.length > 0;
    var hasSend = sendItems.length > 0;
    var legsPresent = (hasPrivate ? 1 : 0) + (hasUntrusted ? 1 : 0) + (hasSend ? 1 : 0);
    var isLethal = hasPrivate && hasUntrusted && hasSend;

    var combinations = [];
    if (isLethal) {
      for (var p = 0; p < privateItems.length; p++) {
        for (var u = 0; u < untrustedItems.length; u++) {
          for (var s = 0; s < sendItems.length; s++) {
            combinations.push({
              privateData: privateItems[p],
              untrustedInput: untrustedItems[u],
              canSendOut: sendItems[s],
            });
          }
        }
      }
    }

    var suggestions = [];
    if (isLethal) {
      if (allThreeItems.length > 0) {
        suggestions.push({
          leg: 'revoke-permission',
          title: 'Revoke a permission on single tools carrying all three legs',
          detail:
            allThreeItems.join(', ') +
            ' carries private data, untrusted input, and send-out at once. Moving it to another session will not remove the risk — downgrade its permissions (for example, read-only or draft-only) or replace it with separate narrow tools.',
        });
      }
      suggestions.push({
        leg: 'canSendOut',
        title: 'Cut the send-out leg (easiest first step)',
        detail:
          'Remove ' + sendItems.join(', ') + ' from this session. Let the agent write a local draft only, and send it yourself after reading it.',
      });
      var splitUntrusted = untrustedItems.filter(function (name) {
        return allThreeItems.indexOf(name) === -1;
      });
      if (splitUntrusted.length > 0) {
        suggestions.push({
          leg: 'untrustedInput',
          title: 'Cut untrusted input from this session',
          detail:
            'Move ' + splitUntrusted.join(', ') + ' into a separate, empty session with no access to your private files.',
        });
      }
      var splitPrivate = privateItems.filter(function (name) {
        return allThreeItems.indexOf(name) === -1;
      });
      if (splitPrivate.length > 0) {
        suggestions.push({
          leg: 'privateData',
          title: 'Cut private data from this session',
          detail:
            'Remove ' + splitPrivate.join(', ') + ' when the agent reads external pages, emails, or attachments.',
        });
      }
    } else if (legsPresent === 2) {
      var missing = !hasSend
        ? 'a way to send data out'
        : !hasUntrusted
          ? 'untrusted external input'
          : 'private data';
      suggestions.push({
        leg: 'keep-out',
        title: 'Two legs present: keep the third leg out',
        detail: 'This session stays safe as long as you do not add ' + missing + '.',
      });
    } else {
      suggestions.push({
        leg: 'safe',
        title: 'Low exposure in this session',
        detail: 'Keep the tool list small and re-check whenever you add a new tool or data source.',
      });
    }

    return {
      itemCount: active.length,
      hasPrivate: hasPrivate,
      hasUntrusted: hasUntrusted,
      hasSend: hasSend,
      legsPresent: legsPresent,
      isLethal: isLethal,
      privateItems: privateItems,
      untrustedItems: untrustedItems,
      sendItems: sendItems,
      combinations: combinations,
      suggestions: suggestions,
    };
  }

  AE.trifecta = {
    DEFAULT_ITEMS: DEFAULT_ITEMS,
    evaluate: evaluate,
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
