(function() {
  'use strict';

  var hash2 = function(x, z, seed) {
    var s = seed || 12345;
    x = x || 0;
    z = z || 0;
    s = (s << 13) ^ s;
    s = (s << 17) ^ s;
    s = (s << 19) ^ s;
    var h = Math.sin(s + x * 12.9898 + z * 78.233) * 43758.5453123;
    return h - Math.floor(h);
  };

  var biomePalette = function(biome) {
    var b = biome || 'kuralis';
    var palettes = {
      kuralis: {
        canopyBase: [0.18, 0.42, 0.28],
        canopyTip: [0.22, 0.52, 0.35],
        trunk: [0.28, 0.18, 0.12],
        grassBase: [0.35, 0.58, 0.32],
        grassTip: [0.42, 0.68, 0.38]
      },
      suralis: {
        canopyBase: [0.34, 0.36, 0.18],
        canopyTip: [0.48, 0.46, 0.22],
        trunk: [0.32, 0.22, 0.15],
        grassBase: [0.42, 0.38, 0.18],
        grassTip: [0.58, 0.50, 0.24]
      },
      talavai: {
        canopyBase: [0.20, 0.36, 0.22],
        canopyTip: [0.28, 0.46, 0.26],
        trunk: [0.30, 0.20, 0.14],
        grassBase: [0.32, 0.46, 0.24],
        grassTip: [0.42, 0.56, 0.30]
      },
      centralis: {
        canopyBase: [0.32, 0.30, 0.20],
        canopyTip: [0.44, 0.38, 0.24],
        trunk: [0.28, 0.20, 0.14],
        grassBase: [0.40, 0.34, 0.22],
        grassTip: [0.52, 0.44, 0.28]
      },
      mangue: {
        canopyBase: [0.12, 0.28, 0.18],
        canopyTip: [0.16, 0.36, 0.22],
        trunk: [0.24, 0.14, 0.08],
        grassBase: [0.22, 0.34, 0.18],
        grassTip: [0.30, 0.44, 0.22]
      },
      kura: {
        canopyBase: [0.16, 0.26, 0.22],
        canopyTip: [0.24, 0.34, 0.28],
        trunk: [0.24, 0.18, 0.15],
        grassBase: [0.26, 0.32, 0.24],
        grassTip: [0.34, 0.40, 0.30]
      }
    };
    var p = palettes[b] || palettes.kuralis;
    return {
      canopyBase: p.canopyBase.slice(),
      canopyTip: p.canopyTip.slice(),
      trunk: p.trunk.slice(),
      grassBase: p.grassBase.slice(),
      grassTip: p.grassTip.slice()
    };
  };

  var generateTreeCluster = function(seed, biome, heightM) {
    var s = seed || 12345;
    var p = biomePalette(biome);
    var h = heightM || 8.0;
    var trunkRBottom = 0.12 + hash2(s, 1, 0) * 0.15;
    var trunkRTop = 0.08 + hash2(s, 2, 0) * 0.10;
    var lobeCount = 3 + Math.floor(hash2(s, 3, 0) * 3);
    var lobes = [];

    for (var i = 0; i < lobeCount; i++) {
      var angle = (i / lobeCount) * Math.PI * 2 + hash2(s, 4 + i, 0) * Math.PI * 2;
      var dist = 2.5 + hash2(s, 5 + i, 0) * 3.5;
      var ox = Math.cos(angle) * dist;
      var oy = hash2(s, 6 + i, 0) * 1.5 - 0.75;
      var oz = Math.sin(angle) * dist;
      var rx = 1.2 + hash2(s, 7 + i, 0) * 0.8;
      var ry = 0.8 + hash2(s, 8 + i, 0) * 0.6;
      var rz = 0.6 + hash2(s, 9 + i, 0) * 0.5;
      var tint = 0.82 + hash2(s, 10 + i, 0) * 0.32;
      lobes.push({ ox: ox, oy: oy, oz: oz, rx: rx, ry: ry, rz: rz, tint: tint });
    }

    return {
      trunk: { rBottom: trunkRBottom, rTop: trunkRTop, h: h },
      lobes: lobes
    };
  };

  var allowGrass = function(localX, localZ, streetDistM, lotDistM) {
    return !(streetDistM < 4.5) && !(lotDistM < 2.2);
  };

  var grassBladeProfile = function(seed, biome) {
    var s = seed || 12345;
    var p = biomePalette(biome);
    var heightM = 0.22 + hash2(s, 1, 0) * 0.36;
    var widthM = 0.06 + hash2(s, 2, 0) * 0.07;
    var bend = 0.08 + hash2(s, 3, 0) * 0.18;
    var baseColor = p.grassBase;
    var tipColor = p.grassTip;
    return { heightM: heightM, widthM: widthM, bend: bend, baseColor: baseColor, tipColor: tipColor };
  };

  var buildHorizonRing = function(seed, count, minRadiusM, maxRadiusM, biome) {
    var s = seed || 12345;
    var p = biomePalette(biome);
    var result = [];

    for (var i = 0; i < count; i++) {
      var angle = (i / count) * Math.PI * 2 + hash2(s, i, 0) * Math.PI * 2;
      var radius = minRadiusM + hash2(s, i + 100, 0) * (maxRadiusM - minRadiusM);
      var ox = Math.cos(angle) * radius;
      var oz = Math.sin(angle) * radius;
      var scale = 0.6 + hash2(s, i + 200, 0) * 0.4;
      var cluster = generateTreeCluster(s + i * 31, biome, 4.0 + hash2(s, i + 300, 0) * 3.0);
      var canopyColor = [
        p.canopyBase[0] + (p.canopyTip[0] - p.canopyBase[0]) * hash2(s, i + 400, 0),
        p.canopyBase[1] + (p.canopyTip[1] - p.canopyBase[1]) * hash2(s, i + 401, 0),
        p.canopyBase[2] + (p.canopyTip[2] - p.canopyBase[2]) * hash2(s, i + 402, 0)
      ];

      result.push({
        x: ox,
        z: oz,
        scale: scale,
        lobes: cluster.lobes,
        color: canopyColor
      });
    }

    return result;
  };

  var TalaroaFlora = {
    hash2: hash2,
    biomePalette: biomePalette,
    generateTreeCluster: generateTreeCluster,
    allowGrass: allowGrass,
    grassBladeProfile: grassBladeProfile,
    buildHorizonRing: buildHorizonRing
  };

  if (typeof globalThis !== 'undefined') {
    globalThis.TalaroaFlora = TalaroaFlora;
  }

})();
