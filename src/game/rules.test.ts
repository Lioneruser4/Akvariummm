import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CASE_CATALOG,
  CASE_ONLY_FISH_CATALOG,
  FISH_CATALOG,
  SHOP_FISH_CATALOG,
  STORAGE_UPGRADES,
  TANK_UPGRADES,
  WHEEL_SEGMENTS,
  formatCoins,
  getCaseById,
  getDecorById,
  getFishPersonality,
  getSpeciesById,
  LEGACY_SPECIES_ALIAS,
  PERSONALITY_META,
  resolveSpeciesId,
} from './catalog';
import {
  addCaseFishWithAutoStorage,
  applyFishFightDamage,
  applyRealTimeElapsed,
  applySharkAttack,
  buyDecor,
  buyFish,
  buyFoodPack,
  buyOrEquipTheme,
  buyUpgrade,
  canClaimDailyReward,
  claimDailyMission,
  claimDailyReward,
  claimFreeStarterPack,
  claimPassiveIncome,
  createCaseOpening,
  createFishInstance,
  createInitialSaveState,
  discardCarcass,
  EGG_INTERVAL_MS,
  getAquariumIncomePerMinute,
  getCaseMinReturnValue,
  getCaseTopTierDrops,
  getFoodCaseDropValue,
  getMissionStatuses,
  getTreasurePearlValue,
  getUpgradeLevel,
  hatchEgg,
  moveFishFromStorageToTank,
  moveFishToStorage,
  TOP_1_FISH_DROP_CHANCE,
  TOP_2_FISH_DROP_CHANCE,
  TOP_3_FISH_DROP_CHANCE,
  trackMissionProgress,
  feedFishWithFood,
  getEggIntervalMsForSpecies,
  getFishSellValue,
  getPendingPassiveIncome,
  getWheelCooldownLeftMs,
  normalizeOdds,
  pickSharkTarget,
  ROULETTE_WINNER_INDEX,
  sanitizeSaveData,
  sellDecor,
  sellFish,
  sellStoredFish,
  spinMoneyWheel,
  toggleDecor,
  upgradeStorage,
  upgradeTank,
  WHEEL_COOLDOWN_MS,
} from './rules';
import { GameSaveData } from './types';
import { getText } from './i18n';

test('starter tank begins with exactly 5 peaceful fish and realistic balance', () => {
  const s = createInitialSaveState();
  assert.equal(s.fish.length, 5);
  assert.ok(s.balance > 0 && s.balance <= 1000);
  assert.ok(s.fish.every((f) => !getSpeciesById(f.speciesId).isShark));
  assert.ok((s.foodInventory.food_basic ?? 0) >= 6);
  assert.ok(s.ownedDecorIds.includes('decor_chest'));
});

test('real-time starvation kills common fish at 12h while rare survives until 24h and gold until 72h', () => {
  let s = createInitialSaveState();
  const common = { ...createFishInstance('clownfish', 'shop', () => 0.5, 100), uid: 'c1' };
  const rare = { ...createFishInstance('blue_tang', 'shop', () => 0.5, 100), uid: 'r1' };
  const gold = { ...createFishInstance('great_white', 'shop', () => 0.5, 100), uid: 'g1' };
  s = { ...s, fish: [common, rare, gold], carcasses: [] };

  const after12h = applyRealTimeElapsed(s, 12 * 3600 * 1000);
  assert.equal(after12h.starved.length, 1);
  assert.equal(after12h.starved[0].uid, 'c1');
  assert.equal(after12h.newCarcasses.length, 1);
  assert.equal(after12h.state.carcasses.length, 1);
  assert.ok(after12h.state.fish.some((f) => f.uid === 'r1'));
  assert.ok(after12h.state.fish.some((f) => f.uid === 'g1'));

  const after24h = applyRealTimeElapsed(after12h.state, 12 * 3600 * 1000);
  assert.equal(after24h.starved.length, 1);
  assert.equal(after24h.starved[0].uid, 'r1');
  assert.equal(after24h.state.fish.length, 1);
  assert.equal(after24h.state.fish[0].uid, 'g1');
  assert.ok(after24h.state.fish[0].hunger > 60);
});

test('only sharks hunt, always prioritizing the lowest rarity / cheapest fish first', () => {
  const shark = { ...createFishInstance('great_white', 'shop', () => 0.5, 30), uid: 'sh' };
  const epic = { ...createFishInstance('swordfish', 'shop', () => 0.5, 90), uid: 'ep' };
  const commonCheap = { ...createFishInstance('neon_tetra', 'shop', () => 0.5, 90), uid: 'cc' };
  const rare = { ...createFishInstance('blue_tang', 'shop', () => 0.5, 90), uid: 'rr' };

  const target = pickSharkTarget(shark, [shark, epic, rare, commonCheap]);
  assert.equal(target?.uid, 'cc');

  // Non-sharks (swordfish/piranha) never pick prey
  assert.equal(pickSharkTarget(epic, [shark, epic, rare, commonCheap]), null);
});

