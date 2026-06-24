/**
 * Renderer System - Handles chunk meshing and rendering with Three.js
 */

import * as THREE from 'three';
import { Chunk, CHUNK_SIZE, CHUNK_HEIGHT, FACE_OFFSETS, getBlockUVs } from '../world/Chunk.js';
import { BlockType, isSolid, isTransparent } from '../core/BlockTypes.js';

export class Renderer {
  constructor(container) {
    this.container = container;
    this.threeRenderer = null;
    this.chunkMeshes = new Map();
    this.transparentMeshes = new Map();
    
    // Texture atlas
    this.textureAtlas = null;
    this.atlasSize = 256;
    this.tilesPerRow = 16;
    this.tileSize = 16;
    
    // Materials
    this.opaqueMaterial = null;
    this.transparentMaterial = null;
    this.waterMaterial = null;
    
    // Geometry cache
    this.geometryCache = [];
  }
  
  async init() {
    // Create Three.js renderer
    this.threeRenderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.threeRenderer.setSize(window.innerWidth, window.innerHeight);
    this.threeRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.threeRenderer.shadowMap.enabled = true;
    this.threeRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    
    // Add to container
    this.container.appendChild(this.threeRenderer.domElement);
    
    // Generate texture atlas
    await this.generateTextureAtlas();
    
    // Create materials
    this.createMaterials();
    
    console.log('Renderer initialized');
  }
  
  /**
   * Generate procedural texture atlas
   */
  async generateTextureAtlas() {
    const canvas = document.createElement('canvas');
    canvas.width = this.atlasSize;
    canvas.height = this.atlasSize;
    const ctx = canvas.getContext('2d');
    
    // Fill with base color
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(0, 0, this.atlasSize, this.atlasSize);
    
    // Draw block textures
    this.drawBlockTexture(ctx, 0, 0, '#7CFC00', '#228B22'); // Grass top
    this.drawBlockTexture(ctx, 1, 0, '#8B4513', '#654321'); // Dirt
    this.drawBlockTexture(ctx, 2, 0, '#808080', '#696969'); // Stone
    this.drawBlockTexture(ctx, 3, 0, '#696969', '#808080'); // Cobblestone
    this.drawBlockTexture(ctx, 4, 0, '#DEB887', '#D2691E'); // Wood side
    this.drawBlockTexture(ctx, 5, 0, '#228B22', '#006400'); // Leaves
    this.drawBlockTexture(ctx, 6, 0, '#DEB887', '#F4A460'); // Planks
    this.drawBlockTexture(ctx, 7, 0, '#2F2F2F', '#1a1a1a'); // Bedrock
    this.drawBlockTexture(ctx, 8, 0, '#F4A460', '#DEB887'); // Sand
    this.drawBlockTexture(ctx, 9, 0, '#808080', '#696969'); // Gravel
    this.drawBlockTexture(ctx, 10, 0, '#4169E1', '#1E90FF'); // Water
    this.drawBlockTexture(ctx, 11, 0, '#DC143C', '#8B0000'); // Lava
    this.drawBlockTexture(ctx, 12, 0, '#FFD700', '#DAA520'); // Gold ore
    this.drawBlockTexture(ctx, 13, 0, '#D2691E', '#8B4513'); // Iron ore
    this.drawBlockTexture(ctx, 14, 0, '#1a1a1a', '#000000'); // Coal ore
    
    // Create texture
    this.textureAtlas = new THREE.CanvasTexture(canvas);
    this.textureAtlas.magFilter = THREE.NearestFilter;
    this.textureAtlas.minFilter = THREE.NearestFilter;
    this.textureAtlas.wrapS = THREE.RepeatWrapping;
    this.textureAtlas.wrapT = THREE.RepeatWrapping;
  }
  
  /**
   * Draw a block texture on the atlas
   */
  drawBlockTexture(ctx, tileX, tileY, color1, color2) {
    const x = tileX * this.tileSize;
    const y = tileY * this.tileSize;
    
    // Base color
    ctx.fillStyle = color1;
    ctx.fillRect(x, y, this.tileSize, this.tileSize);
    
    // Add noise/texture
    for (let i = 0; i < 20; i++) {
      const px = x + Math.random() * this.tileSize;
      const py = y + Math.random() * this.tileSize;
      ctx.fillStyle = color2;
      ctx.globalAlpha = 0.3;
      ctx.fillRect(px, py, 2, 2);
    }
    
    ctx.globalAlpha = 1.0;
  }
  
