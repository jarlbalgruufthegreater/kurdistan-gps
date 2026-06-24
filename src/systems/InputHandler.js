/**
 * Input Handler - Manages keyboard, mouse, and pointer lock input
 */

export class InputHandler {
  constructor(game, player, inventory) {
    this.game = game;
    this.player = player;
    this.inventory = inventory;
    
    // Key states
    this.keys = {};
    
    // Mouse state
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseButton = null;
    
    // Sensitivity settings
    this.mouseSensitivity = 0.002;
    
    // Block interaction
    this.isBreaking = false;
    this.isPlacing = false;
    this.breakStartTime = 0;
  }
  
  init() {
    // Keyboard events
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    
    // Mouse events
    document.addEventListener('mousemove', (e) => this.onMouseMove(e));
    document.addEventListener('mousedown', (e) => this.onMouseDown(e));
    document.addEventListener('mouseup', (e) => this.onMouseUp(e));
    document.addEventListener('wheel', (e) => this.onWheel(e));
    
    // Pointer lock
    document.addEventListener('pointerlockchange', () => this.onPointerLockChange());
    
    // Click to request pointer lock when not paused
    this.game.container.addEventListener('click', () => {
      if (!this.game.isPaused) {
        this.requestPointerLock();
      }
    });
    
    // Pause menu buttons
    const resumeBtn = document.getElementById('resume-btn');
    if (resumeBtn) {
      resumeBtn.addEventListener('click', () => {
        this.game.togglePause();
      });
    }
    
    console.log('Input handler initialized');
  }
  
  /**
   * Handle key down events
   */
  onKeyDown(e) {
    this.keys[e.code] = true;
    
    // Prevent default for game keys
    const gameKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ControlLeft'];
    if (gameKeys.includes(e.code)) {
      e.preventDefault();
    }
    
    // Movement keys
    switch (e.code) {
      case 'KeyW':
        this.player.moveForward = true;
        break;
      case 'KeyS':
        this.player.moveBackward = true;
        break;
      case 'KeyA':
        this.player.moveLeft = true;
        break;
      case 'KeyD':
        this.player.moveRight = true;
        break;
      case 'Space':
        if (!this.player.jump && !e.repeat) {
          this.player.jump = true;
        }
        break;
      case 'ShiftLeft':
        this.player.sneak = true;
        if (this.player.isSneaking) {
          this.player.isFlying = !this.player.isFlying;
        }
        break;
      case 'ControlLeft':
        this.player.isSneaking = true;
        break;
      case 'KeyE':
        this.toggleInventory();
        break;
      case 'Escape':
        this.game.togglePause();
        break;
      case 'Digit1':
      case 'Digit2':
      case 'Digit3':
      case 'Digit4':
      case 'Digit5':
      case 'Digit6':
      case 'Digit7':
      case 'Digit8':
      case 'Digit9':
        this.selectHotbarSlot(parseInt(e.key) - 1);
        break;
      case 'KeyF':
        this.player.isSprinting = !this.player.isSprinting;
        break;
    }
  }
  
  /**
   * Handle key up events
   */
  onKeyUp(e) {
    this.keys[e.code] = false;
    
    switch (e.code) {
      case 'KeyW':
        this.player.moveForward = false;
        break;
      case 'KeyS':
        this.player.moveBackward = false;
        break;
      case 'KeyA':
        this.player.moveLeft = false;
        break;
      case 'KeyD':
        this.player.moveRight = false;
        break;
      case 'Space':
        this.player.jump = false;
        break;
      case 'ShiftLeft':
        this.player.sneak = false;
        break;
      case 'ControlLeft':
        this.player.isSneaking = false;
        break;
      case 'KeyF':
        // Toggle sprint off
        break;
    }
  }
  
  /**
   * Handle mouse movement
   */
  onMouseMove(e) {
    if (document.pointerLockElement === this.game.container && !this.game.isPaused) {
      const deltaX = e.movementX || 0;
      const deltaY = e.movementY || 0;
      
      this.player.look(
        deltaX * this.mouseSensitivity,
        deltaY * this.mouseSensitivity
      );
    }
  }
  
  /**
   * Handle mouse button down
   */
  onMouseDown(e) {
    if (document.pointerLockElement !== this.game.container || this.game.isPaused) {
      return;
    }
    
    this.mouseButton = e.button;
    
    if (e.button === 0) {
      // Left click - break block
      this.isBreaking = true;
      this.breakStartTime = performance.now();
      this.startBreakingBlock();
    } else if (e.button === 2) {
      // Right click - place block
      this.isPlacing = true;
      this.placeBlock();
    } else if (e.button === 1) {
      // Middle click - pick block
      this.pickBlock();
    }
  }
  
