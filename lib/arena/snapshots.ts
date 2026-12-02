/**
 * The captured leaderboard snapshots: the top fifteen rows, the highlighted
 * models and the cost frontier for each of the fifteen arenas.
 *
 * These are the figures the source published on the dates below, transcribed
 * from its pages. They are a dated snapshot, not a live feed — every page that
 * shows them says so. Nothing here is interpolated: a cost the source did not
 * publish is `null`, and a category view that was not captured has no entry.
 *
 * Tuples keep the table compact:
 *   row      [rank, model, variant, score, cost, minutes?, tag?]
 *   frontier [model, variant, score, cost]
 */

export type Row = [
  rank: number,
  model: string,
  variant: string,
  score: number,
  cost: number | null,
  minutes?: number,
  tag?: string,
];

export type FrontierPoint = [model: string, variant: string, score: number, cost: number];

export type CalloutKind = "Frontier" | "Daily Driver" | "Efficient" | "Best open model";

export type Callout = {
  kind: CalloutKind;
  /** Model with its variant, as the source writes it. */
  model: string;
  note: string;
};

export type Snapshot = {
  /** Arena path, matching `ARENAS`. */
  path: string;
  /** The date the source showed for these figures. */
  updated: string;
  /** Votes, or sessions for the agent index. */
  metric: number;
  models: number;
  rows: Row[];
  callouts: Callout[];
  frontier: FrontierPoint[];
  /** Models on the leaderboard with too little cost data to plot. */
  notPlotted: number;
};

