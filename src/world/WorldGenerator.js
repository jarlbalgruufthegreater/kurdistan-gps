/**
 * World Generation System - Complete Minecraft Overworld terrain generation
 * Implements biomes, caves, structures, ores, and all terrain features
 */

import { BlockType } from '../core/BlockTypes.js';
import { Chunk, CHUNK_SIZE, CHUNK_HEIGHT } from './Chunk.js';

// Noise parameters matching Minecraft's terrain generation
const NOISE_SCALE_X = 1 / 684.412;
const NOISE_SCALE_Z = 1 / 684.412;
const NOISE_SCALE_Y = 1 / 512;
const DETAIL_SCALE = 0.07;
const BASE_DETAIL = 0.1;

/**
 * Simplex Noise implementation for terrain generation
 */
class SimplexNoise {
  constructor(seed = Math.random() * 10000) {
    this.p = new Uint8Array(512);
    this.perm = new Uint8Array(512);
    this.permMod12 = new Uint8Array(512);
    
    // Initialize permutation table with seed
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      p[i] = i;
    }
    
    // Shuffle based on seed
    let s = seed;
    for (let i = 255; i > 0; i--) {
      s = (s * 16807) % 2147483647;
      const j = s % (i + 1);
      [p[i], p[j]] = [p[j], p[i]];
    }
    
    for (let i = 0; i < 512; i++) {
      this.p[i] = p[i & 255];
      this.perm[i] = this.p[i];
      this.permMod12[i] = this.perm[i] % 12;
    }
  }
  
  dot(g, x, y) {
    return g[0] * x + g[1] * y;
  }
  
  dot3(g, x, y, z) {
    return g[0] * x + g[1] * y + g[2] * z;
  }
  
  noise2D(xin, yin) {
    const G2 = (3.0 - Math.sqrt(3.0)) / 6.0;
    const F2 = 0.5 * (Math.sqrt(3.0) - 1.0);
    
    const grad3 = [
      [1, 1], [-1, 1], [1, -1], [-1, -1],
      [1, 0], [-1, 0], [1, 0], [-1, 0],
      [0, 1], [0, -1], [0, 1], [0, -1]
    ];
    
    let n0, n1, n2;
    
    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s);
    const j = Math.floor(yin + s);
    
    const t = (i + j) * G2;
    const X0 = i - t;
    const Y0 = j - t;
    const x0 = xin - X0;
    const y0 = yin - Y0;
    
    let i1, j1;
    if (x0 > y0) {
      i1 = 1; j1 = 0;
    } else {
      i1 = 0; j1 = 1;
    }
    
    const x1 = x0 - i1 + G2;
    const y1 = y0 - j1 + G2;
    const x2 = x0 - 1.0 + 2.0 * G2;
    const y2 = y0 - 1.0 + 2.0 * G2;
    
    const ii = i & 255;
    const jj = j & 255;
    const gi0 = this.permMod12[ii + this.perm[jj]];
    const gi1 = this.permMod12[ii + i1 + this.perm[jj + j1]];
    const gi2 = this.permMod12[ii + 1 + this.perm[jj + 1]];
    
    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 < 0) {
      n0 = 0.0;
    } else {
      t0 *= t0;
      n0 = t0 * t0 * this.dot(grad3[gi0], x0, y0);
    }
    
    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 < 0) {
      n1 = 0.0;
    } else {
      t1 *= t1;
      n1 = t1 * t1 * this.dot(grad3[gi1], x1, y1);
    }
    
    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 < 0) {
      n2 = 0.0;
    } else {
      t2 *= t2;
      n2 = t2 * t2 * this.dot(grad3[gi2], x2, y2);
    }
    
    return 70.0 * (n0 + n1 + n2);
  }
  
  noise3D(xin, yin, zin) {
    const G3 = 1.0 / 6.0;
    const F3 = 1.0 / 3.0;
    
    const grad3 = [
      [0, 1, 1], [0, 1, -1], [0, -1, 1], [0, -1, -1],
      [1, 0, 1], [1, 0, -1], [-1, 0, 1], [-1, 0, -1],
      [1, 1, 0], [1, -1, 0], [-1, 1, 0], [-1, -1, 0],
      [1, -1, 0], [-1, -1, 0], [1, 1, 0], [-1, 1, 0]
    ];
    
    let n0, n1, n2, n3;
    
    const s = (xin + yin + zin) * F3;
    const i = Math.floor(xin + s);
    const j = Math.floor(yin + s);
    const k = Math.floor(zin + s);
    
    const t = (i + j + k) * G3;
    const X0 = i - t;
    const Y0 = j - t;
    const Z0 = k - t;
    const x0 = xin - X0;
    const y0 = yin - Y0;
    const z0 = zin - Z0;
    
    let i1, j1, k1, i2, j2, k2;
    
    if (x0 >= y0) {
      if (y0 >= z0) {
        i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0;
      } else if (x0 >= z0) {
        i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1;
      } else {
        i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1;
      }
    } else {
      if (y0 < z0) {
        i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1;
      } else if (x0 < z0) {
        i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1;
      } else {
        i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0;
      }
    }
    
    const x1 = x0 - i1 + G3;
    const y1 = y0 - j1 + G3;
    const z1 = z0 - k1 + G3;
    const x2 = x0 - i2 + 2.0 * G3;
    const y2 = y0 - j2 + 2.0 * G3;
    const z2 = z0 - k2 + 2.0 * G3;
    const x3 = x0 - 1.0 + 3.0 * G3;
    const y3 = y0 - 1.0 + 3.0 * G3;
    const z3 = z0 - 1.0 + 3.0 * G3;
    
    const ii = i & 255;
    const jj = j & 255;
    const kk = k & 255;
    
    const gi0 = this.permMod12[ii + this.perm[jj + this.perm[kk]]];
    const gi1 = this.permMod12[ii + i1 + this.perm[jj + j1 + this.perm[kk + k1]]];
    const gi2 = this.permMod12[ii + i2 + this.perm[jj + j2 + this.perm[kk + k2]]];
    const gi3 = this.permMod12[ii + 1 + this.perm[jj + 1 + this.perm[kk + 1]]];
    
    let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
    if (t0 < 0) {
      n0 = 0.0;
    } else {
      t0 *= t0;
      n0 = t0 * t0 * this.dot3(grad3[gi0], x0, y0, z0);
    }
    
    let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
    if (t1 < 0) {
      n1 = 0.0;
    } else {
      t1 *= t1;
      n1 = t1 * t1 * this.dot3(grad3[gi1], x1, y1, z1);
    }
    
    let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
    if (t2 < 0) {
      n2 = 0.0;
    } else {
      t2 *= t2;
      n2 = t2 * t2 * this.dot3(grad3[gi2], x2, y2, z2);
    }
    
    let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
    if (t3 < 0) {
      n3 = 0.0;
    } else {
      t3 *= t3;
      n3 = t3 * t3 * this.dot3(grad3[gi3], x3, y3, z3);
    }
    
    return 32.0 * (n0 + n1 + n2 + n3);
  }
}