  /**
   * Handle mouse button up
   */
  onMouseUp(e) {
    if (e.button === 0) {
      this.isBreaking = false;
      this.stopBreakingBlock();
    } else if (e.button === 2) {
      this.isPlacing = false;
    }
    
    this.mouseButton = null;
  }
  
  /**
   * Handle mouse wheel
   */
  onWheel(e) {
    if (this.game.isPaused) return;
    
    let newSlot = this.player.selectedSlot;
    
    if (e.deltaY > 0) {
      newSlot = (newSlot + 1) % 9;
    } else if (e.deltaY < 0) {
      newSlot = (newSlot - 1 + 9) % 9;
    }
    
    this.selectHotbarSlot(newSlot);
  }
  
  /**
   * Handle pointer lock change
   */
  onPointerLockChange() {
    if (document.pointerLockElement === this.game.container) {
      console.log('Pointer lock acquired');
    } else {
      console.log('Pointer lock released');
      if (!this.game.isPaused) {
        // Auto-pause when pointer lock is lost
        this.game.togglePause();
      }
    }
  }
  
  /**
   * Request pointer lock
   */
  requestPointerLock() {
    this.game.container.requestPointerLock();
  }
  
  /**
   * Release pointer lock
   */
  releasePointerLock() {
    document.exitPointerLock();
  }
  
  /**
   * Start breaking a block
   */
  startBreakingBlock() {
    const raycastResult = this.game.world.raycast(
      this.player.position.clone().add(new THREE.Vector3(0, this.player.eyeHeight, 0)),
      this.getLookDirection()
    );
    
    if (raycastResult.hit) {
      this.player.currentBlock = raycastResult.position;
      this.player.isBreaking = true;
    }
  }
  
  /**
   * Stop breaking a block
   */
  stopBreakingBlock() {
    this.player.isBreaking = false;
    this.player.breakProgress = 0;
    this.player.currentBlock = null;
  }
  
  /**
   * Update block breaking
   */
  updateBreaking(dt) {
    if (!this.player.isBreaking || !this.player.currentBlock) return;
    
    const { x, y, z } = this.player.currentBlock;
    const blockId = this.game.world.getBlock(x, y, z);
    
    // Get block hardness
    const hardness = this.getBlockHardness(blockId);
    
    if (hardness <= 0) return; // Unbreakable
    
    // Calculate break speed based on tool and enchantments
    const breakSpeed = this.calculateBreakSpeed(blockId);
    
    this.player.breakProgress += breakSpeed * dt;
    
    // Show crack particles/animation based on progress
    const crackStage = Math.floor(this.player.breakProgress * 10);
    
    // Block broken
    if (this.player.breakProgress >= 1.0) {
      this.breakBlock(x, y, z, blockId);
      this.stopBreakingBlock();
    }
  }
  
  /**
   * Break a block
   */
  breakBlock(x, y, z, blockId) {
    // Get drops
    const drops = this.getDrops(blockId);
    
    // Add drops to world or inventory
    for (const drop of drops) {
      // Spawn item entity or add to inventory
      if (this.inventory) {
        this.inventory.addItem(drop.item, drop.count);
      }
    }
    
    // Set block to air
    this.game.world.setBlock(x, y, z, 0); // AIR
    
    // Add experience
    this.player.addExperience(this.getExperienceForBlock(blockId));
  }
  
  /**
   * Place a block
   */
  placeBlock() {
    const raycastResult = this.game.world.raycast(
      this.player.position.clone().add(new THREE.Vector3(0, this.player.eyeHeight, 0)),
      this.getLookDirection()
    );
    
    if (!raycastResult.hit) return;
    
    // Calculate placement position (adjacent to hit face)
    const placePos = {
      x: raycastResult.position.x + raycastResult.normal.x,
      y: raycastResult.position.y + raycastResult.normal.y,
      z: raycastResult.position.z + raycastResult.normal.z,
    };
    
    // Check if placement is valid (not inside player)
    if (this.isPositionInPlayer(placePos)) return;
    
    // Get selected block from inventory
    const selectedBlock = this.getSelectedBlock();
    
    if (selectedBlock) {
      // Place the block
      this.game.world.setBlock(placePos.x, placePos.y, placePos.z, selectedBlock);
      
      // Remove from inventory
      if (this.inventory) {
        this.inventory.removeItem(selectedBlock, 1);
      }
    }
  }
  