  /**
   * Create rendering materials
   */
  createMaterials() {
    // Opaque blocks material
    this.opaqueMaterial = new THREE.MeshLambertMaterial({
      map: this.textureAtlas,
      transparent: false,
      vertexColors: false,
      side: THREE.FrontSide,
    });
    
    // Transparent blocks material
    this.transparentMaterial = new THREE.MeshLambertMaterial({
      map: this.textureAtlas,
      transparent: true,
      opacity: 0.8,
      vertexColors: false,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    
    // Water material
    this.waterMaterial = new THREE.MeshLambertMaterial({
      map: this.textureAtlas,
      transparent: true,
      opacity: 0.6,
      vertexColors: false,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
  }
  
  /**
   * Build mesh for a chunk
   */
  buildChunkMesh(chunk, scene) {
    const key = `${chunk.chunkX},${chunk.chunkZ}`;
    
    // Remove old mesh if exists
    if (this.chunkMeshes.has(key)) {
      const oldMesh = this.chunkMeshes.get(key);
      scene.remove(oldMesh);
      oldMesh.geometry.dispose();
      this.chunkMeshes.delete(key);
    }
    
    // Build geometry data
    const opaqueData = this.buildGeometry(chunk, false);
    const transparentData = this.buildGeometry(chunk, true);
    
    // Create opaque mesh
    if (opaqueData.vertices.length > 0) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(opaqueData.vertices, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(opaqueData.normals, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(opaqueData.uvs, 2));
      
      const mesh = new THREE.Mesh(geometry, this.opaqueMaterial);
      mesh.position.set(chunk.chunkX * CHUNK_SIZE, 0, chunk.chunkZ * CHUNK_SIZE);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      
      scene.add(mesh);
      this.chunkMeshes.set(key, mesh);
    }
    
    // Create transparent mesh
    if (transparentData.vertices.length > 0) {
      const transKey = `${key}_transparent`;
      
      if (this.transparentMeshes.has(transKey)) {
        const oldMesh = this.transparentMeshes.get(transKey);
        scene.remove(oldMesh);
        oldMesh.geometry.dispose();
        this.transparentMeshes.delete(transKey);
      }
      
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(transparentData.vertices, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(transparentData.normals, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(transparentData.uvs, 2));
      
      const mesh = new THREE.Mesh(geometry, this.transparentMaterial);
      mesh.position.set(chunk.chunkX * CHUNK_SIZE, 0, chunk.chunkZ * CHUNK_SIZE);
      
      scene.add(mesh);
      this.transparentMeshes.set(transKey, mesh);
    }
    
    chunk.meshDirty = false;
  }
  
  /**
   * Build geometry data for chunk
   */
  buildGeometry(chunk, transparent = false) {
    const vertices = [];
    const normals = [];
    const uvs = [];
    
    for (let x = 0; x < CHUNK_SIZE; x++) {
      for (let y = 0; y < CHUNK_HEIGHT; y++) {
        for (let z = 0; z < CHUNK_SIZE; z++) {
          const blockId = chunk.getBlock(x, y, z);
          
          if (blockId === BlockType.AIR) continue;
          
          const blockIsTransparent = isTransparent(blockId);
          
          // Skip if transparency doesn't match what we're building
          if (transparent !== blockIsTransparent && blockId !== BlockType.WATER && blockId !== BlockType.LAVA) {
            continue;
          }
          
          // Special handling for water/lava in transparent pass
          if (!transparent && (blockId === BlockType.WATER || blockId === BlockType.LAVA)) {
            continue;
          }
          
          // Check each face
          for (const face of FACE_OFFSETS) {
            if (this.shouldRenderFace(chunk, x, y, z, face.dx, face.dy, face.dz, blockId)) {
              this.addFace(vertices, normals, uvs, x, y, z, face.name, blockId);
            }
          }
        }
      }
    }
    
    return { vertices, normals, uvs };
  }
  
  /**
   * Check if a face should be rendered
   */
  shouldRenderFace(chunk, x, y, z, dx, dy, dz, blockId) {
    const nx = x + dx;
    const ny = y + dy;
    const nz = z + dz;
    
    // Out of bounds - render face
    if (nx < 0 || nx >= CHUNK_SIZE || ny < 0 || ny >= CHUNK_HEIGHT || nz < 0 || nz >= CHUNK_SIZE) {
      return true;
    }
    
    const neighborBlock = chunk.getBlock(nx, ny, nz);
    
    // Air always renders
    if (neighborBlock === BlockType.AIR) {
      return true;
    }
    
    // Transparent blocks render against solid blocks
    const blockTransparent = isTransparent(blockId);
    const neighborTransparent = isTransparent(neighborBlock);
    
    // Different transparent blocks render against each other
    if (blockTransparent && !neighborTransparent) {
      return true;
    }
    
    // Same type doesn't render
    if (blockId === neighborBlock) {
      return false;
    }
    
    return true;
  }
  
  /**
   * Add face vertices to geometry
   */
  addFace(vertices, normals, uvs, x, y, z, face, blockId) {
    const uvs_data = getBlockUVs(blockId, face);
    const tileU = uvs_data.u / this.tilesPerRow;
    const tileV = uvs_data.v / this.tilesPerRow;
    const tileSize = 1 / this.tilesPerRow;
    
    // Face vertex definitions
    const faceVertices = this.getFaceVertices(face, x, y, z);
    const faceNormal = this.getFaceNormal(face);
    
    // Add 4 vertices (2 triangles = 6 vertices total, but we share)
    for (const vertex of faceVertices) {
      vertices.push(vertex.x, vertex.y, vertex.z);
      normals.push(faceNormal.x, faceNormal.y, faceNormal.z);
      
      // UV coordinates
      const u = tileU + vertex.u * tileSize;
      const v = tileV + vertex.v * tileSize;
      uvs.push(u, v);
    }
  }
  
  /**
   * Get vertices for a face
   */
  getFaceVertices(face, x, y, z) {
    switch (face) {
      case 'top':
        return [
          { x: x, y: y + 1, z: z, u: 0, v: 0 },
          { x: x + 1, y: y + 1, z: z, u: 1, v: 0 },
          { x: x, y: y + 1, z: z + 1, u: 0, v: 1 },
          { x: x + 1, y: y + 1, z: z + 1, u: 1, v: 1 },
          { x: x + 1, y: y + 1, z: z, u: 1, v: 0 },
          { x: x, y: y + 1, z: z + 1, u: 0, v: 1 },
        ];
      case 'bottom':
        return [
          { x: x, y: y, z: z, u: 0, v: 0 },
          { x: x, y: y, z: z + 1, u: 1, v: 0 },
          { x: x + 1, y: y, z: z, u: 0, v: 1 },
          { x: x + 1, y: y, z: z + 1, u: 1, v: 1 },
          { x: x, y: y, z: z + 1, u: 1, v: 0 },
          { x: x + 1, y: y, z: z, u: 0, v: 1 },
        ];
      case 'front':
        return [
          { x: x, y: y, z: z + 1, u: 0, v: 0 },
          { x: x + 1, y: y, z: z + 1, u: 1, v: 0 },
          { x: x, y: y + 1, z: z + 1, u: 0, v: 1 },
          { x: x + 1, y: y + 1, z: z + 1, u: 1, v: 1 },
          { x: x + 1, y: y, z: z + 1, u: 1, v: 0 },
          { x: x + 1, y: y + 1, z: z + 1, u: 1, v: 1 },
        ];
      case 'back':
        return [
          { x: x + 1, y: y, z: z, u: 0, v: 0 },
          { x: x, y: y, z: z, u: 1, v: 0 },
          { x: x + 1, y: y + 1, z: z, u: 0, v: 1 },
          { x: x, y: y + 1, z: z, u: 1, v: 1 },
          { x: x, y: y, z: z, u: 1, v: 0 },
          { x: x, y: y + 1, z: z, u: 1, v: 1 },
        ];
      case 'left':
        return [
          { x: x, y: y, z: z + 1, u: 0, v: 0 },
          { x: x, y: y, z: z, u: 1, v: 0 },
          { x: x, y: y + 1, z: z + 1, u: 0, v: 1 },
          { x: x, y: y + 1, z: z, u: 1, v: 1 },
          { x: x, y: y, z: z, u: 1, v: 0 },
          { x: x, y: y + 1, z: z, u: 1, v: 1 },
        ];
      case 'right':
        return [
          { x: x + 1, y: y, z: z, u: 0, v: 0 },
          { x: x + 1, y: y, z: z + 1, u: 1, v: 0 },
          { x: x + 1, y: y + 1, z: z, u: 0, v: 1 },
          { x: x + 1, y: y + 1, z: z + 1, u: 1, v: 1 },
          { x: x + 1, y: y, z: z + 1, u: 1, v: 0 },
          { x: x + 1, y: y + 1, z: z + 1, u: 1, v: 1 },
        ];
      default:
        return [];
    }
  }
  
  /**
   * Get normal for a face
   */
  getFaceNormal(face) {
    switch (face) {
      case 'top': return { x: 0, y: 1, z: 0 };
      case 'bottom': return { x: 0, y: -1, z: 0 };
      case 'front': return { x: 0, y: 0, z: 1 };
      case 'back': return { x: 0, y: 0, z: -1 };
      case 'left': return { x: -1, y: 0, z: 0 };
      case 'right': return { x: 1, y: 0, z: 0 };
      default: return { x: 0, y: 1, z: 0 };
    }
  }
  
  /**
   * Render the scene
   */
  render(scene, camera) {
    this.threeRenderer.render(scene, camera);
  }
  
  /**
   * Handle window resize
   */
  onWindowResize() {
    this.threeRenderer.setSize(window.innerWidth, window.innerHeight);
  }
  
  /**
   * Cleanup resources
   */
  cleanup() {
    this.threeRenderer.dispose();
    this.container.removeChild(this.threeRenderer.domElement);
    
    for (const mesh of this.chunkMeshes.values()) {
      mesh.geometry.dispose();
    }
    
    for (const mesh of this.transparentMeshes.values()) {
      mesh.geometry.dispose();
    }
  }
}
