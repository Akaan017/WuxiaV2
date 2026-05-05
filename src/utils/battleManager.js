const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { getPlayer, savePlayer } = require('./db');
const { getRealmLabel, addExp } = require('./cultivation');
const { getMoveset, getMoveById } = require('./moves');
const { getSkillStatBonuses, checkCombo } = require('./skillTree');
const { checkTitles } = require('./titles');
const { getPetPassive, applyPetPassive } = require('./pets');
const { getCurrentWeather, applyWeatherToFighter } = require('./weather');

const activeBattles = new Map();

// ── Arena Conditions ──────────────────────────────────────────────────────────
const ARENAS = [
  { name: 'Volcanic Crater',    emoji: '🌋', effect: 'Flame +20% dmg. All lose 2% HP/turn.',          id: 'volcanic' },
  { name: 'Shadow Forest',      emoji: '🌑', effect: 'Shadow +15% evasion.',                           id: 'shadow_forest' },
  { name: 'Thunder Plateau',    emoji: '⛰️',  effect: 'Lightning +15% stun chance. +10% speed all.',   id: 'thunder' },
  { name: 'Sacred Spring',      emoji: '💧', effect: 'Healing +30%. Nature fighters regenerate.',      id: 'sacred_spring' },
  { name: 'Ancient Dojo',       emoji: '🏯', effect: 'Sword +15% dmg. Crits more likely.',             id: 'dojo' },
  { name: 'Void Rift',          emoji: '🌌', effect: 'All moves pierce DEF. Defense halved.',          id: 'void_rift' },
  { name: 'Mortal Plains',      emoji: '🌾', effect: 'No special modifiers.',                          id: 'plains' },
];

function rollArena() { return ARENAS[Math.floor(Math.random() * ARENAS.length)]; }

// ── Fighter Build ─────────────────────────────────────────────────────────────
function buildFighter(player, isPvE = false) {
  const s = player.stats;
  const realmBonus = (player.realmIndex * 4 + player.stageIndex) * 5;
  const sb = isPvE ? {} : (getSkillStatBonuses(player) || {});
  const b = (val, pct) => Math.floor(val * (1 + (pct || 0)));
  const maxHp = b(s.hp + realmBonus, sb.hpPct);
  return {
    userId: player.userId, username: player.username,
    daoPath: player.daoPath, realmLabel: getRealmLabel(player),
    realmIndex: player.realmIndex, stageIndex: player.stageIndex,
    bloodline: player.bloodline || { name: 'Mortal', emoji: '👤', passive: 'none' },
    skillTree: player.skillTree || {},
    maxHp, hp: maxHp,
    attack:  b(s.attack  + Math.floor(realmBonus / 4), sb.atkPct),
    defense: b(s.defense + Math.floor(realmBonus / 6), sb.defPct),
    speed:   b(s.speed   + Math.floor(realmBonus / 5), sb.spdPct),
    special: b(s.special + Math.floor(realmBonus / 4), sb.spePct),
    critBonus: sb.critBonus || 0, evasion: sb.evasion || 0,
    statStages: { attack: 0, defense: 0, speed: 0 },
    effects: [], moveset: getMoveset(player.daoPath), ppUsed: {},
    ultimateUsed: false, phoenixUsed: false, prevMove: null, comboReady: null,
  };

  // Apply pet passive
  if (!isPvE) {
    const petPassive = getPetPassive(player);
    if (petPassive) applyPetPassive(fighter, petPassive);
  }

  // Apply current weather
  const weather = getCurrentWeather();
  applyWeatherToFighter(fighter, weather);

  return fighter;
}

const STAGE_MULT = [0.25,0.28,0.33,0.40,0.50,0.67,1.0,1.5,2.0,2.5,3.0,3.5,4.0];
function stageValue(base, stage) {
  return Math.floor(base * STAGE_MULT[Math.min(Math.max(stage + 6, 0), 12)]);
}