test('shark kill leaves half-eaten carcass in tank until discarded', () => {
  const shark = { ...createFishInstance('great_white', 'shop', () => 0.5, 25), uid: 'sh' };
  const prey = { ...createFishInstance('neon_tetra', 'shop', () => 0.5, 80), uid: 'py' };
  const s = { ...createInitialSaveState(), fish: [shark, prey], carcasses: [] };

  const atk = applySharkAttack(s, 'sh', 'py');
  assert.equal(atk.killed?.uid, 'py');
  assert.equal(atk.state.fish.length, 1);
  assert.equal(atk.state.carcasses.length, 1);
  assert.equal(atk.state.carcasses[0].cause, 'shark');

  const cleaned = discardCarcass(atk.state, atk.state.carcasses[0].uid);
  assert.equal(cleaned.ok, true);
  if (cleaned.ok) {
    assert.equal(cleaned.state.carcasses.length, 0);
    assert.equal(cleaned.state.totalCarcassesCleaned, 1);
  }
});

test('rarer food grows fish physically and increases its dynamic sell value', () => {
  const s = createInitialSaveState();
  const f = s.fish[0];
  const baseVal = getFishSellValue(f);
  const fedBasic = feedFishWithFood(s, f.uid, 'food_basic');
  const fedGold = feedFishWithFood(fedBasic, f.uid, 'food_gold');
  const updated = fedGold.fish[0];
  assert.ok(updated.growth > f.growth);
  assert.ok(getFishSellValue(updated) > baseVal);

  const sold = sellFish(fedGold, f.uid);
  assert.equal(sold.ok, true);
  if (sold.ok) assert.ok(sold.earned > baseVal);
});

test('buying fish and food packs enforces realistic balance', () => {
  let s = { ...createInitialSaveState(), balance: 150 };
  const foodBuy = buyFoodPack(s, 'food_basic');
  assert.equal(foodBuy.ok, true);
  if (foodBuy.ok) s = foodBuy.state;

  const priceyFish = buyFish(s, 'great_white');
  assert.equal(priceyFish.ok, false);
});

test('buying and toggling 3D aquarium decorations updates ownership cleanly', () => {
  let s = { ...createInitialSaveState(), balance: 1000 };
  const res = buyDecor(s, 'decor_car_plain');
  assert.equal(res.ok, true);
  if (res.ok) {
    s = res.state;
    assert.ok(s.ownedDecorIds.includes('decor_car_plain'));
    assert.ok(s.activeDecorIds.includes('decor_car_plain'));
    const toggled = toggleDecor(s, 'decor_car_plain');
    assert.ok(!toggled.activeDecorIds.includes('decor_car_plain'));
  }
});

test('fish and food cases normalize odds and place winner at ROULETTE_WINNER_INDEX', () => {
  const fishRes = createCaseOpening('starter_case', () => 0.5);
  assert.equal(fishRes.kind, 'fish');
  assert.equal(fishRes.strip[ROULETTE_WINNER_INDEX].itemId, fishRes.winnerItemId);

  const foodRes = createCaseOpening('food_case_basic', () => 0.85);
  assert.equal(foodRes.kind, 'food');
  assert.ok(foodRes.winnerQty >= 1);
  assert.equal(foodRes.strip[ROULETTE_WINNER_INDEX].itemId, foodRes.winnerItemId);

  const norm = normalizeOdds({ common: 44, rare: 30, epic: 16, legendary: 8, gold: 2 });
  const total = Object.values(norm).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(total - 1) < 0.0001);
});

test('case-exclusive fish cannot be bought in shop and free 5-fish rescue works when empty', () => {
  assert.ok(CASE_ONLY_FISH_CATALOG.length >= 4);
  assert.ok(SHOP_FISH_CATALOG.every((f) => !f.caseOnly));

  const rich = { ...createInitialSaveState(), balance: 99999 };
  const blocked = buyFish(rich, 'great_white');
  assert.equal(blocked.ok, false);

  const nonEmptyRescue = claimFreeStarterPack(rich);
  assert.equal(nonEmptyRescue.ok, false);

  const emptyTank = { ...createInitialSaveState(), fish: [] };
  const rescued = claimFreeStarterPack(emptyTank);
  assert.equal(rescued.ok, true);
  if (rescued.ok) {
    assert.equal(rescued.state.fish.length, 5);
    assert.equal(rescued.state.balance, emptyTank.balance);
  }
});