/**
 * Biome definitions with all Overworld biomes
 */
export const BiomeType = {
  PLAINS: 0,
  DESERT: 1,
  MOUNTAINS: 2,
  FOREST: 3,
  TAIGA: 4,
  SWAMP: 5,
  RIVER: 6,
  NETHER_WASTES: 7,
  THE_END: 8,
  FROZEN_OCEAN: 9,
  FROZEN_RIVER: 10,
  SNOWY_TUNDRA: 11,
  SNOWY_MOUNTAINS: 12,
  MUSHROOM_FIELDS: 13,
  MUSHROOM_FIELD_SHORE: 14,
  BEACH: 15,
  WOODED_HILLS: 16,
  STEEP_SHORE: 17,
  DARK_FOREST: 18,
  SNOWY_TAIGA: 19,
  GIANT_TREE_TAIGA: 20,
  WOODED_MOUNTAINS: 21,
  SAVANNA: 22,
  SAVANNA_PLATEAU: 23,
  BADLANDS: 24,
  WOODED_BADLANDS_PLATEAU: 25,
  BADLANDS_PLATEAU: 26,
  SMALL_END_ISLANDS: 27,
  END_MIDLANDS: 28,
  END_HIGHLANDS: 29,
  END_BARRENS: 30,
  WARM_OCEAN: 31,
  LUKEWARM_OCEAN: 32,
  DEEP_LUKEWARM_OCEAN: 33,
  OCEAN: 34,
  DEEP_OCEAN: 35,
  COLD_OCEAN: 36,
  DEEP_COLD_OCEAN: 37,
  STONE_SHORE: 38,
  SUNFLOWER_PLAINS: 39,
  DESERT_HILLS: 40,
  WOODED_MOUNTAINS_EDGE: 41,
  JUNGLE: 42,
  JUNGLE_HILLS: 43,
  JUNGLE_EDGE: 44,
  BIRCH_FOREST: 45,
  BIRCH_FOREST_HILLS: 46,
  DARK_FOREST_HILLS: 47,
  GIANT_SPRUCE_TAIGA: 48,
  GIANT_SPRUCE_TAIGA_HILLS: 49,
  MODIFIED_GRAVELLY_MOUNTAINS: 50,
  SHATTERED_SAVANNA: 51,
  SHATTERED_SAVANNA_PLATEAU: 52,
  ERODED_BADLANDS: 53,
  MODIFIED_WOODED_BADLANDS_PLATEAU: 54,
  MODIFIED_BADLANDS_PLATEAU: 55,
  BAMBOO_JUNGLE: 56,
  BAMBOO_JUNGLE_HILLS: 57,
  SOUL_SAND_VALLEY: 58,
  CRIMSON_FOREST: 59,
  WARPED_FOREST: 60,
  BASALT_DELTAS: 61,
  DRIPSTONE_CAVES: 62,
  LUSH_CAVES: 63,
  MEADOW: 64,
  GROVE: 65,
  SNOWY_SLOPES: 66,
  JAGGED_PEAK: 67,
  FROZEN_PEAK: 68,
  STONY_PEAK: 69,
  STONY_SHORE: 70,
  CHERRY_GROVE: 71,
  PALE_GARDEN: 72,
};