// ── Damage Calc ───────────────────────────────────────────────────────────────
function calcDamage(attacker, defender, move, arena, mult = 1.0) {
  let atk = move.type === 'special'
    ? stageValue(attacker.special, attacker.statStages.attack)
    : stageValue(attacker.attack,  attacker.statStages.attack);
  if (attacker.bloodline?.passive === 'dragon') atk = Math.floor(atk * 1.2);
  if (attacker.bloodline?.passive === 'demon')  atk = Math.floor(atk * 1.25);
  const isCelestialHoly = attacker.bloodline?.passive === 'celestial' && move.type === 'special';
  let def = (move.effect === 'pierce' || arena?.id === 'void_rift' || isCelestialHoly)
    ? 1 : stageValue(defender.defense, defender.statStages.defense);
  if (defender.bloodline?.passive === 'beast') def = Math.floor(def * 1.15);
  let areaMult = 1.0;
  if (arena) {
    if (arena.id === 'volcanic'     && attacker.daoPath === 'Flame')     areaMult = 1.2;
    if (arena.id === 'dojo'         && attacker.daoPath === 'Sword')     areaMult = 1.15;
    if (arena.id === 'shadow_forest'&& attacker.daoPath === 'Shadow')    areaMult = 1.15;
    if (arena.id === 'thunder'      && attacker.daoPath === 'Lightning') areaMult = 1.1;
    if (arena.id === 'sacred_spring'&& attacker.daoPath === 'Nature')    areaMult = 1.1;
    if (arena.id === 'dojo') areaMult *= 1.05; // slightly higher crit in dojo handled below
  }
  const base = Math.floor(((2 * 5 / 5 + 2) * move.power * (atk / Math.max(def, 1))) / 50 + 2);
  const variance = 0.85 + Math.random() * 0.15;
  const critChance = 0.0625 + (attacker.critBonus || 0) + (arena?.id === 'dojo' ? 0.05 : 0);
  const crit = Math.random() < critChance ? 1.5 : 1.0;
  return { damage: Math.max(1, Math.floor(base * variance * crit * areaMult * mult)), crit: crit > 1 };
}

function hasEffect(f, type) { return f.effects.some(e => e.type === type); }