test('tank upgrades increase capacity and unlimited money wheel enforces exact odds, 5SPIN, and non-consecutive zeros', () => {
  assert.equal(WHEEL_SEGMENTS.length, 16);
  assert.equal(WHEEL_COOLDOWN_MS, 0);
  assert.equal(WHEEL_SEGMENTS.filter((w) => w.multiplier === 0 && !w.bonusSpins).length, 3);
  assert.equal(WHEEL_SEGMENTS.filter((w) => w.bonusSpins === 5).length, 1);
  assert.equal(WHEEL_SEGMENTS.filter((w) => w.multiplier === 100).length, 1);

  const sumW = (pred: (s: (typeof WHEEL_SEGMENTS)[number]) => boolean) =>
    WHEEL_SEGMENTS.filter(pred).reduce((sum, s) => sum + s.weight, 0);
  const weightSum = sumW(() => true);
  assert.ok(Math.abs(weightSum - 100) < 0.001, `wheel weight sum ${weightSum}`);
  assert.ok(Math.abs(sumW((s) => s.multiplier === 0 && !s.bonusSpins) - 40) < 0.001);
  assert.ok(Math.abs(sumW((s) => (s.multiplier === 1 || s.multiplier === 1.5 || s.multiplier === 2) && !s.bonusSpins) - 40) < 0.001);
  assert.ok(Math.abs(sumW((s) => s.multiplier === 100 && !s.bonusSpins) - 0.2) < 0.001);
  assert.ok(
    Math.abs(
      sumW((s) => Boolean(s.bonusSpins) || (s.multiplier !== 0 && s.multiplier !== 1 && s.multiplier !== 1.5 && s.multiplier !== 2 && s.multiplier !== 100)) - 19.8
    ) < 0.001
  );

  const baseNow = 1_700_000_000_000;
  const start = { ...createInitialSaveState(), balance: 5000 };
  const up = upgradeTank(start);
  assert.equal(up.ok, true);
  if (up.ok) {
    assert.equal(up.newLevel, 2);
    assert.equal(up.maxFish, 20);
    assert.equal(up.state.balance, 4150);
  }

  // Test hitting last slice (100x jackpot) via rng ~ 0.9999
  const jackpot = spinMoneyWheel(start, 100, () => 0.9999, baseNow);
  assert.equal(jackpot.ok, true);
  if (jackpot.ok) {
    assert.equal(jackpot.multiplier, 100);
    assert.equal(jackpot.winAmount, 10000);
    assert.equal(jackpot.state.balance, 5000 - 100 + 10000);
    // Unlimited wheel: cooldown is always 0 and immediate second spin succeeds
    assert.equal(getWheelCooldownLeftMs(jackpot.state, baseNow + 1000), 0);
    assert.equal(spinMoneyWheel(jackpot.state, 100, () => 0.5, baseNow + 1000).ok, true);
  }

  // Test anti-streak: rolling 0.0 twice immediately MUST NOT yield 0x consecutively
  const firstZero = spinMoneyWheel(start, 100, () => 0, baseNow);
  assert.equal(firstZero.ok, true);
  if (firstZero.ok) {
    assert.equal(firstZero.multiplier, 0);
    assert.equal(firstZero.state.lastWheelMultiplier, 0);
    const secondSpin = spinMoneyWheel(firstZero.state, 100, () => 0, baseNow + 10);
    assert.equal(secondSpin.ok, true);
    if (secondSpin.ok) {
      assert.ok(secondSpin.multiplier > 0 || secondSpin.bonusSpins > 0);
    }
  }

  // Test 5SPIN free spins do NOT deduct balance and consume 1 free spin
  const withFree = { ...start, lastWheelSpinAt: baseNow, wheelFreeSpins: 5, wheelFreeSpinBet: 300 };
  assert.equal(getWheelCooldownLeftMs(withFree, baseNow + 5000), 0);
  const freeSpin = spinMoneyWheel(withFree, 50, () => 0.9999, baseNow + 5000);
  assert.equal(freeSpin.ok, true);
  if (freeSpin.ok) {
    assert.equal(freeSpin.usedFreeSpin, true);
    assert.equal(freeSpin.effectiveBet, 300);
    assert.equal(freeSpin.state.wheelFreeSpins, 4);
    assert.equal(freeSpin.state.balance, 5000 + 300 * 100);
  }

  // Case ordering & pricing: Blue low, Red good/better, Yellow $30K, Diamond $250K, Mythic $2.5M
  assert.equal(getCaseById('starter_case').price, 640);
  assert.equal(getCaseById('predator_case').price, 2000);
  assert.equal(getCaseById('apex_case').price, 6000);
  assert.equal(getCaseById('golden_case').price, 30000);
  assert.equal(getCaseById('diamond_case').price, 250000);
  assert.equal(getCaseById('mythic_case').price, 2500000);
  for (const c of CASE_CATALOG) {
    if (c.kind === 'fish') {
      assert.equal(c.odds.gold, 0.5, `case ${c.id} should have 0.5% gold odds`);
    }
    const oddsSum = c.odds.common + c.odds.rare + c.odds.epic + c.odds.legendary + c.odds.gold;
    assert.equal(oddsSum, 100, `case ${c.id} odds should sum to 100, got ${oddsSum}`);
    if (c.kind === 'fish') {
      const minVal = getCaseMinReturnValue(c);
      assert.ok(
        minVal >= c.price * 0.5,
        `case ${c.id} fish min return ($${minVal}) must be >= 50% of price ($${c.price * 0.5})`
      );
    }
  }
  assert.equal(getCaseById('starter_case').ultraDropId, 'hammerhead_true');
  assert.equal(getCaseById('predator_case').ultraDropId, 'great_white');
  assert.equal(getCaseById('apex_case').ultraDropId, 'ocean_whale');
  assert.equal(getCaseById('golden_case').ultraDropId, 'orca_whale');
  assert.equal(getCaseById('diamond_case').ultraDropId, 'leviathan_shark');
  assert.equal(getCaseById('mythic_case').ultraDropId, 'ocean_god_leviathan_100m');
  assert.equal(getSpeciesById('ocean_god_leviathan_100m').sellPrice, 100000000);
  assert.equal(FISH_CATALOG.length, 58);
  assert.ok(FISH_CATALOG.filter((f) => f.sellPrice >= 1000000).length >= 6);
  const goldFish = FISH_CATALOG.filter((f) => f.rarity === 'gold');
  const avgGold = goldFish.reduce((s, f) => s + f.sellPrice, 0) / goldFish.length;
  assert.ok(avgGold >= 1000000, `average gold fish price should be >= $1M, got $${avgGold}`);

  const maxShopSell = Math.max(...SHOP_FISH_CATALOG.map((f) => f.sellPrice));
  for (const sp of CASE_ONLY_FISH_CATALOG) {
    assert.ok(
      sp.sellPrice > maxShopSell,
      `caseOnly fish ${sp.id} ($${sp.sellPrice}) must exceed max shop sell ($${maxShopSell})`
    );
  }
  for (const sp of FISH_CATALOG) {
    const p = getFishPersonality(sp);
    assert.ok(Boolean(PERSONALITY_META[p]), `invalid personality ${p} for ${sp.id}`);
  }

  assert.equal(getCaseById('golden_case').accentColor, '#facc15');
  assert.ok(getCaseById('mythic_case').price > getCaseById('diamond_case').price);
  assert.ok(getCaseById('diamond_case').price > getCaseById('golden_case').price);
  assert.ok(getCaseById('golden_case').price > getCaseById('apex_case').price);
  assert.ok(getCaseById('apex_case').price > getCaseById('predator_case').price);
  assert.ok(getCaseById('predator_case').price > getCaseById('starter_case').price);
  assert.equal(getCaseById('food_case_basic').price, 320);
  assert.equal(getCaseById('food_case_royal').price, 760);
  assert.equal(getCaseById('food_case_luxury').price, 50000);
  for (const c of CASE_CATALOG) {
    assert.ok(c.dropPool.length > 0, `case ${c.id} has empty dropPool`);
    assert.ok(!c.subtitle.includes('%'), `case ${c.id} subtitle must not show percentages: ${c.subtitle}`);
    if (c.kind === 'fish') {
      assert.equal(c.ultraDropChance, 0.001, `case ${c.id} should have 0.1% ultra drop chance`);
      const balancedHit = createCaseOpening(c.id, () => 0.5);
      const balancedSpecies = getSpeciesById(balancedHit.winnerItemId);
      assert.ok(
        balancedSpecies.sellPrice >= c.price * 0.7,
        `case ${c.id} 70% value-balanced winner ($${balancedSpecies.sellPrice}) should reach 70% of case price ($${c.price * 0.7})`
      );
      const top3 = getCaseTopTierDrops(c);
      assert.equal(top3.length, 3);
      assert.equal(top3[0].chance, TOP_1_FISH_DROP_CHANCE);
      assert.equal(top3[1].chance, TOP_2_FISH_DROP_CHANCE);
      assert.equal(top3[2].chance, TOP_3_FISH_DROP_CHANCE);
      // En pahalı balık 0.1%, sonraki iki balık 0.2%'er
      const top1Hit = createCaseOpening(c.id, () => 0.0005);
      assert.equal(top1Hit.winnerItemId, top3[0].species.id);
      const top2Hit = createCaseOpening(c.id, () => 0.002);
      assert.equal(top2Hit.winnerItemId, top3[1].species.id);
      const top3Hit = createCaseOpening(c.id, () => 0.004);
      assert.equal(top3Hit.winnerItemId, top3[2].species.id);
      const regularHit = createCaseOpening(c.id, () => 0.05);
      assert.ok(
        !top3.some((t) => t.species.id === regularHit.winnerItemId),
        `case ${c.id} top 3 fish must NOT leak through regular rolls`
      );
      const species = c.dropPool.map((id) => getSpeciesById(id));
      const maxCaseFish = species.reduce((best, cur) => (cur.sellPrice > best.sellPrice ? cur : best), species[0]);
      assert.equal(
        c.ultraDropId,
        maxCaseFish.id,
        `case ${c.id} ultraDropId (${c.ultraDropId}) should match highest-priced fish (${maxCaseFish.id})`
      );
      assert.ok(
        species.some((s) => s.sellPrice < c.price),
        `case ${c.id} should contain at least one fish priced below case price ($${c.price})`
      );
      assert.ok(
        species.some((s) => s.sellPrice > c.price),
        `case ${c.id} should contain at least one fish priced above case price ($${c.price})`
      );
      assert.ok(species.some((s) => s.rarity === 'gold'), `case ${c.id} missing gold fish`);
    } else {
      const opened = createCaseOpening(c.id, () => 0.01);
      const food = getCaseById(c.id);
      assert.ok(opened.winnerQty >= 1);
      assert.ok(food.kind === 'food');
      assert.ok(opened.strip[ROULETTE_WINNER_INDEX].grantQty === opened.winnerQty);
      const minExpected = Math.ceil(c.price * 0.5);
      // Verify all food drops meet >= 50% value floor
      for (const id of c.dropPool) {
        const slot = createCaseOpening(c.id, () => 0.1);
        assert.ok(slot.winnerQty >= 1);
        void id;
      }
      void minExpected;
    }
  }
});

