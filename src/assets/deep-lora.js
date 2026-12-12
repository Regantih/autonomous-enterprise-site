/* Browser + Node LoRA / QLoRA parameter and memory calculator (pure JS, no network calls). */
(function (g) {
  'use strict';
  var AE = (g.AE = g.AE || {});

  var GIB = 1024 * 1024 * 1024;

  // Model presets verified directly from official technical reports and config.json files.
  var PRESETS = [
    {
      id: 'gemma-2-2b',
      name: 'Gemma 2 2B',
      hiddenSize: 2304,
      intermediateSize: 9216,
      layers: 26,
      heads: 8,
      kvHeads: 4,
      headDim: 256,
      vocabSize: 256128,
      tiedEmbeddings: true,
      normsPerLayer: 4,
      sourceLabel: 'Gemma 2 Technical Report (arXiv:2408.00118, Tables 1 & 2)',
      sourceUrl: 'https://arxiv.org/abs/2408.00118',
    },
    {
      id: 'qwen25-3b',
      name: 'Qwen2.5 3B',
      hiddenSize: 2048,
      intermediateSize: 11008,
      layers: 36,
      heads: 16,
      kvHeads: 2,
      headDim: 128,
      vocabSize: 151936,
      tiedEmbeddings: true,
      normsPerLayer: 2,
      sourceLabel: 'Qwen2.5-3B official config.json',
      sourceUrl: 'https://huggingface.co/Qwen/Qwen2.5-3B/blob/main/config.json',
    },
    {
      id: 'qwen25-7b',
      name: 'Qwen2.5 7B',
      hiddenSize: 3584,
      intermediateSize: 18944,
      layers: 28,
      heads: 28,
      kvHeads: 4,
      headDim: 128,
      vocabSize: 152064,
      tiedEmbeddings: false,
      normsPerLayer: 2,
      sourceLabel: 'Qwen2.5-7B official config.json',
      sourceUrl: 'https://huggingface.co/Qwen/Qwen2.5-7B/blob/main/config.json',
    },
    {
      id: 'olmo2-7b',
      name: 'OLMo 2 7B',
      hiddenSize: 4096,
      intermediateSize: 11008,
      layers: 32,
      heads: 32,
      kvHeads: 32,
      headDim: 128,
      vocabSize: 100352,
      tiedEmbeddings: false,
      normsPerLayer: 2,
      sourceLabel: 'OLMo-2-1124-7B official config.json',
      sourceUrl: 'https://huggingface.co/allenai/OLMo-2-1124-7B/blob/main/config.json',
    },
  ];

  var PROJECTION_KEYS = ['q', 'k', 'v', 'o', 'gate', 'up', 'down'];

  var PRECISION_BYTES = {
    fp16: 2,
    int8: 1,
    nf4: 0.5,
  };

  function posInt(val, fallback) {
    var n = Math.floor(Number(val));
    return Number.isFinite(n) && n >= 1 ? n : fallback;
  }

  function projectionDims(cfg) {
    var d = posInt(cfg.hiddenSize, 2304);
    var m = posInt(cfg.intermediateSize, 9216);
    var h = posInt(cfg.heads, 8);
    var hkv = posInt(cfg.kvHeads, h);
    var hd = posInt(cfg.headDim, Math.max(1, Math.floor(d / h)));
    var qOut = h * hd;
    var kvOut = hkv * hd;
    return {
      q: { dIn: d, dOut: qOut },
      k: { dIn: d, dOut: kvOut },
      v: { dIn: d, dOut: kvOut },
      o: { dIn: qOut, dOut: d },
      gate: { dIn: d, dOut: m },
      up: { dIn: d, dOut: m },
      down: { dIn: m, dOut: d },
    };
  }

  function calculate(opts) {
    var cfg = opts || {};
    var d = posInt(cfg.hiddenSize, 2304);
    var m = posInt(cfg.intermediateSize, 9216);
    var layers = posInt(cfg.layers, 26);
    var heads = posInt(cfg.heads, 8);
    var kvHeads = posInt(cfg.kvHeads, heads);
    var headDim = posInt(cfg.headDim, Math.max(1, Math.floor(d / heads)));
    var vocabSize = posInt(cfg.vocabSize, 256128);
    var tied = Boolean(cfg.tiedEmbeddings);
    var normsPerLayer = posInt(cfg.normsPerLayer, 2);
    var rank = posInt(cfg.rank, 16);
    var precision = PRECISION_BYTES[cfg.precision] ? cfg.precision : 'nf4';
    var baseBytesPerParam = PRECISION_BYTES[precision];

    var rawProjs = Array.isArray(cfg.projections) ? cfg.projections : PROJECTION_KEYS;
    var chosen = [];
    for (var i = 0; i < PROJECTION_KEYS.length; i++) {
      if (rawProjs.indexOf(PROJECTION_KEYS[i]) !== -1) chosen.push(PROJECTION_KEYS[i]);
    }

    var dims = projectionDims({
      hiddenSize: d,
      intermediateSize: m,
      heads: heads,
      kvHeads: kvHeads,
      headDim: headDim,
    });

    // Base model parameter count
    var attnPerLayer =
      dims.q.dIn * dims.q.dOut +
      dims.k.dIn * dims.k.dOut +
      dims.v.dIn * dims.v.dOut +
      dims.o.dIn * dims.o.dOut;
    var mlpPerLayer =
      dims.gate.dIn * dims.gate.dOut +
      dims.up.dIn * dims.up.dOut +
      dims.down.dIn * dims.down.dOut;
    var normParams = (normsPerLayer * layers + 1) * d;
    var nonEmbeddingParams = layers * (attnPerLayer + mlpPerLayer) + normParams;
    var embeddingParams = (tied ? 1 : 2) * vocabSize * d;
    var totalParams = nonEmbeddingParams + embeddingParams;

    // LoRA trainable parameter count
    var loraPerLayer = 0;
    for (var j = 0; j < chosen.length; j++) {
      var p = dims[chosen[j]];
      loraPerLayer += rank * (p.dIn + p.dOut);
    }
    var loraParams = layers * loraPerLayer;
    var loraPercent = totalParams > 0 ? (loraParams / totalParams) * 100 : 0;

    // Memory estimates in bytes (excludes activations, KV cache, and quantization metadata)
    var frozenBaseBytes = totalParams * baseBytesPerParam;
    var fullFtBytes = totalParams * 16; // 2 (bf16 w) + 2 (bf16 grad) + 4 (fp32 master) + 8 (Adam m,v)
    var loraAdapterTrainBytes = loraParams * 16;
    var loraBytes = totalParams * 2 + loraAdapterTrainBytes;
    var qloraBytes = totalParams * 0.5 + loraAdapterTrainBytes;
    var selectedRunBytes = frozenBaseBytes + loraAdapterTrainBytes;

    return {
      config: {
        hiddenSize: d,
        intermediateSize: m,
        layers: layers,
        heads: heads,
        kvHeads: kvHeads,
        headDim: headDim,
        vocabSize: vocabSize,
        tiedEmbeddings: tied,
        normsPerLayer: normsPerLayer,
        rank: rank,
        precision: precision,
        projections: chosen,
      },
      totalParams: totalParams,
      nonEmbeddingParams: nonEmbeddingParams,
      embeddingParams: embeddingParams,
      loraPerLayer: loraPerLayer,
      loraParams: loraParams,
      loraPercent: loraPercent,
      bytes: {
        frozenBase: frozenBaseBytes,
        fullFt: fullFtBytes,
        lora: loraBytes,
        qlora: qloraBytes,
        selectedRun: selectedRunBytes,
      },
      gib: {
        frozenBase: frozenBaseBytes / GIB,
        fullFt: fullFtBytes / GIB,
        lora: loraBytes / GIB,
        qlora: qloraBytes / GIB,
        selectedRun: selectedRunBytes / GIB,
      },
    };
  }

  AE.lora = {
    PRESETS: PRESETS,
    PROJECTION_KEYS: PROJECTION_KEYS,
    PRECISION_BYTES: PRECISION_BYTES,
    GIB: GIB,
    projectionDims: projectionDims,
    calculate: calculate,
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