// ── Apply Move ────────────────────────────────────────────────────────────────
function applyMove(attacker, defender, move, arena, playerRef) {
  const lines = [];
  attacker.ppUsed[move.id] = (attacker.ppUsed[move.id] || 0) + 1;

  let evasion = defender.evasion || 0;
  if (arena?.id === 'shadow_forest' && defender.daoPath === 'Shadow') evasion += 0.15;
  const spdRatio = stageValue(attacker.speed, attacker.statStages.speed) /
                   Math.max(stageValue(defender.speed, defender.statStages.speed), 1);
  const hitChance = move.accuracy * Math.min(Math.max(spdRatio, 0.33), 3.0) * (1 - evasion);
  if (Math.random() * 100 > hitChance) {
    lines.push(`💨 *${attacker.username}*'s **${move.name}** missed!`);
    attacker.prevMove = move.id; return lines;
  }

  // Combo check
  let comboBonus = 1.0, comboLabel = null;
  if (attacker.prevMove && playerRef) {
    const combo = checkCombo(playerRef, attacker.prevMove, move.id);
    if (combo) { comboBonus = combo.bonus > 1 ? combo.bonus : 1.0; comboLabel = combo.label; attacker.comboReady = combo; }
  }

  // Ultimate
  const ULTIMATES = { immortal_sword:'void_slash', true_flame:'true_sun_fire', death_god:'death_mark', world_tree:'world_tree_slam', heavenly_tribulation:'nine_heaven_thunder' };
  let ultMult = 1.0;
  for (const [sk, mv] of Object.entries(ULTIMATES)) {
    if (move.id === mv && (attacker.skillTree?.[sk] >= 1) && !attacker.ultimateUsed) {
      ultMult = sk === 'true_flame' ? 2.5 : sk === 'death_god' ? 3.0 : 2.0;
      attacker.ultimateUsed = true;
      lines.push(`✨ **ULTIMATE ACTIVATED!** *${move.name}* — full power unleashed!`);
      break;
    }
  }

  lines.push(`⚡ *${attacker.username}* uses **${move.name}**!`);
  if (comboLabel) lines.push(comboLabel);

  // Dragon Breath — once per battle guaranteed 50 base damage extra
  if (attacker.dragonBreath && !attacker.dragonBreathUsed && move.type === 'special') {
    attacker.dragonBreathUsed = true;
    defender.hp = Math.max(0, defender.hp - 50);
    lines.push(`> 🐲 *Dragon Breath activates!* Extra **50** piercing damage!`);
  }

  if (move.type === 'attack' || move.type === 'special') {
    let totalMult = comboBonus * ultMult;
    // Iron Boar passive: +10% ATK on first move
    if (attacker.firstAtkBonus && !attacker.firstAtkUsed) {
      totalMult *= attacker.firstAtkBonus;
      attacker.firstAtkUsed = true;
    }
    const { damage, crit } = calcDamage(attacker, defender, move, arena, totalMult);
    if (crit) lines.push(`✨ *Critical strike!*`);
    let finalDmg = damage;
    // Chain lightning
    const chain = attacker.skillTree?.chain_lightning || 0;
    if (chain > 0 && Math.random() < chain * 0.1) { finalDmg *= 2; lines.push(`🔗 *Chain Lightning — double hit!*`); }
    // World tree double
    if (move.id === 'world_tree_slam' && attacker.skillTree?.world_tree >= 1 && ultMult > 1) { finalDmg *= 2; lines.push(`🌲 *Double World Tree Slam!*`); }
    defender.hp = Math.max(0, defender.hp - finalDmg);
    lines.push(`> 💢 Dealt **${finalDmg}** dmg to *${defender.username}*. (HP: ${defender.hp}/${defender.maxHp})`);
    // Lifesteal
    if (move.effect === 'drain' || attacker.comboReady?.effect === 'lifesteal30') {
      const pct = attacker.comboReady?.effect === 'lifesteal30' ? 0.3 : 0.5;
      const heal = Math.floor(finalDmg * pct);
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
      lines.push(`> 🩸 *${attacker.username}* absorbed **${heal}** HP.`);
    }
    // Flame body reflect
    if ((defender.skillTree?.flame_body || 0) >= 1 && move.type === 'attack') {
      const ref = Math.floor(finalDmg * defender.skillTree.flame_body * 0.05);
      attacker.hp = Math.max(0, attacker.hp - ref);
      lines.push(`> 🔥 Flame Body reflects **${ref}** dmg!`);
    }
  }

  if (move.type === 'utility' || move.type === 'defense') {
    if (move.effect === 'heal') {
      let pct = 0.25;
      if (attacker.daoPath === 'Nature') pct += (attacker.skillTree?.life_force || 0) * 0.15;
      if (attacker.daoPath === 'Flame')  pct += (attacker.skillTree?.phoenix_heart || 0) * 0.15;
      if (arena?.id === 'sacred_spring') pct += 0.30;
      const heal = Math.floor(attacker.maxHp * pct);
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
      lines.push(`> 💚 *${attacker.username}* restored **${heal}** HP. (HP: ${attacker.hp}/${attacker.maxHp})`);
    } else if (move.effect === 'boost_atk') { attacker.statStages.attack  = Math.min(6, attacker.statStages.attack  + 2); lines.push(`> 📈 *${attacker.username}*'s ATK rose!`); }
      else if (move.effect === 'boost_def') { attacker.statStages.defense = Math.min(6, attacker.statStages.defense + 2); lines.push(`> 🛡️ *${attacker.username}*'s DEF rose!`); }
      else if (move.effect === 'boost_spd') {
        const boost = 2 + (move.id === 'storm_aura' ? (attacker.skillTree?.storm_surge || 0) : 0);
        attacker.statStages.speed = Math.min(6, attacker.statStages.speed + boost);
        lines.push(`> 💨 *${attacker.username}*'s SPD rose${boost > 2 ? ' drastically' : ''}!`);
      }
  }

  // Status procs
  const bChance = 0.30 + (attacker.skillTree?.burning_soul || 0) * 0.20;
  const blChance= 0.35 + (attacker.skillTree?.venom_art    || 0) * 0.20;
  const sChance = 0.25 + (attacker.skillTree?.thunder_body || 0) * 0.05 + (arena?.id==='thunder' && attacker.daoPath==='Lightning' ? 0.15 : 0);
  const fBurn  = attacker.comboReady?.effect === 'burn_force';
  const fStun  = attacker.comboReady?.effect === 'stun_force';
  const fBleed = attacker.comboReady?.effect === 'pierce_bleed';
  if ((move.effect==='burn'  || fBurn)  && (fBurn  || Math.random()<bChance)  && !hasEffect(defender,'burn'))  { defender.effects.push({type:'burn', duration:3}); lines.push(`> 🔥 *${defender.username}* is **Burning**!`); }
  if ((move.effect==='bleed' || fBleed) && (fBleed || Math.random()<blChance) && !hasEffect(defender,'bleed')) { defender.effects.push({type:'bleed',duration:3}); lines.push(`> 🩸 *${defender.username}* is **Bleeding**!`); }
  if ((move.effect==='stun'  || fStun)  && (fStun  || Math.random()<sChance)  && !hasEffect(defender,'stun'))  { defender.effects.push({type:'stun', duration:1}); lines.push(`> ⚡ *${defender.username}* is **Stunned**!`); }

  attacker.prevMove = move.id; attacker.comboReady = null;
  return lines;
}