export const BiomeProperties = {
  [BiomeType.PLAINS]: {
    name: 'Plains',
    temperature: 0.8,
    rainfall: 0.4,
    surfaceBlock: BlockType.GRASS_BLOCK,
    subsurfaceBlock: BlockType.DIRT,
    treeChance: 0.005,
    treeType: 'oak',
    grassColor: [0x7CFC00],
    foliageColor: [0x00FF00],
  },
  [BiomeType.DESERT]: {
    name: 'Desert',
    temperature: 2.0,
    rainfall: 0.0,
    surfaceBlock: BlockType.SAND,
    subsurfaceBlock: BlockType.SANDSTONE,
    treeChance: 0,
    cactusChance: 0.01,
    grassColor: null,
    foliageColor: null,
  },
  [BiomeType.FOREST]: {
    name: 'Forest',
    temperature: 0.7,
    rainfall: 0.8,
    surfaceBlock: BlockType.GRASS_BLOCK,
    subsurfaceBlock: BlockType.DIRT,
    treeChance: 0.1,
    treeType: 'oak',
    grassColor: [0x7CFC00],
    foliageColor: [0x00FF00],
  },
  [BiomeType.TAIGA]: {
    name: 'Taiga',
    temperature: 0.25,
    rainfall: 0.8,
    surfaceBlock: BlockType.GRASS_BLOCK,
    subsurfaceBlock: BlockType.DIRT,
    treeChance: 0.15,
    treeType: 'spruce',
    grassColor: [0x7CFC00],
    foliageColor: [0x006400],
  },
  [BiomeType.MOUNTAINS]: {
    name: 'Mountains',
    temperature: 0.2,
    rainfall: 0.5,
    surfaceBlock: BlockType.STONE,
    subsurfaceBlock: BlockType.STONE,
    treeChance: 0.01,
    treeType: 'spruce',
    grassColor: [0x7CFC00],
    foliageColor: [0x00FF00],
  },
  [BiomeType.SWAMP]: {
    name: 'Swamp',
    temperature: 0.8,
    rainfall: 0.9,
    surfaceBlock: BlockType.GRASS_BLOCK,
    subsurfaceBlock: BlockType.DIRT,
    treeChance: 0.05,
    treeType: 'oak',
    waterLevel: 62,
    grassColor: [0x6A7B3F],
    foliageColor: [0x6A7B3F],
  },
  [BiomeType.SNOWY_TUNDRA]: {
    name: 'Snowy Tundra',
    temperature: -0.5,
    rainfall: 0.5,
    surfaceBlock: BlockType.SNOW_BLOCK,
    subsurfaceBlock: BlockType.DIRT,
    treeChance: 0,
    grassColor: [0xFFFFFF],
    foliageColor: [0xFFFFFF],
  },
  [BiomeType.JUNGLE]: {
    name: 'Jungle',
    temperature: 0.95,
    rainfall: 0.9,
    surfaceBlock: BlockType.GRASS_BLOCK,
    subsurfaceBlock: BlockType.DIRT,
    treeChance: 0.3,
    treeType: 'jungle',
    grassColor: [0x59AB23],
    foliageColor: [0x30BB0B],
  },
  [BiomeType.BIRCH_FOREST]: {
    name: 'Birch Forest',
    temperature: 0.6,
    rainfall: 0.6,
    surfaceBlock: BlockType.GRASS_BLOCK,
    subsurfaceBlock: BlockType.DIRT,
    treeChance: 0.15,
    treeType: 'birch',
    grassColor: [0x7CFC00],
    foliageColor: [0x00FF00],
  },
  [BiomeType.BADLANDS]: {
    name: 'Badlands',
    temperature: 0.8,
    rainfall: 0.0,
    surfaceBlock: BlockType.TERRACOTTA_RED || BlockType.DIRT,
    subsurfaceBlock: BlockType.TERRACOTTA_ORANGE || BlockType.DIRT,
    treeChance: 0,
    grassColor: null,
    foliageColor: null,
  },
  [BiomeType.OCEAN]: {
    name: 'Ocean',
    temperature: 0.5,
    rainfall: 0.5,
    surfaceBlock: BlockType.GRAVEL,
    subsurfaceBlock: BlockType.STONE,
    treeChance: 0,
    waterLevel: 62,
    grassColor: null,
    foliageColor: null,
  },
  [BiomeType.RIVER]: {
    name: 'River',
    temperature: 0.5,
    rainfall: 0.5,
    surfaceBlock: BlockType.GRAVEL,
    subsurfaceBlock: BlockType.STONE,
    treeChance: 0,
    waterLevel: 58,
    grassColor: null,
    foliageColor: null,
  },
  [BiomeType.BEACH]: {
    name: 'Beach',
    temperature: 0.8,
    rainfall: 0.4,
    surfaceBlock: BlockType.SAND,
    subsurfaceBlock: BlockType.SANDSTONE,
    treeChance: 0.001,
    grassColor: null,
    foliageColor: null,
  },
  [BiomeType.CHERRY_GROVE]: {
    name: 'Cherry Grove',
    temperature: 0.6,
    rainfall: 0.7,
    surfaceBlock: BlockType.GRASS_BLOCK,
    subsurfaceBlock: BlockType.DIRT,
    treeChance: 0.2,
    treeType: 'cherry',
    grassColor: [0xFFB7C5],
    foliageColor: [0xFFB7C5],
  },
  [BiomeType.MEADOW]: {
    name: 'Meadow',
    temperature: 0.5,
    rainfall: 0.8,
    surfaceBlock: BlockType.GRASS_BLOCK,
    subsurfaceBlock: BlockType.DIRT,
    treeChance: 0.01,
    flowerChance: 0.1,
    grassColor: [0x9ACE32],
    foliageColor: [0x00FF00],
  },
};

