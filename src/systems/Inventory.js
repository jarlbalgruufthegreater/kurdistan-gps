/**
 * Inventory System - Manages player inventory, hotbar, and items
 */

export class Inventory {
  constructor(size = 36, hotbarSize = 9) {
    // Main inventory (27 slots) + hotbar (9 slots)
    this.slots = new Array(size).fill(null);
    this.hotbarSize = hotbarSize;
    this.selectedSlot = 0;
    
    // Crafting grid (2x2 for personal crafting)
    this.craftingGrid = [null, null, null, null];
    
    // Armor slots
    this.armor = {
      head: null,
      chest: null,
      legs: null,
      feet: null,
      offhand: null,
    };
    
    // Ender chest (separate storage)
    this.enderChest = new Array(27).fill(null);
  }
  
  /**
   * Add item to inventory
   */
  addItem(itemId, count = 1, data = {}) {
    // First try to stack with existing items
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot && slot.id === itemId && slot.count < slot.maxStack) {
        const canAdd = Math.min(count, slot.maxStack - slot.count);
        slot.count += canAdd;
        count -= canAdd;
        
        if (count <= 0) {
          return true;
        }
      }
    }
    
    // Then try empty slots
    for (let i = 0; i < this.slots.length; i++) {
      if (!this.slots[i] && count > 0) {
        const maxStack = this.getMaxStackSize(itemId);
        const toAdd = Math.min(count, maxStack);
        this.slots[i] = {
          id: itemId,
          count: toAdd,
          maxStack,
          data,
        };
        count -= toAdd;
        
        if (count <= 0) {
          return true;
        }
      }
    }
    
    // Inventory full, couldn't add all
    return count === 0;
  }
  
  /**
   * Remove item from inventory
   */
  removeItem(itemId, count = 1) {
    let remaining = count;
    
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot && slot.id === itemId) {
        if (slot.count <= remaining) {
          remaining -= slot.count;
          this.slots[i] = null;
        } else {
          slot.count -= remaining;
          remaining = 0;
        }
        
        if (remaining <= 0) {
          return true;
        }
      }
    }
    
    return remaining === 0;
  }
  
  /**
   * Get item in slot
   */
  getSlot(index) {
    if (index >= 0 && index < this.slots.length) {
      return this.slots[index];
    }
    return null;
  }
  
  /**
   * Set item in slot
   */
  setSlot(index, item) {
    if (index >= 0 && index < this.slots.length) {
      this.slots[index] = item;
    }
  }
  
  /**
   * Swap two slots
   */
  swapSlots(fromIndex, toIndex) {
    if (fromIndex >= 0 && fromIndex < this.slots.length &&
        toIndex >= 0 && toIndex < this.slots.length) {
      const temp = this.slots[fromIndex];
      this.slots[fromIndex] = this.slots[toIndex];
      this.slots[toIndex] = temp;
    }
  }
  
  /**
   * Find item in inventory
   */
  findItem(itemId) {
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i] && this.slots[i].id === itemId) {
        return i;
      }
    }
    return -1;
  }
  
  /**
   * Count items
   */
  countItem(itemId) {
    let total = 0;
    for (const slot of this.slots) {
      if (slot && slot.id === itemId) {
        total += slot.count;
      }
    }
    return total;
  }
  
  /**
   * Get max stack size for item
   */
  getMaxStackSize(itemId) {
    // Different items have different max stack sizes
    const nonStackable = ['sword', 'pickaxe', 'axe', 'shovel', 'hoe', 'bow', 'armor'];
    const enderPearls = 16;
    const signs = 16;
    const boats = 1;
    
    if (nonStackable.some(t => itemId.includes(t))) return 1;
    if (itemId.includes('pearl')) return enderPearls;
    if (itemId.includes('sign')) return signs;
    if (itemId.includes('boat')) return boats;
    
    return 64; // Default
  }
  
  /**
   * Clear inventory
   */
  clear() {
    this.slots.fill(null);
    this.craftingGrid.fill(null);
  }
  
  /**
   * Drop all items
   */
  dropAll() {
    const dropped = [...this.slots.filter(s => s !== null)];
    this.clear();
    return dropped;
  }
  
  /**
   * Serialize inventory for saving
   */
  serialize() {
    return {
      slots: this.slots.map(slot => slot ? { ...slot } : null),
      armor: { ...this.armor },
      enderChest: this.enderChest.map(slot => slot ? { ...slot } : null),
    };
  }
  
  /**
   * Deserialize inventory from save
   */
  deserialize(data) {
    if (data.slots) {
      this.slots = data.slots.map(slot => slot ? { ...slot } : null);
    }
    if (data.armor) {
      this.armor = { ...data.armor };
    }
    if (data.enderChest) {
      this.enderChest = data.enderChest.map(slot => slot ? { ...slot } : null);
    }
  }
}

/**
 * Item definitions
 */