function processEffects(fighter, arena) {
  const lines = [];
  // Arena DoT / regen
  if (arena?.id === 'volcanic') {
    const d = Math.floor(fighter.maxHp * 0.02); fighter.hp = Math.max(0, fighter.hp - d);
    lines.push(`🌋 Heat burns *${fighter.username}* for **${d}**.`);
  }
  if (arena?.id === 'sacred_spring' && fighter.daoPath === 'Nature') {
    const r = Math.floor(fighter.maxHp * 0.03); fighter.hp = Math.min(fighter.maxHp, fighter.hp + r);
    lines.push(`💧 Spring heals *${fighter.username}* for **${r}**.`);
  }
  // Pet passive: regenPct (healing_song, celestial_aura)
  if (fighter.regenPct && fighter.regenPct > 0) {
    const r = Math.floor(fighter.maxHp * fighter.regenPct);
    fighter.hp = Math.min(fighter.maxHp, fighter.hp + r);
    lines.push(`💚 *${fighter.username}* regenerates **${r}** HP from familiar aura.`);
  }
  fighter.effects = fighter.effects.filter(e => {
    if (e.type==='burn')  { const d=Math.floor(fighter.maxHp*0.07); fighter.hp=Math.max(0,fighter.hp-d); lines.push(`🔥 *${fighter.username}* burns **${d}**. (${fighter.hp}/${fighter.maxHp})`); }
    if (e.type==='bleed') { const d=Math.floor(fighter.maxHp*0.05); fighter.hp=Math.max(0,fighter.hp-d); lines.push(`🩸 *${fighter.username}* bleeds **${d}**. (${fighter.hp}/${fighter.maxHp})`); }
    if (e.type==='stun')  lines.push(`⚡ *${fighter.username}* is stunned!`);
    e.duration--;
    if (e.duration<=0) { lines.push(`✅ *${fighter.username}* recovered from **${e.type}**.`); return false; }
    return true;
  });
  return lines;
}

// ── Embed & Buttons ───────────────────────────────────────────────────────────
const DE = { Sword:'⚔️', Flame:'🔥', Shadow:'🌑', Nature:'🌿', Lightning:'⚡' };
function buildBattleEmbed(battle) {
  const c = battle.challenger, d = battle.defender;
  const bar = (hp, max) => { const f=Math.round(Math.max(hp/max,0)*10); return `\`${'█'.repeat(f)}${'░'.repeat(10-f)}\` ${hp}/${max}`; };
  const fx = f => f.effects.map(e=>e.type==='burn'?'🔥':e.type==='bleed'?'🩸':'⚡').join('')||'—';
  const st = f => { const m=[]; if(f.statStages.attack!==0)m.push(`ATK${f.statStages.attack>0?'+':''}${f.statStages.attack}`); if(f.statStages.defense!==0)m.push(`DEF${f.statStages.defense>0?'+':''}${f.statStages.defense}`); if(f.statStages.speed!==0)m.push(`SPD${f.statStages.speed>0?'+':''}${f.statStages.speed}`); return m.length?`*(${m.join(', ')})*`:''; };
  const tl = battle.phase==='ended'?'⚔️ Battle Over':battle.turn===0?`⚔️ ${c.username}'s Turn`:`⚔️ ${d.username}'s Turn`;
  const arena   = battle.arena;
  const weather = getCurrentWeather();
  const descParts = [];
  if (arena) descParts.push(`${arena.emoji} **${arena.name}** — *${arena.effect}*`);
  if (weather && weather.id !== 'clear') descParts.push(`${weather.name} — *${weather.desc}*`);
  return new EmbedBuilder()
    .setColor(battle.phase==='ended'?0xFFD700:0xB8860B)
    .setTitle(`${DE[c.daoPath]||'⚔️'} ${c.username} vs ${d.username} ${DE[d.daoPath]||'⚔️'}`)
    .setDescription(descParts.length ? descParts.join('\n') : '\u200B')
    .addFields(
      { name:`${c.bloodline?.emoji||''} ${c.username}`, value:`${c.realmLabel}\nHP: ${bar(c.hp,c.maxHp)}\n${fx(c)} ${st(c)}`, inline:true },
      { name:'\u200B', value:'**VS**', inline:true },
      { name:`${d.bloodline?.emoji||''} ${d.username}`, value:`${d.realmLabel}\nHP: ${bar(d.hp,d.maxHp)}\n${fx(d)} ${st(d)}`, inline:true },
      { name:tl, value:battle.log.slice(-8).join('\n')||'*The battle begins...*' },
    )
    .setFooter({ text:'🔴 Attack  🔵 Special  ⚫ Defense  🟢 Utility' });
}

function buildMoveButtons(fighter, disabled=false) {
  const rows=[], moves=fighter.moveset.slice(0,8);
  for (let i=0;i<moves.length;i+=4) {
    const row=new ActionRowBuilder();
    moves.slice(i,i+4).forEach(m=>{
      const pp=m.pp-(fighter.ppUsed[m.id]||0);
      row.addComponents(new ButtonBuilder()
        .setCustomId(`battle_move:${m.id}`)
        .setLabel(`${m.name.replace(/[^\w\s]/g,'').trim()} (${pp})`)
        .setStyle(m.type==='attack'?ButtonStyle.Danger:m.type==='special'?ButtonStyle.Primary:m.type==='defense'?ButtonStyle.Secondary:ButtonStyle.Success)
        .setDisabled(disabled||pp<=0));
    });
    rows.push(row);
  }
  return rows;
}