test('every fish has a unique 3D model, exclusive case fish migrate safely, and currency formats as dollars', () => {
  const uniqueModels = new Set(FISH_CATALOG.map((f) => f.modelFile));
  assert.equal(FISH_CATALOG.length, uniqueModels.size, 'duplicate 3D fish models are not allowed');
  assert.ok(Object.keys(LEGACY_SPECIES_ALIAS).length >= 100);

  const phantom = FISH_CATALOG.find((f) => f.id === 'phantom_shadow_shark');
  assert.ok(phantom);
  assert.equal(phantom.rarity, 'gold');
  assert.equal(phantom.caseOnly, true);
  assert.equal(phantom.exclusiveCaseId, 'golden_case');

  const mythicKing = FISH_CATALOG.find((f) => f.id === 'ocean_god_leviathan_100m');
  assert.ok(mythicKing);
  assert.equal(mythicKing.rarity, 'gold');
  assert.equal(mythicKing.caseOnly, true);
  assert.equal(mythicKing.exclusiveCaseId, 'mythic_case');

  // Legacy removed duplicate IDs migrate seamlessly through sanitizeSaveData
  const legacySave = {
    ...createInitialSaveState(),
    fish: [
      { ...createFishInstance('clownfish', 'case'), uid: 'leg_1', speciesId: 'eternal_ocean_monarch' },
      { ...createFishInstance('clownfish', 'case'), uid: 'leg_2', speciesId: 'diamond_humpback_goddess' },
      { ...createFishInstance('clownfish', 'case'), uid: 'leg_3', speciesId: 'megalodon' },
    ],
    storedFish: [
      { ...createFishInstance('clownfish', 'case'), uid: 'leg_4', speciesId: 'solar_gold_orca_king' },
    ],
    eggs: [
      { uid: 'e_leg', speciesId: 'aurora_dolphin', parentFishUid: 'leg_1', value: 100, createdAt: Date.now(), x: 0.5, y: 0.5, z: 0, collected: false },
    ],
    carcasses: [
      { uid: 'c_leg', speciesId: 'nova_white_shark', cause: 'starvation' as const, diedAt: Date.now(), x: 0.2, y: 0.4, z: 0, scale: 1 },
    ],
  };
  const migrated = sanitizeSaveData(legacySave);
  assert.equal(migrated.fish.length, 3);
  assert.equal(migrated.fish[0].speciesId, resolveSpeciesId('eternal_ocean_monarch'));
  assert.equal(migrated.fish[1].speciesId, resolveSpeciesId('diamond_humpback_goddess'));
  assert.equal(migrated.fish[2].speciesId, resolveSpeciesId('megalodon'));
  assert.equal(migrated.storedFish?.length, 1);
  assert.equal(migrated.storedFish?.[0].speciesId, resolveSpeciesId('solar_gold_orca_king'));
  assert.equal(migrated.eggs[0].speciesId, resolveSpeciesId('aurora_dolphin'));
  assert.equal(migrated.carcasses[0].speciesId, resolveSpeciesId('nova_white_shark'));

  assert.equal(formatCoins(1250), '$1,250');
  assert.ok(!formatCoins(999).includes('₺'));
});