/**
 * World Generator class
 */
export class WorldGenerator {
  constructor(seed = null) {
    this.seed = seed !== null ? seed : Math.floor(Math.random() * 2147483647);
    this.terrainNoise = new SimplexNoise(this.seed);
    this.biomeNoise = new SimplexNoise(this.seed + 1);
    this.caveNoise = new SimplexNoise(this.seed + 2);
    this.detailNoise = new SimplexNoise(this.seed + 3);
    this.oreNoise = new SimplexNoise(this.seed + 4);
  }
  
  /**
   * Get biome at world coordinates
   */
  getBiome(worldX, worldZ) {
    const scale = 1 / 2048;
    const nx = worldX * scale;
    const nz = worldZ * scale;
    
    const temp = this.biomeNoise.noise2D(nx, nz);
    const moisture = this.biomeNoise.noise2D(nx + 1000, nz + 1000);
    
    // Map temperature and moisture to biome
    const t = (temp + 1) / 2; // Normalize to 0-1
    const m = (moisture + 1) / 2;
    
    if (t < 0.25) {
      if (m < 0.3) return BiomeType.SNOWY_TUNDRA;
      if (m < 0.6) return BiomeType.TAIGA;
      return BiomeType.FOREST;
    } else if (t < 0.5) {
      if (m < 0.2) return BiomeType.PLAINS;
      if (m < 0.5) return BiomeType.FOREST;
      if (m < 0.8) return BiomeType.BIRCH_FOREST;
      return BiomeType.JUNGLE;
    } else if (t < 0.75) {
      if (m < 0.2) return BiomeType.DESERT;
      if (m < 0.4) return BiomeType.SAVANNA;
      if (m < 0.7) return BiomeType.PLAINS;
      return BiomeType.FOREST;
    } else {
      if (m < 0.3) return BiomeType.BADLANDS;
      if (m < 0.6) return BiomeType.DESERT;
      return BiomeType.SAVANNA;
    }
  }
  