// ── Start Battle ──────────────────────────────────────────────────────────────
async function startBattle(interaction, cPlayer, dPlayer, isPvE=false, pveLabel=null, client=null) {
  const channelId = interaction.channelId;
  if (!isPvE && activeBattles.has(channelId))
    return interaction.reply({ content:'⚠️ A battle is already active here!', ephemeral:true });

  const arena = rollArena();
  const battle = {
    turn:0, phase:'select',
    challenger: buildFighter(cPlayer), defender: buildFighter(dPlayer, isPvE),
    log:[], arena, isPvE, channelId, messageId:null,
    client, // store for NPC-first scenario
  };

  const cs = stageValue(battle.challenger.speed, 0);
  const ds = stageValue(battle.defender.speed,   0);

  // PvE: player is always turn=0. If NPC is faster it auto-acts first via setTimeout.
  // PvP: normal speed-based first-mover.
  const npcGoesFirst = isPvE && ds > cs;

  if (!isPvE) {
    battle.turn = cs >= ds ? 0 : 1;
  }

  const first = isPvE
    ? (npcGoesFirst ? battle.defender : battle.challenger)
    : (battle.turn === 0 ? battle.challenger : battle.defender);

  battle.log.push(`🏁 **${first.username}** moves first! Arena: ${arena.emoji} ${arena.name}`);

  const embed  = buildBattleEmbed(battle);
  // Disable player buttons while NPC takes its first move
  const rows   = isPvE
    ? buildMoveButtons(battle.challenger, npcGoesFirst)
    : buildMoveButtons(first);
  const content = isPvE
    ? `<@${cPlayer.userId}> ⚔️ ${pveLabel||'PvE'}`
    : `<@${cPlayer.userId}> ⚔️ <@${dPlayer.userId}>`;

  const method = interaction.replied||interaction.deferred?'followUp':'reply';
  const msg = await interaction[method]({ content, embeds:[embed], components:rows, fetchReply:true });
  battle.messageId = msg.id;
  activeBattles.set(channelId, battle);

  // If NPC is faster, trigger its move automatically after a short delay
  if (npcGoesFirst) {
    setTimeout(() => npcMove(interaction, battle, client), 1500);
  }

  return battle;
}

// ── Button Handler ────────────────────────────────────────────────────────────
async function handleBattleButton(interaction, client) {
  if (!interaction.customId.startsWith('battle_move:')) return;
  const battle = activeBattles.get(interaction.channelId);
  if (!battle) return interaction.reply({ content:'⚠️ No active battle here.', ephemeral:true });
  if (battle.phase==='ended') return interaction.reply({ content:'⚠️ Battle ended.', ephemeral:true });

  // Use stored client if available (ensures NPC-first scenarios work)
  const resolvedClient = client || battle.client;

  const cur = battle.turn===0?battle.challenger:battle.defender;
  const opp = battle.turn===0?battle.defender:battle.challenger;
  if (interaction.user.id !== cur.userId)
    return interaction.reply({ content:`⚠️ It's not your turn!`, ephemeral:true });

  const move = getMoveById(interaction.customId.split(':')[1], cur.daoPath);
  if (!move||(cur.ppUsed[move.id]||0)>=move.pp)
    return interaction.reply({ content:'⚠️ Invalid or no PP.', ephemeral:true });

  const roundLog=[];
  const stun = cur.effects.find(e=>e.type==='stun');
  if (stun) {
    roundLog.push(`⚡ *${cur.username}* is paralyzed!`);
    stun.duration--;
    if (stun.duration<=0) { cur.effects=cur.effects.filter(e=>e.type!=='stun'); roundLog.push(`✅ *${cur.username}* recovered.`); }
  } else {
    roundLog.push(...applyMove(cur, opp, move, battle.arena, getPlayer(cur.userId)));
  }
  roundLog.push(...processEffects(battle.challenger, battle.arena));
  roundLog.push(...processEffects(battle.defender,   battle.arena));
  battle.log.push(...roundLog);

  // Phoenix revive check
  for (const f of [battle.challenger, battle.defender]) {
    if (f.hp <= 0 && !f.phoenixUsed && f.bloodline?.passive === 'phoenix') {
      f.hp = Math.floor(f.maxHp * 0.30); f.phoenixUsed = true;
      battle.log.push(`🐦 **${f.username}'s Phoenix Bloodline ignites!** Revived at 30% HP!`);
    } else if (f.hp <= 0 && f.phoenixCharges > 0) {
      f.phoenixCharges--;
      f.hp = Math.floor(f.maxHp * 0.40);
      battle.log.push(`🦅 **${f.username}'s Sun Phoenix familiar** revives them at 40% HP! (${f.phoenixCharges} left)`);
    }
  }

  if (battle.challenger.hp<=0||battle.defender.hp<=0) { await endBattle(interaction,battle,resolvedClient); return; }

  if (battle.isPvE) {
    await interaction.update({ content:interaction.message.content, embeds:[buildBattleEmbed(battle)], components:buildMoveButtons(battle.challenger) });
    setTimeout(()=>npcMove(interaction,battle,resolvedClient), 800);
  } else {
    battle.turn = battle.turn===0?1:0;
    const next = battle.turn===0?battle.challenger:battle.defender;
    await interaction.update({ content:interaction.message.content, embeds:[buildBattleEmbed(battle)], components:buildMoveButtons(next) });
  }
}