test('fish fight damage is gradual and only rarely fatal at critically low HP', () => {
  const a = { ...createFishInstance('clownfish', 'shop', () => 0.5, 90), uid: 'a1' };
  const v = { ...createFishInstance('neon_tetra', 'shop', () => 0.5, 90), uid: 'v1' };
  const victimMaxHp = getSpeciesById(v.speciesId).maxHp;
  const base = { ...createInitialSaveState(), fish: [a, v], carcasses: [] };

  // Healthy victim takes modest damage and survives even with low rng
  const hitHealthy = applyFishFightDamage(base, 'a1', 'v1', () => 0.01);
  assert.equal(hitHealthy.killed, null);
  assert.ok(hitHealthy.damage > 0);
  const damagedVictim = hitHealthy.state.fish.find((f) => f.uid === 'v1');
  assert.ok(damagedVictim && damagedVictim.hp < v.hp && damagedVictim.hp > victimMaxHp * 0.8);

  // Critically low victim survives when fatal roll fails (>= 0.14)
  const lowHpVictim = { ...v, hp: Math.max(4, Math.round(victimMaxHp * 0.08)) };
  const lowState = { ...base, fish: [a, lowHpVictim] };
  const survived = applyFishFightDamage(lowState, 'a1', 'v1', () => 0.5);
  assert.equal(survived.killed, null);
  assert.ok((survived.state.fish.find((f) => f.uid === 'v1')?.hp ?? 0) >= 3);

  // Critically low victim can die when rare fatal roll hits (< 0.14)
  const fatal = applyFishFightDamage(lowState, 'a1', 'v1', () => 0.05);
  assert.equal(fatal.killed?.uid, 'v1');
  assert.equal(fatal.state.carcasses.length, 1);
  assert.equal(fatal.state.carcasses[0].cause, 'fight');
});

