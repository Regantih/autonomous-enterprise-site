/* Real browser Byte-Pair Encoding (BPE) tokenizer (UTF-8 byte level + ordered merge table). */
(function (g) {
  'use strict';
  var AE = (g.AE = g.AE || {});

  // Ordered BPE merge pairs (rank = index). Base tokens are single UTF-8 bytes (IDs 0..255).
  // Merged tokens receive IDs starting at 256.
  var MERGES = [
    ['t', 'h'], ['i', 'n'], ['e', 'r'], ['a', 'n'], ['r', 'e'], ['o', 'n'], ['a', 't'], ['e', 'n'],
    ['e', 's'], ['o', 'r'], ['t', 'e'], ['t', 'i'], ['a', 'r'], ['s', 't'], ['l', 'e'], ['a', 'l'],
    ['i', 't'], ['o', 'u'], ['i', 's'], ['n', 'g'], ['d', 'e'], ['s', 'e'], ['c', 'o'], ['m', 'e'],
    ['n', 't'], ['v', 'e'], ['c', 'e'], ['r', 'o'], ['l', 'i'], ['r', 'a'], ['h', 'e'], ['a', 's'],
    ['t', 'o'], [' ', 't'], [' ', 'a'], [' ', 'i'], [' ', 'o'], [' ', 's'], [' ', 'c'], [' ', 'p'],
    [' ', 'm'], [' ', 'r'], [' ', 'd'], [' ', 'f'], [' ', 'w'], [' ', 'h'], [' ', 'b'], [' ', 'n'],
    [' ', 'l'], [' ', 'e'], [' ', 'g'], ['th', 'e'], [' ', 'the'], ['in', 'g'], ['ti', 'on'],
    ['an', 'd'], [' ', 'and'], [' ', 'in'], [' ', 'to'], [' ', 'of'], [' ', 'is'], [' ', 'for'],
    [' ', 'on'], [' ', 'an'], [' ', 'as'], [' ', 'at'], [' ', 'by'], [' ', 'or'], [' ', 'be'],
    [' ', 'it'], [' ', 'not'], [' ', 'with'], [' ', 'that'], [' ', 'this'], [' ', 'from'],
    ['e', 'd'], ['a', 'g'], ['ag', 'en'], ['agen', 't'], ['agent', 's'], [' ', 'agent'], [' ', 'agents'],
    ['m', 'o'], ['mo', 'de'], ['mode', 'l'], ['model', 's'], [' ', 'model'], [' ', 'models'],
    ['to', 'k'], ['tok', 'en'], ['token', 's'], [' ', 'token'], [' ', 'tokens'],
    ['c', 'on'], ['con', 'te'], ['conte', 'x'], ['contex', 't'], [' ', 'context'],
    ['p', 'o'], ['po', 'li'], ['poli', 'c'], ['polic', 'y'], [' ', 'policy'],
    ['h', 'ar'], ['har', 'n'], ['harn', 'es'], ['harnes', 's'], [' ', 'harness'],
    ['in', 'v'], ['inv', 'o'], ['invo', 'i'], ['invoi', 'ce'], [' ', 'invoice'],
    ['l', 'im'], ['lim', 'it'], ['limit', 's'], [' ', 'limit'], [' ', 'limits'],
    ['r', 'u'], ['ru', 'le'], ['rule', 's'], [' ', 'rule'], [' ', 'rules'],
    ['d', 'a'], ['da', 'ta'], [' ', 'data'], [' ', 'system'], ['s', 'y'], ['sy', 'st'], ['syst', 'e'], ['syste', 'm'],
    ['c', 'h'], ['ch', 'ec'], ['chec', 'k'], [' ', 'check'], [' ', 'human'], ['h', 'u'], ['hu', 'm'], ['hum', 'an'],
    ['r', 'is'], ['ris', 'k'], [' ', 'risk'], ['a', 'u'], ['au', 'to'], ['auto', 'n'], ['auton', 'o'], ['autono', 'm'], ['autonom', 'y'],
    ['t', 'ra'], ['tra', 'ce'], [' ', 'trace'], ['e', 'v'], ['ev', 'al'], ['eval', 's'], [' ', 'eval'],
    ['t', 'oo'], ['too', 'l'], ['tool', 's'], [' ', 'tool'], [' ', 'tools'],
    ['m', 'em'], ['mem', 'or'], ['memor', 'y'], [' ', 'memory'], ['k', 'e'], ['ke', 'y'],
    ['c', 'a'], ['ca', 'ch'], ['cach', 'e'], [' ', 'cache'], ['a', 'tt'], ['att', 'en'], ['atten', 'tion'],
    ['p', 'ro'], ['pro', 'm'], ['prom', 'p'], ['promp', 't'], [' ', 'prompt'],
    ['s', 'te'], ['ste', 'p'], [' ', 'step'], ['o', 'u'], ['ou', 'tp'], ['outp', 'u'], ['outpu', 't'],
    ['w', 'or'], ['wor', 'k'], [' ', 'work'], ['g', 'ra'], ['gra', 'p'], ['grap', 'h'], [' ', 'graph'],
  ];

  var encoder = new TextEncoder();
  var decoder = new TextDecoder('utf-8', { fatal: false });

  // Build merge lookup: key = "idA,idB" -> { rank, id, bytes }
  var idToBytes = [];
  var strToId = {};
  for (var b = 0; b < 256; b++) {
    idToBytes.push(new Uint8Array([b]));
  }
  function bytesKey(u8) {
    var out = '';
    for (var i = 0; i < u8.length; i++) out += (i ? ',' : '') + u8[i];
    return out;
  }
  for (var k = 0; k < 256; k++) {
    strToId[bytesKey(idToBytes[k])] = k;
  }

  var mergeMap = {};
  var nextId = 256;
  for (var r = 0; r < MERGES.length; r++) {
    var leftBytes = encoder.encode(MERGES[r][0]);
    var rightBytes = encoder.encode(MERGES[r][1]);
    var idA = strToId[bytesKey(leftBytes)];
    var idB = strToId[bytesKey(rightBytes)];
    if (idA === undefined || idB === undefined) continue;
    var combined = new Uint8Array(leftBytes.length + rightBytes.length);
    combined.set(leftBytes, 0);
    combined.set(rightBytes, leftBytes.length);
    var cKey = bytesKey(combined);
    if (strToId[cKey] !== undefined) continue;
    var pairKey = idA + ',' + idB;
    mergeMap[pairKey] = { rank: r, id: nextId };
    idToBytes.push(combined);
    strToId[cKey] = nextId;
    nextId++;
  }

  function encode(text) {
    var src = String(text || '');
    var rawBytes = encoder.encode(src);
    var ids = [];
    for (var i = 0; i < rawBytes.length; i++) ids.push(rawBytes[i]);

    // Standard greedy BPE merge loop: repeatedly merge the lowest-rank adjacent pair.
    while (ids.length >= 2) {
      var bestRank = Infinity;
      var bestPair = null;
      for (var j = 0; j < ids.length - 1; j++) {
        var m = mergeMap[ids[j] + ',' + ids[j + 1]];
        if (m && m.rank < bestRank) {
          bestRank = m.rank;
          bestPair = [ids[j], ids[j + 1], m.id];
        }
      }
      if (!bestPair) break;
      var merged = [];
      for (var p = 0; p < ids.length; p++) {
        if (p < ids.length - 1 && ids[p] === bestPair[0] && ids[p + 1] === bestPair[1]) {
          merged.push(bestPair[2]);
          p++;
        } else {
          merged.push(ids[p]);
        }
      }
      ids = merged;
    }

    var strictDecoder = new TextDecoder('utf-8', { fatal: true });
    var tokens = ids.map(function (id) {
      var u8 = idToBytes[id];
      var text;
      try {
        text = strictDecoder.decode(u8);
      } catch (_err) {
        var parts = [];
        for (var b = 0; b < u8.length; b++) {
          parts.push('<0x' + u8[b].toString(16).toUpperCase().padStart(2, '0') + '>');
        }
        text = parts.join('');
      }
      return { id: id, text: text, bytes: u8.length };
    });
    var words = src.trim() ? src.trim().split(/\s+/).length : 0;
    return {
      tokens: tokens,
      tokenCount: tokens.length,
      byteCount: rawBytes.length,
      charCount: src.length,
      wordCount: words,
      vocabSize: nextId,
    };
  }

  AE.bpe = { encode: encode };
})(typeof window !== 'undefined' ? window : globalThis);