export const SNAPSHOTS: Record<string, Snapshot> = {
  "chat/text": {
    path: "chat/text",
    updated: "2026-11-22",
    metric: 9241799,
    models: 428,
    rows: [
      [1, "Gemini 4 Carbon", "High", 1527, 0.09],
      [2, "Gemini 4 Argon", "High", 1520, 0.03],
      [3, "Gemini 4 Neon", "xHigh", 1512, 0.08],
      [4, "Muse Wonder", "Max", 1512, 0.1],
      [5, "Claude Opus 5.5", "High", 1507, 0.08],
      [6, "Claude Fable 5", "High", 1504, 0.14],
      [7, "Claude Opus 4.6", "High", 1503, 0.07],
      [8, "Claude Fable 5.2", "Max", 1502, 0.25],
      [9, "Claude Fable 5.1", "Max", 1502, 0.46],
      [10, "Claude Opus 4.7", "High", 1501, 0.06],
      [11, "Gemini 3.8 Flash", "High", 1498, 0.01],
      [12, "Muse Spark 1.3", "Max", 1498, 0.02],
      [13, "Claude Opus 4.6", "", 1496, 0.06],
      [14, "Claude Opus 4.7", "", 1494, 0.06],
      [15, "Muse Spark 1.2", "xHigh", 1493, 0.01],
    ],
    callouts: [
      { kind: "Frontier", model: "Gemini 4 Carbon (High)", note: "1,527 rating. 7 points above rank 2." },
      { kind: "Daily Driver", model: "MiMo-V2.6-Pro", note: "Near-frontier performance at 1/10th the price." },
      { kind: "Efficient", model: "MiMo-V2.6-Flash", note: "Solid performance at 1/100th the price." },
    ],
    frontier: [
      ["Gemini 4 Carbon", "High", 1527, 0.09],
      ["Gemini 4 Argon", "High", 1520, 0.03],
      ["Gemini 3.8 Flash", "High", 1498, 0.01],
      ["MiMo-V2.6-Pro", "", 1481, 0.01],
      ["GLM-5.3-Flash", "", 1476, 0.01],
      ["Muse Ember", "Max", 1471, 0.01],
      ["DeepSeek-V4-Pro", "", 1458, 0.01],
      ["MiMo-V2.6-Flash", "", 1448, 0.01],
      ["DeepSeek-V4-Flash", "", 1436, 0.01],
      ["Granite 4.1 8B", "", 1305, 0.01],
    ],
    notPlotted: 315,
  },

  "chat/vision": {
    path: "chat/vision",
    updated: "2026-11-25",
    metric: 1627093,
    models: 171,
    rows: [
      [1, "Claude Fable 5", "High", 1309, 0.21],
      [2, "Claude Fable 5.2", "Max", 1302, 0.37],
      [3, "Claude Opus 4.7", "", 1299, 0.09],
      [4, "Claude Opus 4.6", "High", 1298, 0.1],
      [5, "Claude Opus 4.7", "High", 1298, 0.1],
      [6, "Qwen3.8-Max", "", 1295, 0.04],
      [7, "Gemini 3.7 Flash", "High", 1294, 0.02],
      [8, "Muse Spark", "", 1294, null],
      [9, "Claude Opus 4.6", "", 1293, 0.09],
      [10, "Muse Spark 1.2", "xHigh", 1293, 0.03],
      [11, "Claude Opus 5.5", "High", 1292, 0.1],
      [12, "Gemini 3.8 Flash", "High", 1292, 0.02],
      [13, "Muse Spark 1.3", "xHigh", 1290, 0.03],
      [14, "GPT-6.1 Sol", "Max", 1289, 0.06],
      [15, "Gemini 3 Pro", "", 1289, null],
    ],
    callouts: [
      { kind: "Frontier", model: "Claude Fable 5 (High)", note: "1,309 rating. 7 points above rank 2." },
      { kind: "Daily Driver", model: "Gemini 3.7 Flash (High)", note: "Near-frontier performance at 1/10th the price." },
      { kind: "Efficient", model: "Gemma 4 31B", note: "Solid performance at 1/100th the price." },
    ],
    frontier: [
      ["Claude Fable 5", "High", 1309, 0.21],
      ["Claude Opus 4.7", "", 1299, 0.09],
      ["Qwen3.8-Max", "", 1295, 0.04],
      ["Gemini 3.7 Flash", "High", 1294, 0.02],
      ["Gemini 3.8 Flash", "High", 1292, 0.02],
      ["Grok 4.5", "", 1280, 0.01],
      ["GLM-5.3-Flash", "", 1274, 0.01],
      ["Muse Ember", "Max", 1268, 0.01],
      ["Gemma 4 31B", "", 1265, 0.01],
    ],
    notPlotted: 96,
  },

  "chat/search": {
    path: "chat/search",
    updated: "2026-11-19",
    metric: 1525100,
    models: 45,
    rows: [
      [1, "Amazon-Web-Search-Agent", "", 1266, null],
      [2, "Qwen3.8-Max", "", 1261, null],
      [3, "GPT-5.6 Sol", "xHigh", 1256, 0.41],
      [4, "Claude Opus 4.6", "Search", 1252, 0.29],
      [5, "GPT-5.5", "Search", 1246, 0.38],
      [6, "Claude Opus 5", "High", 1238, 0.35],
      [7, "Claude Fable 5.1", "High", 1237, 0.53],
      [8, "GPT-6 Astra", "Max", 1231, 0.97],
      [9, "Claude Opus 4.7", "", 1230, 0.21],
      [10, "GPT-6.1 Sol", "Max", 1230, 0.17],
      [11, "Claude Fable 5", "High", 1228, 0.47],
      [12, "ERNIE 5.1", "", 1227, 0.02],
      [13, "Claude Sonnet 4.6", "Search", 1220, 0.13],
      [14, "Grok 4.5", "", 1216, 0.12],
      [15, "Claude Opus 5.5", "Medium", 1214, 0.2],
    ],
    callouts: [
      { kind: "Frontier", model: "Amazon-Web-Search-Agent", note: "1,266 rating. 5 points above rank 2." },
      { kind: "Best open model", model: "Diffbot-Small-XL", note: "81% of the frontier score." },
    ],
    frontier: [
      ["GPT-5.6 Sol", "xHigh", 1256, 0.41],
      ["Claude Opus 4.6", "Search", 1252, 0.29],
      ["Claude Opus 4.7", "", 1230, 0.21],
      ["GPT-6.1 Sol", "Max", 1230, 0.17],
      ["ERNIE 5.1", "", 1227, 0.02],
      ["Gemini 3 Flash", "Grounding", 1195, 0.01],
    ],
    notPlotted: 20,
  },

  "chat/document": {
    path: "chat/document",
    updated: "2026-11-30",
    metric: 577124,
    models: 48,
    rows: [
      [1, "Claude Fable 5.1", "Max", 1514, 1.58],
      [2, "Claude Opus 5", "High", 1509, 0.63],
      [3, "Claude Opus 4.6", "High", 1507, 0.54],
      [4, "Claude Opus 4.6", "", 1506, 0.5],
      [5, "Claude Fable 5", "High", 1496, 1.06],
      [6, "Claude Opus 4.7", "High", 1495, 0.72],
      [7, "Claude Opus 4.7", "", 1495, 0.71],
      [8, "GPT-5.5", "High", 1485, 0.35],
      [9, "Gemini 3.8 Flash", "High", 1484, 0.05],
      [10, "Claude Sonnet 4.6", "", 1482, 0.3],
      [11, "GPT-5.5", "", 1481, 0.28],
      [12, "GPT-5.6 Sol", "xHigh", 1480, 0.41],
      [13, "Gemini 3.7 Flash", "High", 1479, 0.04],
      [14, "Claude Opus 4.8", "High", 1474, 0.72],
      [15, "GPT-5.4", "", 1472, 0.12],
    ],
    callouts: [
      { kind: "Frontier", model: "Claude Fable 5.1 (Max)", note: "1,514 rating. 5 points above rank 2." },
      { kind: "Daily Driver", model: "Gemini 3.8 Flash (High)", note: "Near-frontier performance at 1/10th the price." },
      { kind: "Efficient", model: "MiniMax-M3", note: "Solid performance at 1/100th the price." },
    ],
    frontier: [
      ["Claude Fable 5.1", "Max", 1514, 1.58],
      ["Claude Opus 5", "High", 1509, 0.63],
      ["Claude Opus 4.6", "High", 1507, 0.54],
      ["Claude Opus 4.6", "", 1506, 0.5],
      ["GPT-5.5", "High", 1485, 0.35],
      ["Gemini 3.8 Flash", "High", 1484, 0.05],
      ["Gemini 3.7 Flash", "High", 1479, 0.04],
      ["GPT-5.6 Luna", "xHigh", 1454, 0.03],
      ["MiniMax-M3", "", 1437, 0.01],
      ["Gemma 4 31B", "", 1435, 0.01],
    ],
    notPlotted: 6,
  },

  "code/webdev": {
    path: "code/webdev",
    updated: "2026-11-23",
    metric: 1047754,
    models: 164,
    rows: [
      [1, "Claude Fable 5.2", "xHigh", 1822, 11.89],
      [2, "Claude Opus 5.5", "Max", 1820, 8.94],
      [3, "Claude Sonnet 5.5", "xHigh", 1773, 3.03],
      [4, "Gemini 4 Carbon", "High", 1769, 3.06],
      [5, "Gemini 4 Neon", "xHigh", 1765, 2.46],
      [6, "GPT-6 Astra", "Max", 1764, 9.53],
      [7, "GPT-6.2 Astra", "Max", 1761, 5.49],
      [8, "GPT-6.2 Sol", "Max", 1755, 1.48],
      [9, "Qwen4-Max", "xHigh", 1752, 3.43],
      [10, "GPT-6.1 Sol", "Max", 1745, 1.82],
      [11, "Claude Fable 5.1", "Max", 1742, 11.53],
      [12, "Muse Wonder Full", "Max", 1724, null],
      [13, "MAI-Code-2.1", "AutoEval", 1723, null],
      [14, "Claude Sonnet 5.5", "High", 1715, 1.29],
      [15, "Gemini 4 Hydrogen", "xHigh", 1701, 1.21],
    ],
    callouts: [
      { kind: "Frontier", model: "Claude Fable 5.2 (xHigh)", note: "1,822 rating. 2 points above rank 2." },
      { kind: "Daily Driver", model: "GPT-6.1 Terra (Max)", note: "Near-frontier performance at 1/10th the price." },
      {
        kind: "Efficient",
        model: "DeepSeek-V4.1-Flash-20261017 (Max)",
        note: "Solid performance at 1/100th the price.",
      },
    ],
    frontier: [
      ["Claude Fable 5.2", "xHigh", 1822, 11.89],
      ["Claude Opus 5.5", "Max", 1820, 8.94],
      ["Claude Sonnet 5.5", "xHigh", 1773, 3.03],
      ["Gemini 4 Neon", "xHigh", 1765, 2.46],
      ["GPT-6.2 Sol", "Max", 1755, 1.48],
      ["Claude Sonnet 5.5", "High", 1715, 1.29],
      ["Gemini 4 Hydrogen", "xHigh", 1701, 1.21],
      ["GPT-6.1 Terra", "Max", 1686, 0.7],
      ["DeepSeek-V4.1-Flash-20261017", "Max", 1659, 0.11],
      ["MiMo-V2.6-Flash", "", 1637, 0.05],
      ["Muse Ember", "Max", 1607, 0.03],
      ["MiMo-V2.5", "", 1438, 0.02],
      ["Gemma 4 31B", "", 1371, 0.01],
      ["Granite 4.1 8B", "", 1193, 0.01],
    ],
    notPlotted: 49,
  },

  "code/image-to-webdev": {
    path: "code/image-to-webdev",
    updated: "2026-11-30",
    metric: 228515,
    models: 73,
    rows: [
      [1, "Claude Opus 5.5", "Max", 1765, 7.68],
      [2, "Claude Sonnet 5.5", "xHigh", 1744, 2.47],
      [3, "Claude Fable 5.1", "Max", 1724, 9.8],
      [4, "GPT-6 Astra", "Max", 1718, 9.64],
      [5, "GPT-6.1 Sol", "Max", 1699, 2.34],
      [6, "GPT-6.1 Terra", "Max", 1684, 0.97],
      [7, "Qwen4-Max", "xHigh", 1676, 6.75],
      [8, "Claude Opus 5", "Max", 1664, 4.86],
      [9, "GPT-6 Sol", "Max", 1662, 2.01],
      [10, "Qwen3.8-Max", "0902", 1639, null],
      [11, "Muse Spark 1.3", "Max", 1635, 1.16],
      [12, "Kimi K3.1 Pro", "Max", 1633, 1.15],
      [13, "Hy4", "", 1621, 0.41],
      [14, "Claude Fable 5", "High", 1620, 4.2],
      [15, "Qwen3.8-Max", "", 1616, 2.77],
    ],
    callouts: [
      { kind: "Frontier", model: "Claude Opus 5.5 (Max)", note: "1,765 rating. 21 points above rank 2." },
      { kind: "Daily Driver", model: "Hy4", note: "Near-frontier performance at 1/10th the price." },
      {
        kind: "Efficient",
        model: "DeepSeek-V4.1-Flash-20260910 (Max)",
        note: "Solid performance at 1/100th the price.",
      },
    ],
    frontier: [
      ["Claude Opus 5.5", "Max", 1765, 7.68],
      ["Claude Sonnet 5.5", "xHigh", 1744, 2.47],
      ["GPT-6.1 Sol", "Max", 1699, 2.34],
      ["GPT-6.1 Terra", "Max", 1684, 0.97],
      ["Hy4", "", 1621, 0.41],
      ["DeepSeek-V4.1-Flash-20260910", "Max", 1610, 0.06],
      ["MiMo-V2.6-Flash", "", 1592, 0.05],
      ["Muse Ember", "Max", 1566, 0.04],
    ],
    notPlotted: 9,
  },

  "image/text-to-image": {
    path: "image/text-to-image",
    updated: "2026-11-29",
    metric: 7167079,
    models: 88,
    rows: [
      [1, "GPT-Image-2.5 Sunburst", "", 1430, 0.04],
      [2, "GPT-Image-2.6 Sunburst", "Medium", 1414, 0.05],
      [3, "GPT-Image-2.5 Flare", "", 1397, 0.04],
      [4, "GPT-Image-2", "Medium", 1382, 0.04],
      [5, "MAI-Image-2.7", "", 1378, 0.03],
      [6, "GPT-Image-2.6 Flare", "Medium", 1377, 0.02],
      [7, "MAI-Image-2.6", "", 1329, 0.09],
      [8, "Grok Imagine Image 2.0", "", 1318, 0.04],
      [9, "Gemini Nano Banana 2.1", "", 1305, 0.05],
      [10, "Reve 2.1", "", 1302, 0.02],
      [11, "Seedream 5.5", "", 1296, 0.02],
      [12, "Grok Imagine Image 2.0", "20260801", 1289, 0.06],
      [13, "Reve 2.0", "", 1268, 0.02],
      [14, "Muse Image", "", 1265, 0.01],
      [15, "Gemini 3.1 Flash Image", "nano-banana-2, Web Search", 1257, 0.07],
    ],
    callouts: [
      { kind: "Frontier", model: "GPT-Image-2.5 Sunburst", note: "1,430 rating. 16 points above rank 2." },
      { kind: "Best open model", model: "Qwen-Image-2.1", note: "86% of the frontier score." },
    ],
    frontier: [
      ["GPT-Image-2.5 Sunburst", "", 1430, 0.04],
      ["GPT-Image-2.5 Flare", "", 1397, 0.04],
      ["MAI-Image-2.7", "", 1378, 0.03],
      ["GPT-Image-2.6 Flare", "Medium", 1377, 0.02],
      ["Seedream 5.5", "", 1296, 0.02],
      ["Muse Image", "", 1265, 0.01],
      ["Krea 2 Turbo", "", 1115, 0.01],
      ["Recraft V4.1 Flash", "", 1099, 0.01],
      ["P-Image", "", 1033, 0.01],
    ],
    notPlotted: 31,
  },

  "image/image-edit/single-image": {
    path: "image/image-edit/single-image",
    updated: "2026-11-29",
    metric: 32522906,
    models: 65,
    rows: [
      [1, "GPT-Image-2.5 Sunburst", "", 1519, 0.05],
      [2, "GPT-Image-2.5 Flare", "", 1484, 0.05],
      [3, "GPT-Image-2.6 Sunburst", "Medium", 1480, 0.05],
      [4, "MAI-Image-2.7", "", 1472, 0.03],
      [5, "GPT-Image-2", "Medium", 1461, 0.06],
      [6, "GPT-Image-2.6 Flare", "Medium", 1458, 0.03],
      [7, "Grok Imagine Image 2.0", "", 1438, 0.06],
      [8, "MAI-Image-2.6", "", 1427, 0.09],
      [9, "Grok Imagine Image 2.0", "20260801", 1419, 0.06],
      [10, "Gemini Nano Banana 2.1", "", 1417, 0.05],
      [11, "Seedream 5.5", "", 1415, 0.02],
      [12, "Krea 3 Ultra", "", 1411, null],
      [13, "Muse Image", "", 1400, 0.01],
      [14, "MAI-Image-2.5", "", 1400, 0.05],
      [15, "Seedream 5.0 Pro", "", 1392, 0.07],
    ],
    callouts: [
      { kind: "Frontier", model: "GPT-Image-2.5 Sunburst", note: "1,519 rating. 35 points above rank 2." },
      { kind: "Best open model", model: "Qwen-Image-2.1", note: "90% of the frontier score." },
    ],
    frontier: [
      ["GPT-Image-2.5 Sunburst", "", 1519, 0.05],
      ["GPT-Image-2.5 Flare", "", 1484, 0.05],
      ["GPT-Image-2.6 Sunburst", "Medium", 1480, 0.05],
      ["MAI-Image-2.7", "", 1472, 0.03],
      ["GPT-Image-2.6 Flare", "Medium", 1458, 0.03],
      ["Seedream 5.5", "", 1415, 0.02],
      ["Muse Image", "", 1400, 0.01],
    ],
    notPlotted: 18,
  },

  "image/image-edit/multi-image": {
    path: "image/image-edit/multi-image",
    updated: "2026-11-29",
    metric: 9907755,
    models: 50,
    rows: [
      [1, "GPT-Image-2.5 Sunburst", "", 1527, 0.06],
      [2, "GPT-Image-2.6 Sunburst", "Medium", 1488, 0.05],
      [3, "GPT-Image-2.5 Flare", "", 1475, 0.06],
      [4, "GPT-Image-2", "Medium", 1455, 0.07],
      [5, "MAI-Image-2.7", "", 1451, 0.03],
      [6, "GPT-Image-2.6 Flare", "Medium", 1441, 0.04],
      [7, "Krea 3 Ultra", "", 1431, null],
      [8, "Seedream 5.5", "", 1430, 0.02],
      [9, "Gemini Nano Banana 2.1", "", 1417, 0.05],
      [10, "Seedream 5.0 Pro", "", 1412, 0.07],
      [11, "Muse Image", "", 1399, 0.01],
      [12, "Gemini 3.1 Flash Image", "nano-banana-2, Web Search", 1372, 0.07],
      [13, "Gemini 3 Pro Image Preview", "nano-banana-pro", 1366, null],
      [14, "MiniMax H3-Image", "", 1365, null],
      [15, "Gemini 3 Pro Image", "nano-banana-pro, 2K", 1364, 0.14],
    ],
    callouts: [
      { kind: "Frontier", model: "GPT-Image-2.5 Sunburst", note: "1,527 rating. 39 points above rank 2." },
      { kind: "Best open model", model: "MiniMax H3-Image", note: "89% of the frontier score." },
    ],
    frontier: [
      ["GPT-Image-2.5 Sunburst", "", 1527, 0.06],
      ["GPT-Image-2.6 Sunburst", "Medium", 1488, 0.05],
      ["MAI-Image-2.7", "", 1451, 0.03],
      ["Seedream 5.5", "", 1430, 0.02],
      ["Muse Image", "", 1399, 0.01],
    ],
    notPlotted: 15,
  },

  "video/text-to-video": {
    path: "video/text-to-video",
    updated: "2026-11-30",
    metric: 983988,
    models: 51,
    rows: [
      [1, "Gemini Omni 1.2 Flash", "", 1541, 0.7],
      [2, "Gemini Omni 1.1 Flash", "", 1514, 1.0],
      [3, "gemini-omni-flash", "", 1511, 1.0],
      [4, "kling-4.0-20261103", "", 1505, 1.54],
      [5, "Grok Imagine Video 1.5", "", 1487, 0.96],
      [6, "Dreamina Seedance 2.5", "720p", 1487, 2.31],
      [7, "Dreamina Seedance 2.0", "720p", 1480, 1.66],
      [8, "Wan 3.0", "", 1476, 2.0],
      [9, "Muse Video", "", 1458, null],
      [10, "SkyReels V4", "", 1458, 1.2],
      [11, "MiniMax H3", "", 1456, 0.8],
      [12, "FLUX 3 Video", "", 1456, 0.85],
      [13, "HappyHorse 1.0", "", 1428, 1.4],
      [14, "Sora 2 Pro", "", 1368, 0.8],
      [15, "Veo 3.1", "Audio", 1364, 3.2],
    ],
    callouts: [
      { kind: "Frontier", model: "Gemini Omni 1.2 Flash", note: "1,541 rating. 27 points above rank 2." },
      { kind: "Best open model", model: "MiniMax H3", note: "95% of the frontier score." },
    ],
    frontier: [
      ["Gemini Omni 1.2 Flash", "", 1541, 0.7],
      ["Grok Imagine Video", "720p", 1340, 0.56],
      ["Wan 2.6", "", 1325, 0.45],
      ["Seedance 1.5 Pro", "", 1257, 0.42],
      ["P-Video", "", 1207, 0.32],
    ],
    notPlotted: 22,
  },

  "video/image-to-video": {
    path: "video/image-to-video",
    updated: "2026-11-30",
    metric: 2699223,
    models: 51,
    rows: [
      [1, "Gemini Omni 1.2 Flash", "", 1510, 0.7],
      [2, "kling-4.0-20261103", "", 1498, 1.54],
      [3, "MiniMax H3", "", 1495, 1.3],
      [4, "Dreamina Seedance 2.5", "720p", 1495, 2.31],
      [5, "Gemini Omni 1.1 Flash", "", 1488, 1.0],
      [6, "Wan 3.0", "", 1483, 2.0],
      [7, "Dreamina Seedance 2.0", "720p", 1479, 1.51],
      [8, "SkyReels V4", "", 1477, 1.2],
      [9, "gemini-omni-flash", "", 1466, 1.0],
      [10, "HiDream-O1-Video-1.0", "", 1457, 0.97],
      [11, "Grok Imagine Video 1.5", "720p", 1453, 1.12],
      [12, "FLUX 3 Video", "20260811", 1451, 0.85],
      [13, "HappyHorse 1.0", "", 1443, 1.4],
      [14, "Wan 2.7", "", 1429, 0.8],
      [15, "Grok Imagine Video", "720p", 1410, 0.56],
    ],
    callouts: [
      { kind: "Frontier", model: "Gemini Omni 1.2 Flash", note: "1,510 rating. 12 points above rank 2." },
      { kind: "Best open model", model: "MiniMax H3", note: "99% of the frontier score." },
    ],
    frontier: [
      ["Gemini Omni 1.2 Flash", "", 1510, 0.7],
      ["Grok Imagine Video", "720p", 1410, 0.56],
      ["Seedance 1.5 Pro", "", 1307, 0.42],
      ["Hailuo 2.3", "", 1263, 0.34],
      ["P-Video", "", 1240, 0.32],
    ],
    notPlotted: 23,
  },

  "video/video-edit": {
    path: "video/video-edit",
    updated: "2026-11-10",
    metric: 55880,
    models: 12,
    rows: [
      [1, "Wan 3.0", "", 1424, 2.0],
      [2, "Dreamina Seedance 2.5", "720p", 1419, 2.31],
      [3, "Gemini Omni 1.2 Flash", "", 1396, 0.7],
      [4, "gemini-omni-flash", "", 1380, 1.0],
      [5, "MiniMax H3", "", 1378, 1.3],
      [6, "Dreamina Seedance 2.0", "720p", 1368, 1.51],
      [7, "SkyReels V4", "", 1364, 1.2],
      [8, "HappyHorse 1.0", "", 1306, 1.12],
      [9, "Kling O3 Pro", "", 1266, 1.68],
      [10, "Grok Imagine Video", "", 1250, 0.56],
      [11, "Kling O1 Pro", "", 1190, 1.34],
      [12, "Runway Gen-4 Aleph", "", 1182, 0.91],
    ],
    callouts: [
      { kind: "Frontier", model: "Wan 3.0", note: "1,424 rating. 5 points above rank 2." },
      { kind: "Best open model", model: "MiniMax H3", note: "97% of the frontier score." },
    ],
    frontier: [
      ["Wan 3.0", "", 1424, 2.0],
      ["Gemini Omni 1.2 Flash", "", 1396, 0.7],
      ["Grok Imagine Video", "", 1250, 0.56],
    ],
    notPlotted: 0,
  },

  agent: {
    path: "agent",
    updated: "2026-11-22",
    metric: 3175883,
    models: 69,
    rows: [
      [1, "Claude Fable 5.2", "Max", 1449, 17.97, 37.9],
      [2, "Claude Opus 5.5", "Max", 1342, 7.21, 17.7],
      [3, "Gemini 4 Neon", "xHigh", 1331, 2.96, 12.5, "Preliminary"],
      [4, "Gemini 4 Carbon", "High", 1304, 2.87, 18.5],
      [5, "Claude Sonnet 5.5", "Max", 1292, 5.21, 23.3],
      [6, "GPT-6 Astra", "Max", 1284, 10.25, 16.1],
      [7, "Claude Opus 5.5", "High", 1275, 2.49, 4.6],
      [8, "GPT-6.2 Astra", "Max", 1275, 4.74, 14.7],
      [9, "Gemini 4 Hydrogen", "xHigh", 1272, 1.55, 9.3, "Preliminary"],
      [10, "Claude Fable 5.1", "Max", 1265, 10.48, 12.8],
      [11, "GPT-6.2 Sol", "Max", 1241, 1.26, 9.5],
      [12, "GPT-6.1 Sol", "Max", 1237, 1.46, 12.4],
      [13, "GPT-6.1 Terra", "Max", 1230, 1.13, 14],
      [14, "Gemini 4 Argon", "High", 1229, 1.43, 12.9],
      [15, "Claude Sonnet 5.5", "High", 1202, 0.8, 2.8],
    ],
    callouts: [
      { kind: "Frontier", model: "Claude Fable 5.2 (Max)", note: "1,449 on the index. 107 points above rank 2." },
      { kind: "Daily Driver", model: "Gemini 4 Hydrogen (xHigh)", note: "Near-frontier performance at 1/10th the price." },
      {
        kind: "Efficient",
        model: "DeepSeek-V4.1-Flash-20261017 (Max)",
        note: "Solid performance at 1/100th the price.",
      },
    ],
    frontier: [
      ["Claude Fable 5.2", "Max", 1449, 17.97],
      ["Claude Opus 5.5", "Max", 1342, 7.21],
      ["Gemini 4 Neon", "xHigh", 1331, 2.96],
      ["Gemini 4 Carbon", "High", 1304, 2.87],
      ["Claude Opus 5.5", "High", 1275, 2.49],
      ["Gemini 4 Hydrogen", "xHigh", 1272, 1.55],
      ["GPT-6.2 Sol", "Max", 1241, 1.26],
      ["GPT-6.1 Terra", "Max", 1230, 1.13],
      ["Claude Sonnet 5.5", "High", 1202, 0.8],
      ["GPT-6.1 Terra", "Medium", 1201, 0.45],
      ["Hy4", "", 1176, 0.4],
      ["GPT-6.1 Terra", "Medium", 1153, 0.19],
      ["DeepSeek-V4.1-Flash-20261017", "Max", 1108, 0.17],
      ["GPT-6 Luna", "Max", 1100, 0.11],
      ["Muse Ember", "Max", 1093, 0.02],
      ["GPT-6 Luna", "Low", 1010, 0.01],
    ],
    notPlotted: 5,
  },
};

export function getSnapshot(path: string): Snapshot | undefined {
  return SNAPSHOTS[path];
}

/** A snapshot that must exist: every arena has one, and a missing one is a mistake in this file. */
export function requireSnapshot(path: string): Snapshot {
  const snapshot = SNAPSHOTS[path];
  if (!snapshot) throw new Error(`Missing snapshot for "${path}"`);
  return snapshot;
}