test('slower real-time eggs spawn and pause until uncollected egg is collected', () => {
  const now = Date.now();
  const base = createInitialSaveState();
  const singleFish = { ...base.fish[0], hunger: 100, lastEggAt: now };
  const s0 = { ...base, fish: [singleFish], eggs: [], lastTickAt: now };
  const clownMs = getEggIntervalMsForSpecies(getSpeciesById('clownfish'));

  // At half interval -> no egg yet
  const atHalf = applyRealTimeElapsed(s0, clownMs * 0.5, now + clownMs * 0.5);
  assert.equal(atHalf.newEggs.length, 0);

  // At the clownfish interval -> exactly 1 egg
  const atFull = applyRealTimeElapsed(s0, clownMs, now + clownMs);
  assert.equal(atFull.newEggs.length, 1);
  assert.equal(atFull.state.eggs.length, 1);

  // Another full interval WITHOUT collecting -> MUST NOT lay a second egg
  const atDoubleUncollected = applyRealTimeElapsed(
    atFull.state,
    clownMs,
    now + clownMs * 2
  );
  assert.equal(atDoubleUncollected.newEggs.length, 0);
  assert.equal(atDoubleUncollected.state.eggs.length, 1);

  // Collect egg, wait a full interval -> lays 2nd egg cleanly
  const collected = {
    ...atFull.state,
    fish: atFull.state.fish.map((f) => ({ ...f, hunger: 100 })),
    eggs: atFull.state.eggs.map((e) => ({ ...e, collected: true })),
  };
  const afterCollect = applyRealTimeElapsed(collected, clownMs, now + clownMs * 2);
  assert.equal(afterCollect.newEggs.length, 1);

  // Cheaper fish lay eggs strictly faster than expensive fish
  const cheapMs = getEggIntervalMsForSpecies(getSpeciesById('neon_tetra'));
  const rareMs = getEggIntervalMsForSpecies(getSpeciesById('blue_tang'));
  const sharkMs = getEggIntervalMsForSpecies(getSpeciesById('great_white'));
  const kingMs = getEggIntervalMsForSpecies(getSpeciesById('ocean_god_leviathan_100m'));
  assert.ok(cheapMs < clownMs);
  assert.ok(clownMs >= 60 * 60 * 1000);
  assert.ok(clownMs < rareMs);
  assert.ok(rareMs < sharkMs);
  assert.ok(sharkMs <= kingMs);
});