// ── NPC Move ──────────────────────────────────────────────────────────────────
async function npcMove(interaction, battle, client) {
  if (battle.phase==='ended') return;
  const resolvedClient = client || battle.client;
  const npc=battle.defender, player=battle.challenger;
  const avail=npc.moveset.filter(m=>(npc.ppUsed[m.id]||0)<m.pp);
  if (!avail.length) { npc.hp=0; await endBattle(interaction,battle,resolvedClient,true); return; }
  const weights=avail.map(m=>m.power+10), total=weights.reduce((a,b)=>a+b,0);
  let r=Math.random()*total, chosen=avail[avail.length-1];
  for(let i=0;i<avail.length;i++){r-=weights[i];if(r<=0){chosen=avail[i];break;}}
  battle.log.push(...applyMove(npc,player,chosen,battle.arena,null));
  battle.log.push(...processEffects(battle.challenger,battle.arena));
  battle.log.push(...processEffects(battle.defender,  battle.arena));
  for (const f of [battle.challenger, battle.defender]) {
    if (f.hp <= 0 && !f.phoenixUsed && f.bloodline?.passive === 'phoenix') {
      f.hp = Math.floor(f.maxHp * 0.30); f.phoenixUsed = true;
      battle.log.push(`🐦 **${f.username}'s Phoenix Bloodline ignites!** Revived!`);
    } else if (f.hp <= 0 && f.phoenixCharges > 0) {
      f.phoenixCharges--;
      f.hp = Math.floor(f.maxHp * 0.40);
      battle.log.push(`🦅 **${f.username}'s Sun Phoenix familiar** revives them! (${f.phoenixCharges} left)`);
    }
  }
  if(battle.challenger.hp<=0||battle.defender.hp<=0){await endBattle(interaction,battle,resolvedClient,true);return;}
  // Re-enable player buttons after NPC move
  try { await interaction.message.edit({ embeds:[buildBattleEmbed(battle)], components:buildMoveButtons(battle.challenger) }); } catch {}
}