  /**
   * Get terrain height at world coordinates
   */
  getHeight(worldX, worldZ) {
    const scale = 1 / 512;
    const nx = worldX * scale;
    const nz = worldZ * scale;
    
    // Base terrain
    let height = this.terrainNoise.noise2D(nx, nz);
    
    // Add detail
    height += this.detailNoise.noise2D(nx * 4, nz * 4) * 0.2;
    height += this.detailNoise.noise2D(nx * 8, nz * 8) * 0.1;
    
    // Convert to block height (64-128 range for most biomes)
    const biome = this.getBiome(worldX, worldZ);
    let baseHeight = 64;
    let heightScale = 20;
    
    if (biome === BiomeType.MOUNTAINS || biome === BiomeType.WOODED_MOUNTAINS) {
      baseHeight = 80;
      heightScale = 50;
    } else if (biome === BiomeType.OCEAN || biome === BiomeType.DEEP_OCEAN) {
      baseHeight = 45;
      heightScale = 15;
    } else if (biome === BiomeType.RIVER) {
      baseHeight = 50;
      heightScale = 10;
    }
    
    height = baseHeight + height * heightScale;
    return Math.floor(Math.max(1, Math.min(CHUNK_HEIGHT - 1, height)));
  }
  
  /**
   * Generate a column of blocks at world coordinates
   */
  generateColumn(worldX, worldZ, chunk) {
    const localX = ((worldX % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const localZ = ((worldZ % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    
    const biome = this.getBiome(worldX, worldZ);
    const biomeProps = BiomeProperties[biome] || BiomeProperties[BiomeType.PLAINS];
    const surfaceHeight = this.getHeight(worldX, worldZ);
    
    const surfaceBlock = biomeProps.surfaceBlock || BlockType.GRASS_BLOCK;
    const subsurfaceBlock = biomeProps.subsurfaceBlock || BlockType.DIRT;
    
    for (let y = 0; y < CHUNK_HEIGHT; y++) {
      let block = BlockType.AIR;
      
      if (y === 0) {
        block = BlockType.BEDROCK;
      } else if (y < surfaceHeight - 4) {
        block = BlockType.STONE;
        
        // Ore generation
        block = this.generateOres(block, worldX, y, worldZ, biome);
      } else if (y < surfaceHeight - 1) {
        block = subsurfaceBlock;
      } else if (y < surfaceHeight) {
        block = surfaceBlock;
      } else if (y === surfaceHeight) {
        // Surface decorations
        block = this.generateSurfaceFeatures(worldX, y, worldZ, biome, chunk);
      }
      
      // Cave generation
      if (y > 10 && y < surfaceHeight - 1 && block !== BlockType.AIR) {
        if (this.isCave(worldX, y, worldZ)) {
          block = BlockType.AIR;
        }
      }
      
      // Water/Ocean
      const waterLevel = biomeProps.waterLevel || 62;
      if (y <= waterLevel && y > surfaceHeight && block === BlockType.AIR) {
        block = BlockType.WATER;
      }
      
      chunk.setBlock(localX, y, localZ, block, false);
    }
    
    // Update biome data
    chunk.biomeData[localX + localZ * CHUNK_SIZE] = biome;
  }
  
  /**
   * Generate ores in stone
   */
  generateOres(baseBlock, x, y, z, biome) {
    if (baseBlock !== BlockType.STONE) return baseBlock;
    
    const oreNoise = this.oreNoise.noise3D(x * 0.05, y * 0.05, z * 0.05);
    
    // Coal ore (common, all heights)
    if (y < 128 && oreNoise > 0.85) {
      return BlockType.COAL_ORE;
    }
    
    // Iron ore (common, mid levels)
    if (y < 64 && oreNoise > 0.80 && oreNoise <= 0.85) {
      return BlockType.IRON_ORE;
    }
    
    // Gold ore (rare, lower levels)
    if (y < 32 && oreNoise > 0.75 && oreNoise <= 0.80) {
      return BlockType.GOLD_ORE;
    }
    
    // Diamond ore (very rare, deep)
    if (y < 16 && oreNoise > 0.70 && oreNoise <= 0.75) {
      return BlockType.DIAMOND_ORE;
    }
    
    // Redstone ore (deep)
    if (y < 16 && oreNoise > 0.65 && oreNoise <= 0.70) {
      return BlockType.REDSTONE_ORE;
    }
    
    // Lapis lazuli (deep, near bedrock)
    if (y < 32 && oreNoise > 0.60 && oreNoise <= 0.65) {
      return BlockType.LAPIS_ORE;
    }
    
    // Emerald ore (mountains only)
    if (biome === BiomeType.MOUNTAINS && y > 32 && y < 80 && oreNoise > 0.90) {
      return BlockType.EMERALD_ORE;
    }
    
    // Copper ore (mid-deep)
    if (y > 0 && y < 50 && oreNoise > 0.55 && oreNoise <= 0.60) {
      return BlockType.COPPER_ORE;
    }
    
    return baseBlock;
  }
  
  /**
   * Check if position is in a cave
   */
  isCave(x, y, z) {
    const caveNoise = this.caveNoise.noise3D(x * 0.03, y * 0.03, z * 0.03);
    const cheeseNoise = this.caveNoise.noise3D(x * 0.1, y * 0.1, z * 0.1);
    
    // 3D noise caves (cheese effect)
    if (cheeseNoise > 0.6) return true;
    
    // Worm-like caves
    if (caveNoise > 0.75) return true;
    
    return false;
  }
  
  /**
   * Generate surface features (grass, flowers, etc.)
   */
  generateSurfaceFeatures(x, y, z, biome, chunk) {
    const biomeProps = BiomeProperties[biome] || BiomeProperties[BiomeType.PLAINS];
    const featureNoise = this.detailNoise.noise2D(x * 0.5, z * 0.5);
    
    // Random chance for decoration
    const rand = Math.abs(featureNoise);
    
    if (rand < 0.02 && biomeProps.grassColor) {
      return BlockType.TALL_GRASS;
    }
    
    if (rand > 0.98 && rand < 0.985 && biomeProps.flowerChance) {
      return Math.random() > 0.5 ? BlockType.FLOWER_DANDELION : BlockType.FLOWER_POPPY;
    }
    
    return BlockType.AIR;
  }
  
  /**
   * Generate a full chunk
   */
  generateChunk(chunkX, chunkZ) {
    const chunk = new Chunk(chunkX, chunkZ);
    
    // Generate all columns in the chunk
    for (let x = 0; x < CHUNK_SIZE; x++) {
      for (let z = 0; z < CHUNK_SIZE; z++) {
        const worldX = chunkX * CHUNK_SIZE + x;
        const worldZ = chunkZ * CHUNK_SIZE + z;
        this.generateColumn(worldX, worldZ, chunk);
      }
    }
    
    // Generate structures (villages, temples, etc.)
    this.generateStructures(chunkX, chunkZ, chunk);
    
    // Generate trees
    this.generateTrees(chunkX, chunkZ, chunk);
    
    chunk.markLoaded();
    chunk.markDirty();
    
    return chunk;
  }
  
  /**
   * Generate trees in chunk
   */
  generateTrees(chunkX, chunkZ, chunk) {
    for (let x = 2; x < CHUNK_SIZE - 2; x++) {
      for (let z = 2; z < CHUNK_SIZE - 2; z++) {
        const worldX = chunkX * CHUNK_SIZE + x;
        const worldZ = chunkZ * CHUNK_SIZE + z;
        const biome = this.getBiome(worldX, worldZ);
        const biomeProps = BiomeProperties[biome] || BiomeProperties[BiomeType.PLAINS];
        
        const treeChance = biomeProps.treeChance || 0;
        if (treeChance <= 0) continue;
        
        if (Math.random() < treeChance) {
          const height = chunk.getHeight(x, z);
          if (height > 0 && height < CHUNK_HEIGHT - 10) {
            this.placeTree(x, height + 1, z, biomeProps.treeType || 'oak', chunk);
          }
        }
      }
    }
  }
  
  /**
   * Place a tree at position
   */
  placeTree(x, y, z, type, chunk) {
    const trunkHeight = type === 'jungle' ? 8 + Math.floor(Math.random() * 4) : 
                        type === 'spruce' ? 6 + Math.floor(Math.random() * 3) :
                        4 + Math.floor(Math.random() * 3);
    
    // Trunk
    for (let ty = 0; ty < trunkHeight; ty++) {
      chunk.setBlock(x, y + ty, z, BlockType.WOOD_OAK, false);
    }
    
    // Leaves
    const leafStart = y + trunkHeight - 2;
    const leafRadius = type === 'jungle' ? 3 : 2;
    
    for (let ly = leafStart; ly < y + trunkHeight + 2; ly++) {
      const radius = ly < y + trunkHeight ? leafRadius : 1;
      for (let lx = -radius; lx <= radius; lx++) {
        for (let lz = -radius; lz <= radius; lz++) {
          if (Math.abs(lx) + Math.abs(lz) <= radius + 1) {
            const checkX = x + lx;
            const checkZ = z + lz;
            if (checkX >= 0 && checkX < CHUNK_SIZE && checkZ >= 0 && checkZ < CHUNK_SIZE) {
              const existing = chunk.getBlock(checkX, ly, checkZ);
              if (existing === BlockType.AIR) {
                chunk.setBlock(checkX, ly, checkZ, BlockType.LEAVES_OAK, false);
              }
            }
          }
        }
      }
    }
  }
  
  /**
   * Generate structures in chunk
   */
  generateStructures(chunkX, chunkZ, chunk) {
    // Structure placement based on chunk coordinates
    const structureSeed = this.seed + chunkX * 31 + chunkZ * 17;
    const rand = Math.abs(Math.sin(structureSeed) * 10000) % 1;
    
    // Village chance (1 in 50 chunks)
    if (rand < 0.02) {
      this.generateVillage(chunkX, chunkZ, chunk);
    }
    
    // Desert temple chance (1 in 100 desert chunks)
    if (rand > 0.02 && rand < 0.03) {
      const biome = this.getBiome(chunkX * CHUNK_SIZE, chunkZ * CHUNK_SIZE);
      if (biome === BiomeType.DESERT) {
        this.generateDesertTemple(chunkX, chunkZ, chunk);
      }
    }
  }
  
  /**
   * Generate a simple village
   */
  generateVillage(chunkX, chunkZ, chunk) {
    const centerX = Math.floor(CHUNK_SIZE / 2);
    const centerZ = Math.floor(CHUNK_SIZE / 2);
    const groundY = chunk.getHeight(centerX, centerZ) + 1;
    
    // Simple house
    for (let y = 0; y < 4; y++) {
      for (let x = -3; x <= 3; x++) {
        for (let z = -3; z <= 3; z++) {
          const wx = centerX + x;
          const wz = centerZ + z;
          if (wx >= 0 && wx < CHUNK_SIZE && wz >= 0 && wz < CHUNK_SIZE) {
            if (y === 0 || (Math.abs(x) === 3 || Math.abs(z) === 3)) {
              chunk.setBlock(wx, groundY + y, wz, BlockType.PLANKS_OAK, false);
            } else if (y === 3) {
              chunk.setBlock(wx, groundY + y, wz, BlockType.PLANKS_OAK, false);
            }
          }
        }
      }
    }
    
    // Door
    chunk.setBlock(centerX, groundY, centerZ + 3, BlockType.AIR, false);
  }
  
  /**
   * Generate desert temple
   */
  generateDesertTemple(chunkX, chunkZ, chunk) {
    const centerX = Math.floor(CHUNK_SIZE / 2);
    const centerZ = Math.floor(CHUNK_SIZE / 2);
    const groundY = chunk.getHeight(centerX, centerZ) + 1;
    
    // Pyramid base
    for (let layer = 0; layer < 4; layer++) {
      const size = 7 - layer * 2;
      for (let x = -size; x <= size; x++) {
        for (let z = -size; z <= size; z++) {
          const wx = centerX + x;
          const wz = centerZ + z;
          if (wx >= 0 && wx < CHUNK_SIZE && wz >= 0 && wz < CHUNK_SIZE) {
            if (layer === 3 || Math.abs(x) === size || Math.abs(z) === size) {
              chunk.setBlock(wx, groundY + layer, wz, BlockType.SANDSTONE, false);
            }
          }
        }
      }
    }
  }
}