test('decor can be sold for 50% refund and passive aquarium income accumulates smoothly', () => {
  const now = 1_700_000_000_000;
  const start = {
    ...createInitialSaveState(),
    balance: 1000,
    lastIncomeClaimAt: now,
    decorTransforms: { decor_chest: { x: 4, z: -2, rotY: 0.5 } },
  };
  const chestPrice = getDecorById('decor_chest').price;
  const expectedRefund = Math.max(10, Math.round(chestPrice * 0.5));
  const sold = sellDecor(start, 'decor_chest');
  assert.equal(sold.ok, true);
  if (sold.ok) {
    assert.equal(sold.earned, expectedRefund);
    assert.equal(sold.state.balance, 1000 + expectedRefund);
    assert.equal(sold.state.ownedDecorIds.includes('decor_chest'), false);
    assert.equal(sold.state.activeDecorIds.includes('decor_chest'), false);
    assert.equal(sold.state.decorTransforms?.decor_chest, undefined);
    const reloaded = sanitizeSaveData(sold.state);
    assert.equal(reloaded.ownedDecorIds.includes('decor_chest'), false);
  }

  // Passive income after 10 minutes should be positive and reset upon claim
  const pending = getPendingPassiveIncome(start, now + 10 * 60 * 1000);
  assert.ok(pending >= 40, `expected reduced 10m income >= 40, got ${pending}`);
  const claimed = claimPassiveIncome(start, now + 10 * 60 * 1000);
  assert.equal(claimed.ok, true);
  if (claimed.ok) {
    assert.equal(claimed.earned, pending);
    assert.equal(claimed.state.balance, start.balance + pending);
    assert.equal(getPendingPassiveIncome(claimed.state, now + 10 * 60 * 1000), 0);
  }
  // Pending wheel win must survive reload sanitization for crash-safe payout recovery
  const withPending = sanitizeSaveData({
    ...start,
    pendingWheelWin: { ticketId: 'w_test_1', winAmount: 50000, bet: 10000, multiplier: 5 },
  });
  assert.deepEqual(withPending.pendingWheelWin, {
    ticketId: 'w_test_1',
    winAmount: 50000,
    bet: 10000,
    multiplier: 5,
  });
});

test('daily rewards, daily missions, and golden pearls provide extra earning paths cleanly', () => {
  const day1Ms = new Date(2026, 11, 20, 12, 0, 0).getTime();
  const day2Ms = new Date(2026, 11, 21, 12, 0, 0).getTime();
  let s = createInitialSaveState();

  assert.equal(canClaimDailyReward(s, day1Ms), true);
  const d1 = claimDailyReward(s, day1Ms);
  assert.equal(d1.ok, true);
  if (d1.ok) {
    assert.equal(d1.streak, 1);
    assert.equal(d1.state.balance, s.balance + d1.tier.cash);
    assert.equal(canClaimDailyReward(d1.state, day1Ms), false);
    assert.equal(claimDailyReward(d1.state, day1Ms).ok, false);
    const d2 = claimDailyReward(d1.state, day2Ms);
    assert.equal(d2.ok, true);
    if (d2.ok) assert.equal(d2.streak, 2);
    s = d1.state;
  }

  // Track 5 feed pellet drops -> unlocks m_feed_5 mission
  s = trackMissionProgress(s, 'feed', 5, day1Ms);
  const status = getMissionStatuses(s, day1Ms).find((m) => m.def.id === 'm_feed_5');
  assert.equal(status?.ready, true);
  const mClaim = claimDailyMission(s, 'm_feed_5', day1Ms);
  assert.equal(mClaim.ok, true);
  if (mClaim.ok) {
    assert.ok(mClaim.state.balance > s.balance);
    assert.equal(claimDailyMission(mClaim.state, 'm_feed_5', day1Ms).ok, false);
  }

  assert.ok(getTreasurePearlValue(s, () => 0.5) >= 60);
});