// ── End Battle ────────────────────────────────────────────────────────────────
async function endBattle(interaction, battle, client, isEdit=false) {
  battle.phase='ended';
  activeBattles.delete(battle.channelId);
  const winner=battle.challenger.hp>0?battle.challenger:battle.defender;
  const loser =battle.challenger.hp>0?battle.defender  :battle.challenger;
  battle.log.push(`\n🏆 **${winner.username}** is victorious!`);
  battle.log.push(`💀 *${loser.username}* has been defeated.`);

  // ── Spar — no rewards, no records ────────────────────────────────────────
  if (battle.isSpar) {
    battle.log.push(`\n🥋 Spar over! No records changed.`);
    const embed = buildBattleEmbed(battle);
    embed.setTitle(`🥋 Spar Over — ${winner.username} wins the practice round!`);
    embed.setColor(0x32CD32);
    try {
      if (isEdit) await interaction.message.edit({ embeds:[embed], components:[] });
      else await interaction.update({ content: interaction.message?.content||'', embeds:[embed], components:[] });
    } catch { try { await interaction.message.edit({ embeds:[embed], components:[] }); } catch {} }
    return;
  }

  // ── Sect War result ───────────────────────────────────────────────────────
  if (battle.isSectWar && battle.challengerSect && battle.defenderSect) {
    const { getSect, saveSect } = require('./db');
    const winnerSectName = winner.userId === battle.challenger.userId ? battle.challengerSect : battle.defenderSect;
    const loserSectName  = winner.userId === battle.challenger.userId ? battle.defenderSect   : battle.challengerSect;
    const winnerSect     = getSect(winnerSectName);
    const loserSect      = getSect(loserSectName);
    const warBonus       = winnerSect?.upgrades?.war_bonus ? 500 : 300;

    if (winnerSect) {
      if (!winnerSect.warRecord) winnerSect.warRecord = { wins: 0, losses: 0, total: 0 };
      winnerSect.warRecord.wins++;
      winnerSect.warRecord.total++;
      winnerSect.treasury = (winnerSect.treasury || 0) + warBonus;
      battle.log.push(`🏯 **${winnerSectName}** wins the Sect War! Treasury +${warBonus} SS!`);
      saveSect(winnerSectName, winnerSect);
    }
    if (loserSect) {
      if (!loserSect.warRecord) loserSect.warRecord = { wins: 0, losses: 0, total: 0 };
      loserSect.warRecord.losses++;
      loserSect.warRecord.total++;
      saveSect(loserSectName, loserSect);
    }
  }

  // ── Tribulation result ────────────────────────────────────────────────────
  if (battle.isTribulation && battle.tribPlayerId) {
    const tribPlayer = getPlayer(battle.tribPlayerId);
    if (tribPlayer) {
      const { completeTribulation, REALMS, getRealmLabel } = require('./cultivation');
      if (winner.userId === battle.tribPlayerId) {
        // Victory — advance to next realm
        const newRealm = completeTribulation(tribPlayer);
        if (newRealm) {
          battle.log.push(`🌟 **TRIBULATION PASSED!** ${tribPlayer.username} ascends to **${newRealm.emoji} ${newRealm.name}**!`);
          if (tribPlayer.realmIndex % 5 === 0) battle.log.push(`📈 Tier breakthrough bonus: **+1 Skill Point**!`);
        }
        savePlayer(tribPlayer.userId, tribPlayer);
        try {
          const ch = await client.channels.fetch(battle.channelId);
          if (ch) await ch.send(`⚡ **${tribPlayer.username}** has survived the Heavenly Tribulation and ascended to **${newRealm ? `${newRealm.emoji} ${newRealm.name}` : 'the next realm'}**! The heavens roar in acknowledgement.`);
        } catch {}
      } else {
        // Defeat — reset to Early stage of current realm, keep EXP at 0
        battle.log.push(`💀 **TRIBULATION FAILED.** ${tribPlayer.username} is cast back to Early ${REALMS[tribPlayer.realmIndex]?.name || 'stage'}.`);
        tribPlayer.stageIndex = 0;
        tribPlayer.exp = 0;
        // Keep pendingTribulation so they can retry, but increment attempts already done above
        savePlayer(tribPlayer.userId, tribPlayer);
        try {
          const ch = await client.channels.fetch(battle.channelId);
          if (ch) await ch.send(`💀 **${tribPlayer.username}** failed the Heavenly Tribulation and was cast back to Early stage. Train harder and try again with \`/tribulation\`.`);
        } catch {}
      }
    }
  }

  const wp=getPlayer(winner.userId), lp=battle.isPvE?null:getPlayer(loser.userId);
  if (wp) {
    if (!battle.isPvE) wp.battleRecord.wins++;
    else wp.battleRecord.pveWins=(wp.battleRecord.pveWins||0)+1;

    const vein=wp.bloodline?.passive==='vein'?1.1:1.0;

    // ── EXP & Stone rewards ───────────────────────────────────────────────
    // Dungeon rewards: scale to player's stage requirement
    let exp, stones;
    if (battle.isPvE && battle.dungeonReward) {
      const dr = battle.dungeonReward;
      const { getExpNeeded } = require('./cultivation');
      const stageReq = getExpNeeded(wp);
      exp    = stageReq === Infinity ? 10000 : Math.floor(stageReq * dr.expPct);
      const stoneBase = [0,30,200,600,2000,8000][dr.tier] || 30;
      stones = Math.floor(stoneBase * dr.stoneMult);

      // Material drop
      if (Math.random() < dr.matChance) {
        const MATS = ['mat_void_crystal','mat_phoenix_feather','mat_dragon_scale','mat_spirit_ore','mat_thunder_essence','mat_moon_petal','mat_ancient_bone','mat_shadow_silk'];
        const mat = MATS[Math.floor(Math.random() * MATS.length)];
        wp.inventory = wp.inventory || [];
        wp.inventory.push(mat);
        const MAT_NAMES = { mat_void_crystal:'🔷 Void Crystal', mat_phoenix_feather:'🐦 Phoenix Feather', mat_dragon_scale:'🐉 Dragon Scale', mat_spirit_ore:'⛏️ Spirit Ore', mat_thunder_essence:'⚡ Thunder Essence', mat_moon_petal:'🌸 Moon Petal', mat_ancient_bone:'🦴 Ancient Bone', mat_shadow_silk:'🕷️ Shadow Silk' };
        battle.log.push(`🪨 Material drop: **${MAT_NAMES[mat] || mat}**!`);
      }

      // Egg drop
      if (Math.random() < dr.eggChance) {
        const { rollEggDrop } = require('./pets');
        const eggRarity = rollEggDrop();
        if (eggRarity) {
          wp.inventory = wp.inventory || [];
          wp.inventory.push(`egg_${eggRarity}`);
          battle.log.push(`🥚 A **${eggRarity}** spirit beast egg dropped!`);
        }
      }

      // Dungeon streak bonus
      wp.dungeonStreak = (wp.dungeonStreak || 0) + 1;
      if (wp.dungeonStreak % 3 === 0) {
        wp.skillPoints = (wp.skillPoints || 0) + 1;
        battle.log.push(`📈 Dungeon streak bonus: **+1 Skill Point**!`);
      }
    } else {
      // PvP rewards — flat scaled by opponent realm
      const ref = lp || battle.defender;
      exp    = Math.floor((80+(ref.realmIndex||0)*40+(ref.stageIndex||0)*10)*vein);
      stones = Math.floor((30+(ref.realmIndex||0)*15)*vein);
    }

    exp    = Math.floor(exp    * vein);
    stones = Math.floor(stones * vein);

    const {gained,breakthroughs} = addExp(wp, exp);
    wp.spiritStones += stones;
    const spGain = (winner.realmIndex >= 2 && Math.random() < 0.15) ? 1 : 0;
    if (spGain) wp.skillPoints = (wp.skillPoints || 0) + 1;

    battle.log.push(`✨ *${winner.username}* gained **${gained.toLocaleString()} EXP** & **${stones.toLocaleString()} 💎**`);
    if (spGain) battle.log.push(`📈 Gained **1 Skill Point**!`);
    if (breakthroughs.length) battle.log.push(`🌟 BREAKTHROUGH! ${breakthroughs.join(', ')}`);

    // Reputation (PvP only)
    if (!battle.isPvE && lp) {
      const diff = lp.realmIndex - wp.realmIndex;
      if (diff >= 2)  { wp.reputation=(wp.reputation||0)+10; battle.log.push(`📣 Reputation +10!`); }
      if (diff <= -2) { wp.reputation=(wp.reputation||0)-5;  battle.log.push(`😤 Reputation -5.`); }
    }

    // Give pet EXP to active familiar on any win
    if (wp.activePet && wp.pets?.length) {
      const { addPetExp } = require('./pets');
      const activePet = wp.pets.find(p => p.id === wp.activePet);
      if (activePet) {
        const petExpGain = battle.isPvE ? 60 : 40;
        const { gained: petGained, levelUps } = addPetExp(activePet, petExpGain);
        activePet.totalBattles = (activePet.totalBattles || 0) + 1;
        activePet.wins = (activePet.wins || 0) + 1;
        battle.log.push(`🐾 *${activePet.name}* gained **${petGained} EXP**${levelUps.length ? ` — **Level Up! Lv.${activePet.level}**` : ''}!`);
      }
    }

    const newTitles = checkTitles(wp);
    if (newTitles.length) battle.log.push(`🏅 New title(s): **${newTitles.join(', ')}**!`);
    savePlayer(wp.userId, wp);
  }

  // Loser pet also gets some EXP
  if (lp) {
    lp.battleRecord.losses++;
    if (lp.activePet && lp.pets?.length) {
      const { addPetExp } = require('./pets');
      const loserPet = lp.pets.find(p => p.id === lp.activePet);
      if (loserPet) {
        const { levelUps } = addPetExp(loserPet, 20);
        loserPet.totalBattles = (loserPet.totalBattles || 0) + 1;
        if (levelUps.length) battle.log.push(`🐾 *${loserPet.name}* levelled up despite the loss!`);
      }
    }
    savePlayer(lp.userId, lp);
  }

  const embed = buildBattleEmbed(battle);
  embed.setTitle(`⚔️ Battle Over — ${winner.username} Triumphs!`);
  try {
    if (isEdit) await interaction.message.edit({ embeds:[embed], components:[] });
    else await interaction.update({ content:interaction.message?.content||'', embeds:[embed], components:[] });
  } catch { try { await interaction.message.edit({ embeds:[embed], components:[] }); } catch {} }

  if (!battle.isPvE) {
    try {
      const ch = await client.channels.fetch(battle.channelId);
      if (ch) await ch.send(`☠️ **${loser.username}** has been vanquished by **${winner.username}**!`);
    } catch {}
  }
}

function forfeitBattle(channelId, userId) {
  const b=activeBattles.get(channelId);
  if(!b||( b.challenger.userId!==userId&&b.defender.userId!==userId)) return null;
  activeBattles.delete(channelId); return b;
}

module.exports = { startBattle, handleBattleButton, forfeitBattle, activeBattles, rollArena, ARENAS };