  /**
   * Pick block (middle click)
   */
  pickBlock() {
    const raycastResult = this.game.world.raycast(
      this.player.position.clone().add(new THREE.Vector3(0, this.player.eyeHeight, 0)),
      this.getLookDirection()
    );
    
    if (raycastResult.hit) {
      const { x, y, z } = raycastResult.position;
      const blockId = this.game.world.getBlock(x, y, z);
      
      if (blockId !== 0) {
        // Select this block in hotbar
        this.selectBlockInHotbar(blockId);
      }
    }
  }
  
  /**
   * Check if position intersects with player
   */
  isPositionInPlayer(pos) {
    const halfWidth = this.player.width / 2;
    
    return (
      pos.x >= this.player.position.x - halfWidth &&
      pos.x <= this.player.position.x + halfWidth &&
      pos.y >= this.player.position.y &&
      pos.y <= this.player.position.y + this.player.height &&
      pos.z >= this.player.position.z - halfWidth &&
      pos.z <= this.player.position.z + halfWidth
    );
  }
  
  /**
   * Get look direction vector
   */
  getLookDirection() {
    const direction = new THREE.Vector3(0, 0, -1);
    direction.applyQuaternion(this.player.camera.quaternion);
    return direction.normalize();
  }
  
  /**
   * Select hotbar slot
   */
  selectHotbarSlot(slot) {
    if (slot >= 0 && slot < 9) {
      this.player.selectedSlot = slot;
      this.updateHotbarUI();
    }
  }
  
  /**
   * Update hotbar UI
   */
  updateHotbarUI() {
    const hotbarEl = document.getElementById('hotbar');
    if (!hotbarEl) return;
    
    hotbarEl.innerHTML = '';
    
    for (let i = 0; i < 9; i++) {
      const slotEl = document.createElement('div');
      slotEl.className = 'hotbar-slot' + (i === this.player.selectedSlot ? ' selected' : '');
      
      // Get item in slot
      const item = this.inventory ? this.inventory.getSlot(i) : null;
      if (item) {
        slotEl.textContent = this.getItemIcon(item.id);
      }
      
      hotbarEl.appendChild(slotEl);
    }
  }
  
  /**
   * Get item icon character
   */
  getItemIcon(itemId) {
    // Simplified icons
    const icons = {
      'dirt': '🟫',
      'stone': '⬜',
      'grass_block': '🟩',
      'wood_oak': '🪵',
      'leaves_oak': '🌿',
      'cobblestone': '🪨',
      'planks_oak': '🟫',
      'diamond': '💎',
      'iron_ingot': '⬜',
      'gold_ingot': '🟨',
    };
    return icons[itemId] || '❓';
  }
  
  /**
   * Toggle inventory screen
   */
  toggleInventory() {
    const inventoryEl = document.getElementById('inventory');
    if (inventoryEl) {
      inventoryEl.classList.toggle('open');
      
      if (inventoryEl.classList.contains('open')) {
        this.releasePointerLock();
      }
    }
  }
  
  /**
   * Select block in hotbar
   */
  selectBlockInHotbar(blockId) {
    if (this.inventory) {
      const slotIndex = this.inventory.findItem(blockId);
      if (slotIndex !== -1) {
        this.selectHotbarSlot(slotIndex);
      }
    }
  }
  
  /**
   * Get selected block from hotbar
   */
  getSelectedBlock() {
    if (this.inventory) {
      const item = this.inventory.getSlot(this.player.selectedSlot);
      return item ? item.blockId : null;
    }
    return null;
  }
  
  /**
   * Get block hardness
   */
  getBlockHardness(blockId) {
    // Simplified hardness values
    const hardnessMap = {
      0: 0, // Air
      1: 1.5, // Stone
      2: 0.5, // Dirt
      3: 0.6, // Grass
      4: 2.0, // Cobblestone
      7: -1, // Bedrock (unbreakable)
    };
    return hardnessMap[blockId] || 1.0;
  }
  
  /**
   * Calculate break speed
   */
  calculateBreakSpeed(blockId) {
    // Base break speed
    let speed = 1.0;
    
    // Tool bonuses would go here
    
    // Creative mode instant break
    if (this.game.creativeMode) {
      return 100;
    }
    
    return speed;
  }
  
  /**
   * Get drops for block
   */
  getDrops(blockId) {
    // Simplified drops
    return [{ item: 'item_' + blockId, count: 1 }];
  }
  
  /**
   * Get experience for block
   */
  getExperienceForBlock(blockId) {
    // Ores give more XP
    const oreBlocks = [12, 13, 14, 38, 72, 74]; // Gold, Iron, Coal, Diamond, Emerald, Redstone
    if (oreBlocks.includes(blockId)) {
      return Math.floor(Math.random() * 5) + 1;
    }
    return 0;
  }
}

// Import THREE for vector math
import * as THREE from 'three';