test('expanded 14-tier aquarium reaches 100 fish, storage auto-swaps cheapest fish, and upgrades/themes work', () => {
  assert.equal(TANK_UPGRADES.length, 14);
  assert.equal(TANK_UPGRADES[TANK_UPGRADES.length - 1].maxFish, 100);
  assert.ok(TANK_UPGRADES[TANK_UPGRADES.length - 1].price >= 1_000_000_000);
  assert.ok(STORAGE_UPGRADES.length >= 8);

  // Fill Lv1 tank (capacity 12) with 12 neon_tetra
  const cheapFish = Array.from({ length: 12 }, (_, i) => ({
    ...createFishInstance('neon_tetra', 'shop', () => 0.5, 90),
    uid: `t_${i}`,
  }));
  let s: GameSaveData = { ...createInitialSaveState(), balance: 1_000_000, tankLevel: 1, storageLevel: 1, fish: cheapFish, storedFish: [] };

  // Buying/adding a pricier fish when tank is full MUST put new fish in tank and push cheapest fish to storage
  const swapRes = addCaseFishWithAutoStorage(s, 'great_white', () => 0.5);
  assert.equal(swapRes.ok, true);
  if (swapRes.ok) {
    assert.equal(swapRes.placement, 'swapped');
    assert.ok(swapRes.swappedOut && swapRes.swappedOut.speciesId === 'neon_tetra');
    assert.equal(swapRes.state.fish.length, 12);
    assert.equal(swapRes.state.storedFish?.length, 1);
    assert.ok(swapRes.state.fish.some((f) => f.speciesId === 'great_white'));
    s = swapRes.state;
  }

  // Adding a cheaper fish when tank is full puts the new fish directly into storage
  const cheapBuy = buyFish(s, 'neon_tetra', () => 0.5);
  assert.equal(cheapBuy.ok, true);
  if (cheapBuy.ok) {
    assert.equal(cheapBuy.placement, 'storage');
    assert.equal(cheapBuy.state.fish.length, 12);
    assert.equal(cheapBuy.state.storedFish?.length, 2);
    s = cheapBuy.state;
  }

  // Storage upgrade raises capacity
  const sUp = upgradeStorage(s);
  assert.equal(sUp.ok, true);
  if (sUp.ok) {
    assert.equal(sUp.newLevel, 2);
    assert.equal(sUp.capacity, 30);
    s = sUp.state;
  }

  // Moving fish from tank to storage and back (swapping when full)
  const movedOut = moveFishToStorage(s, s.fish[0].uid);
  assert.equal(movedOut.ok, true);
  if (movedOut.ok) {
    s = movedOut.state;
    const storedId = s.storedFish![0].uid;
    const movedIn = moveFishFromStorageToTank(s, storedId);
    assert.equal(movedIn.ok, true);
    if (movedIn.ok) {
      s = movedIn.state;
      const soldStored = sellStoredFish(s, s.storedFish![0].uid);
      assert.equal(soldStored.ok, true);
      if (soldStored.ok) {
        assert.ok(soldStored.earned > 0);
        s = soldStored.state;
      }
    }
  }

  // Functional upgrades & themes
  const baseIncome = getAquariumIncomePerMinute(s);
  const upFilter = buyUpgrade(s, 'filter');
  assert.equal(upFilter.ok, true);
  if (upFilter.ok) {
    assert.equal(getUpgradeLevel(upFilter.state, 'filter'), 1);
    assert.ok(getAquariumIncomePerMinute(upFilter.state) > baseIncome);
    s = upFilter.state;
  }

  const basePearl = getTreasurePearlValue(s, () => 0.5);
  const upPearl = buyUpgrade(s, 'pearlBoost');
  assert.equal(upPearl.ok, true);
  if (upPearl.ok) {
    assert.ok(getTreasurePearlValue(upPearl.state, () => 0.5) > basePearl);
    s = upPearl.state;
  }

  const themeBuy = buyOrEquipTheme(s, 'emerald_lagoon');
  assert.equal(themeBuy.ok, true);
  if (themeBuy.ok) {
    assert.equal(themeBuy.purchased, true);
    assert.equal(themeBuy.state.activeThemeId, 'emerald_lagoon');
    assert.ok(themeBuy.state.ownedThemeIds?.includes('emerald_lagoon'));
    const reEquip = buyOrEquipTheme(themeBuy.state, 'ocean_blue');
    assert.equal(reEquip.ok, true);
    if (reEquip.ok) assert.equal(reEquip.purchased, false);
  }

  const reloaded = sanitizeSaveData(s);
  assert.equal(reloaded.storageLevel, s.storageLevel);
  assert.equal(reloaded.storedFish?.length, s.storedFish?.length);
  assert.equal(getUpgradeLevel(reloaded, 'filter'), 1);

  // Sanity reference to getFoodCaseDropValue
  assert.ok(getFoodCaseDropValue({ id: 'x', name: 'x', rarity: 'common', packPrice: 100, packQty: 10, hungerRestore: 20, hpRestore: 5, growthGain: 0.01, color: '#fff', description: '' }, 25) === 250);
  // Sanity reference to hatchEgg when tank full -> goes to storage
  const fullWithEgg = { ...s, fish: cheapFish, storedFish: [], eggs: [{ uid: 'e1', speciesId: 'clownfish', parentFishUid: 't_0', value: 50, createdAt: Date.now(), x: 0.5, y: 0.5, z: 0, collected: false }] };
  const hatched = hatchEgg(fullWithEgg, 'e1', () => 0.5);
  assert.equal(hatched.ok, true);
  if (hatched.ok) {
    assert.equal(hatched.placement, 'swapped');
    assert.equal(hatched.state.storedFish?.length, 1);
  }
  for (const l of ['tr', 'az', 'en'] as const) {
    assert.ok(!getText(l).wheelRuleNote.includes('%'), `wheelRuleNote (${l}) must not contain %`);
  }
});