export const Items = {
  // Tools
  WOODEN_PICKAXE: { id: 'wooden_pickaxe', durability: 59, damage: 2 },
  WOODEN_AXE: { id: 'wooden_axe', durability: 59, damage: 3 },
  WOODEN_SHOVEL: { id: 'wooden_shovel', durability: 59, damage: 1 },
  WOODEN_HOE: { id: 'wooden_hoe', durability: 59, damage: 0 },
  WOODEN_SWORD: { id: 'wooden_sword', durability: 59, damage: 4 },
  
  STONE_PICKAXE: { id: 'stone_pickaxe', durability: 131, damage: 3 },
  STONE_AXE: { id: 'stone_axe', durability: 131, damage: 4 },
  STONE_SHOVEL: { id: 'stone_shovel', durability: 131, damage: 2 },
  STONE_HOE: { id: 'stone_hoe', durability: 131, damage: 1 },
  STONE_SWORD: { id: 'stone_sword', durability: 131, damage: 5 },
  
  IRON_PICKAXE: { id: 'iron_pickaxe', durability: 250, damage: 4 },
  IRON_AXE: { id: 'iron_axe', durability: 250, damage: 5 },
  IRON_SHOVEL: { id: 'iron_shovel', durability: 250, damage: 3 },
  IRON_HOE: { id: 'iron_hoe', durability: 250, damage: 2 },
  IRON_SWORD: { id: 'iron_sword', durability: 250, damage: 6 },
  
  GOLDEN_PICKAXE: { id: 'golden_pickaxe', durability: 32, damage: 2 },
  GOLDEN_AXE: { id: 'golden_axe', durability: 32, damage: 3 },
  GOLDEN_SHOVEL: { id: 'golden_shovel', durability: 32, damage: 1 },
  GOLDEN_HOE: { id: 'golden_hoe', durability: 32, damage: 0 },
  GOLDEN_SWORD: { id: 'golden_sword', durability: 32, damage: 4 },
  
  DIAMOND_PICKAXE: { id: 'diamond_pickaxe', durability: 1561, damage: 5 },
  DIAMOND_AXE: { id: 'diamond_axe', durability: 1561, damage: 6 },
  DIAMOND_SHOVEL: { id: 'diamond_shovel', durability: 1561, damage: 4 },
  DIAMOND_HOE: { id: 'diamond_hoe', durability: 1561, damage: 3 },
  DIAMOND_SWORD: { id: 'diamond_sword', durability: 1561, damage: 7 },
  
  NETHERITE_PICKAXE: { id: 'netherite_pickaxe', durability: 2031, damage: 6 },
  NETHERITE_AXE: { id: 'netherite_axe', durability: 2031, damage: 7 },
  NETHERITE_SHOVEL: { id: 'netherite_shovel', durability: 2031, damage: 5 },
  NETHERITE_HOE: { id: 'netherite_hoe', durability: 2031, damage: 4 },
  NETHERITE_SWORD: { id: 'netherite_sword', durability: 2031, damage: 8 },
  
  // Armor
  LEATHER_HELMET: { id: 'leather_helmet', durability: 55, armor: 1 },
  LEATHER_CHESTPLATE: { id: 'leather_chestplate', durability: 80, armor: 3 },
  LEATHER_LEGGINGS: { id: 'leather_leggings', durability: 75, armor: 2 },
  LEATHER_BOOTS: { id: 'leather_boots', durability: 65, armor: 1 },
  
  CHAINMAIL_HELMET: { id: 'chainmail_helmet', durability: 165, armor: 2 },
  CHAINMAIL_CHESTPLATE: { id: 'chainmail_chestplate', durability: 240, armor: 5 },
  CHAINMAIL_LEGGINGS: { id: 'chainmail_leggings', durability: 225, armor: 4 },
  CHAINMAIL_BOOTS: { id: 'chainmail_boots', durability: 195, armor: 1 },
  
  IRON_HELMET: { id: 'iron_helmet', durability: 165, armor: 2 },
  IRON_CHESTPLATE: { id: 'iron_chestplate', durability: 240, armor: 6 },
  IRON_LEGGINGS: { id: 'iron_leggings', durability: 225, armor: 4 },
  IRON_BOOTS: { id: 'iron_boots', durability: 195, armor: 2 },
  
  GOLDEN_HELMET: { id: 'golden_helmet', durability: 77, armor: 2 },
  GOLDEN_CHESTPLATE: { id: 'golden_chestplate', durability: 112, armor: 3 },
  GOLDEN_LEGGINGS: { id: 'golden_leggings', durability: 105, armor: 2 },
  GOLDEN_BOOTS: { id: 'golden_boots', durability: 91, armor: 1 },
  
  DIAMOND_HELMET: { id: 'diamond_helmet', durability: 363, armor: 3 },
  DIAMOND_CHESTPLATE: { id: 'diamond_chestplate', durability: 528, armor: 8 },
  DIAMOND_LEGGINGS: { id: 'diamond_leggings', durability: 495, armor: 6 },
  DIAMOND_BOOTS: { id: 'diamond_boots', durability: 429, armor: 3 },
  
  NETHERITE_HELMET: { id: 'netherite_helmet', durability: 407, armor: 3 },
  NETHERITE_CHESTPLATE: { id: 'netherite_chestplate', durability: 592, armor: 8 },
  NETHERITE_LEGGINGS: { id: 'netherite_leggings', durability: 555, armor: 6 },
  NETHERITE_BOOTS: { id: 'netherite_boots', durability: 481, armor: 3 },
  
  // Resources
  COAL: { id: 'coal', stackSize: 64 },
  CHARCOAL: { id: 'charcoal', stackSize: 64 },
  IRON_INGOT: { id: 'iron_ingot', stackSize: 64 },
  GOLD_INGOT: { id: 'gold_ingot', stackSize: 64 },
  DIAMOND: { id: 'diamond', stackSize: 64 },
  EMERALD: { id: 'emerald', stackSize: 64 },
  LAPIS_LAZULI: { id: 'lapis_lazuli', stackSize: 64 },
  REDSTONE: { id: 'redstone', stackSize: 64 },
  QUARTZ: { id: 'quartz', stackSize: 64 },
  AMETHYST_SHARD: { id: 'amethyst_shard', stackSize: 64 },
  COPPER_INGOT: { id: 'copper_ingot', stackSize: 64 },
  
  RAW_IRON: { id: 'raw_iron', stackSize: 64 },
  RAW_GOLD: { id: 'raw_gold', stackSize: 64 },
  RAW_COPPER: { id: 'raw_copper', stackSize: 64 },
  
  // Food
  APPLE: { id: 'apple', stackSize: 64, food: 4, saturation: 2.4 },
  BREAD: { id: 'bread', stackSize: 64, food: 5, saturation: 6.0 },
  COOKED_BEEF: { id: 'cooked_beef', stackSize: 64, food: 8, saturation: 12.8 },
  COOKED_CHICKEN: { id: 'cooked_chicken', stackSize: 64, food: 6, saturation: 7.2 },
  COOKED_PORKCHOP: { id: 'cooked_porkchop', stackSize: 64, food: 8, saturation: 12.8 },
  COOKED_MUTTON: { id: 'cooked_mutton', stackSize: 64, food: 6, saturation: 9.6 },
  COOKED_RABBIT: { id: 'cooked_rabbit', stackSize: 64, food: 5, saturation: 6.0 },
  COOKED_SALMON: { id: 'cooked_salmon', stackSize: 64, food: 6, saturation: 9.6 },
  COOKED_COD: { id: 'cooked_cod', stackSize: 64, food: 5, saturation: 6.0 },
  GOLDEN_APPLE: { id: 'golden_apple', stackSize: 64, food: 4, saturation: 9.6 },
  ENCHANTED_GOLDEN_APPLE: { id: 'enchanted_golden_apple', stackSize: 64, food: 4, saturation: 9.6 },
  CARROT: { id: 'carrot', stackSize: 64, food: 3, saturation: 3.6 },
  POTATO: { id: 'potato', stackSize: 64, food: 1, saturation: 0.6 },
  BAKED_POTATO: { id: 'baked_potato', stackSize: 64, food: 5, saturation: 6.0 },
  BEETROOT: { id: 'beetroot', stackSize: 64, food: 1, saturation: 1.2 },
  MELON_SLICE: { id: 'melon_slice', stackSize: 64, food: 2, saturation: 1.2 },
  SWEET_BERRIES: { id: 'sweet_berries', stackSize: 64, food: 2, saturation: 0.4 },
  GLOW_BERRIES: { id: 'glow_berries', stackSize: 64, food: 2, saturation: 0.4 },
  
  // Blocks as items
  DIRT: { id: 'dirt', blockId: 2, stackSize: 64 },
  STONE: { id: 'stone', blockId: 1, stackSize: 64 },
  GRASS_BLOCK: { id: 'grass_block', blockId: 3, stackSize: 64 },
  COBBLESTONE: { id: 'cobblestone', blockId: 4, stackSize: 64 },
  OAK_PLANKS: { id: 'oak_planks', blockId: 5, stackSize: 64 },
  OAK_LOG: { id: 'oak_log', blockId: 15, stackSize: 64 },
  OAK_LEAVES: { id: 'oak_leaves', blockId: 16, stackSize: 64 },
  BEDROCK: { id: 'bedrock', blockId: 7, stackSize: 64, creativeOnly: true },
  SAND: { id: 'sand', blockId: 10, stackSize: 64 },
  GRAVEL: { id: 'gravel', blockId: 11, stackSize: 64 },
  WATER_BUCKET: { id: 'water_bucket', stackSize: 1 },
  LAVA_BUCKET: { id: 'lava_bucket', stackSize: 1 },
};
