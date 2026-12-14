<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { activeHref } from '../../lib/i18n/active';
import { groupSkillsByFamily } from '../../lib/skill-family';
import {
  avatarDrawCardUrl, avatarRoundIconUrl, charStageForLevel, elementIconUrl, escHtml,
  fmtStatValue, itemName, levelStatValue, maxLevelStat, pathIconUrl,
} from '../../lib/format';
import { bgStyle, cdnSrc } from '../../lib/image';
import { elemLabel, pathLabel, propLabel, relicSlotLabel } from '../../lib/enum-labels';
import { CHAR_STAGE_LEVEL_CAPS, MAX_CHAR_LEVEL, SLOT_ICONS } from '../../lib/constants';
import { loadLocalLightCones, loadLocalRelicSet } from '../../services/api';
import CdnImage from '../components/CdnImage.vue';
import DeckSkills from './deck/DeckSkills.vue';
import DeckEidolons from './deck/DeckEidolons.vue';
import DeckBuild from './deck/DeckBuild.vue';
import DeckArchive from './deck/DeckArchive.vue';
import { charAbilities, charAttrBonuses, charStories, charVoices } from './sections-data';
import { translate } from '../i18n';
import type { CharacterData, ItemDb, NameCache, RelicSetData, Skill, SkillAnimationsDb } from '../../services/types';

const t = translate;

export interface DeckForm {
  mode: string;
  key: string;
  label: string;
}

const props = defineProps<{
  d: CharacterData;
  charId: string;
  nameCache: NameCache;
  itemDb: ItemDb;
  forms?: DeckForm[];
  formMode?: string;
  animDb: SkillAnimationsDb | null;
}>();

const emit = defineEmits<{ pickForm: [mode: string, key: string] }>();

const LABELS = computed(() => [
  { id: 'stage', label: t('char.deck.stage') },
  { id: 'skills', label: t('catalog.sig.skills') },
  { id: 'eidolons', label: t('char.sec.eidolons') },
  { id: 'build', label: t('char.deck.build') },
  { id: 'archive', label: t('char.sec.stories') },
]);

const active = ref(0);
const rootRef = ref<HTMLElement | null>(null);

function scroller(): HTMLElement | null {
  let el: HTMLElement | null = rootRef.value;
  while (el && !(el.scrollHeight > el.clientHeight + 8)) el = el.parentElement;
  return el;
}

function screenEls(): HTMLElement[] {
  const root = rootRef.value;
  return root ? Array.from(root.querySelectorAll<HTMLElement>('.nk-deck__scr')) : [];
}

function railHeight(): number {
  const rail = rootRef.value && rootRef.value.querySelector<HTMLElement>('.nk-deck__rail');
  return rail ? rail.getBoundingClientRect().height : 0;
}

function goTo(i: number, smooth = true): void {
  const box = scroller();
  const target = screenEls()[i];
  if (!box || !target) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  box.scrollTo({
    top: box.scrollTop + target.getBoundingClientRect().top - box.getBoundingClientRect().top - railHeight(),
    behavior: smooth && !reduce ? 'smooth' : 'auto',
  });
  active.value = i;
}

let idle: ReturnType<typeof setTimeout> | null = null;

function onScroll(): void {
  if (idle !== null) clearTimeout(idle);
  idle = setTimeout(() => {
    const box = scroller();
    if (!box) return;
    const top = box.getBoundingClientRect().top;
    let best = 0;
    let bestDist = Infinity;
    screenEls().forEach((el, i) => {
      const dist = Math.abs(el.getBoundingClientRect().top - top);
      if (dist < bestDist) { bestDist = dist; best = i; }
    });
    active.value = best;
  }, 90);
}

function onKey(e: KeyboardEvent): void {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const total = deckScreens.value.length;
  if (e.key === 'Home') { e.preventDefault(); goTo(0); return; }
  if (e.key === 'End') { e.preventDefault(); goTo(total - 1); return; }
  const dir = ({ PageDown: 1, PageUp: -1, ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[e.key];
  if (!dir) return;
  e.preventDefault();
  goTo(Math.min(Math.max(active.value + dir, 0), total - 1));
}

function onAnyScroll(e: Event): void {
  const box = scroller();
  if (!box) return;
  const t = e.target;
  if (t !== box && t !== document && t !== document.documentElement && t !== document.body) return;
  onScroll();
}

onMounted(async () => {
  await nextTick();
  window.addEventListener('scroll', onAnyScroll, { capture: true, passive: true });
  window.addEventListener('keydown', onKey);
});

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onAnyScroll, { capture: true });
  window.removeEventListener('keydown', onKey);
  if (idle !== null) clearTimeout(idle);
  relicGen++;
});

watch(() => props.charId, async () => {
  await nextTick();
  goTo(0, false);
});

const skills = computed(() => groupSkillsByFamily(props.d.skills, props.d.skill_trees));
const memoSkills = computed<Skill[]>(() => (props.d.memosprite && props.d.memosprite.skills ? Object.values(props.d.memosprite.skills) : []));
const memoName = computed(() => String((props.d.memosprite && props.d.memosprite.name) || ''));
const abilities = computed(() => charAbilities(props.d));
const bonuses = computed(() => charAttrBonuses(props.d));
const stories = computed(() => charStories(props.d));
const voices = computed(() => charVoices(props.d));
const ranks = computed(() => Object.entries(props.d.ranks || {}));

const pct = (n: number): string => `${Math.round(n * 1000) / 10}%`;

const level = ref(MAX_CHAR_LEVEL);
const stageCount = computed(() => Object.keys(props.d.stats ?? {}).length);
const sliderEnabled = computed(() => stageCount.value === CHAR_STAGE_LEVEL_CAPS.length + 1);
const stage = computed(() => charStageForLevel(level.value, stageCount.value));
const fillPct = computed(() => ((level.value - 1) / Math.max(MAX_CHAR_LEVEL - 1, 1)) * 100);

function onSlider(e: Event): void {
  level.value = Number((e.target as HTMLInputElement).value);
}

const specs = computed(() => {
  const max = maxLevelStat(props.d.stats);
  if (!max) return [];
  const stats = props.d.stats!;
  const cur = (sliderEnabled.value && stats[String(stage.value)]) || max;
  const lv = sliderEnabled.value ? level.value : MAX_CHAR_LEVEL;
  const grow = (base: number, add: number): string => fmtStatValue(Math.round(levelStatValue(base, add, lv)));
  return [
    { k: 'hp', l: t('common.stat.hp'), v: grow(cur.hp_base, cur.hp_add) },
    { k: 'atk', l: t('common.stat.atk'), v: grow(cur.attack_base, cur.attack_add) },
    { k: 'def', l: t('common.stat.def'), v: grow(cur.defence_base, cur.defence_add) },
    { k: 'spd', l: t('catalog.charge.speed'), v: fmtStatValue(max.speed_base) },
    { k: 'cr', l: t('prop.CriticalChanceBase'), v: pct(max.critical_chance) },
    { k: 'cd', l: t('prop.CriticalDamageBase'), v: pct(max.critical_damage) },
    { k: 'taunt', l: t('stat.taunt'), v: String(max.base_aggro ?? 0) },
    { k: 'energy', l: t('stat.energyCap'), v: String(props.d.sp_need ?? '—') },
  ];
});
function itemIcon(path: string): string {
  const id = path.split('/').pop()!.replace('.png', '');
  return cdnSrc('itemfigures', `${id}.webp`);
}

const lcMeta = ref<Record<string, { rarity: number; path: string }>>({});
const relicSets = ref<Record<string, RelicSetData | null>>({});
let relicGen = 0;

function loadAux(): void {
  void loadLocalLightCones()
    .then((list) => {
      const map: Record<string, { rarity: number; path: string }> = {};
      for (const it of list) map[String(it.id)] = { rarity: it.rarity, path: it.path || '' };
      lcMeta.value = map;
    })
    .catch(() => {});

  const gen = ++relicGen;
  const r = props.d.relics;
  if (!r) return;
  const ids = [...(r.set4_id_list || []), ...(r.set2_id_list || [])];
  void Promise.all(ids.map(async (id) => {
    try {
      return [String(id), await loadLocalRelicSet(id)] as const;
    } catch {
      return [String(id), null] as const;
    }
  })).then((entries) => {
    if (gen !== relicGen) return;
    relicSets.value = Object.fromEntries(entries);
  });
}

onMounted(loadAux);
watch(() => props.charId, loadAux);

const cones = computed(() => (props.d.lightcones || []).slice(0, 3).map((id, i) => {
  const meta = lcMeta.value[String(id)];
  const rarity = meta ? meta.rarity : 5;
  const path = meta ? meta.path : '';
  return {
    id,
    rank: i + 1,
    name: itemName(id, props.nameCache, props.itemDb),
    img: cdnSrc('lightconemediumicon', `${id}.webp`),
    stars: '★'.repeat(rarity),
    path: path ? pathLabel(path) : '',
    href: activeHref(`/lightcone/${id}`),
  };
}));

const relicMain = computed(() => ((props.d.relics && props.d.relics.property_list) || []).map((p) => ({
  slot: relicSlotLabel({ type: p.relic_type, type_name: p.relic_type_name }),
  prop: propLabel(p.property_type),
  icon: cdnSrc('relicfigures', `${SLOT_ICONS[p.relic_type] || 'IconRelicBody'}.webp`),
})));

const relicSubs = computed(() => ((props.d.relics && props.d.relics.sub_affix_property_list) || []).map((p) => propLabel(p)));

const relicPieces = computed(() => {
  const r = props.d.relics;
  if (!r) return [];
  const out: Array<{ id: number; pc: number }> = [];
  (r.set4_id_list || []).forEach((id) => out.push({ id, pc: 4 }));
  (r.set2_id_list || []).forEach((id) => out.push({ id, pc: 2 }));
  return out.map((s) => {
    const data = relicSets.value[String(s.id)];
    return {
      ...s,
      name: (data && data.name) || itemName(s.id, props.nameCache, props.itemDb),
      icon: data && data.icon ? itemIcon(data.icon) : '',
    };
  });
});

const teams = computed(() => {
  const dd = props.d;
  if (!dd.teams || !dd.teams.length) return [];
  return dd.teams.map((team) => {
    const raw = team as unknown as Record<string, unknown>;
    const members = (team.member_list || []).map((mid, i) => {
      const backups = (raw[`backup_list${i + 1}`] as number[] | undefined) || [];
      return {
        id: mid,
        name: itemName(mid, props.nameCache, props.itemDb),
        img: avatarRoundIconUrl(mid),
        backups: backups.slice(0, 3).map((b) => ({ id: b, img: avatarRoundIconUrl(b) })),
      };
    });
    return { teamId: team.team_id, members };
  });
});

const hasArchive = computed(() => stories.value.length > 0 || voices.value.length > 0);
const deckScreens = computed(() => LABELS.value.filter((s) => (s.id === 'archive' ? hasArchive.value : true)));

watch(() => deckScreens.value.length, (n) => {
  if (active.value > n - 1) active.value = Math.max(n - 1, 0);
});


const heroDesc = computed(() => escHtml((props.d.chara_info && props.d.chara_info.stories && props.d.chara_info.stories['0']) || '').replace(/\\n/g, '<br>'));
const elementName = computed(() => elemLabel(props.d.damage_type));
const pathName = computed(() => pathLabel(props.d.base_type));
const stars = computed(() => '★'.repeat(parseInt(props.d.rarity.replace(/\D/g, ''), 10) || 5));
</script>

<template>
  <div ref="rootRef" class="nk-deck">
    <div class="nk-deck__rail">
      <button
        v-for="(s, i) in deckScreens"
        :key="s.id"
        type="button"
        class="nk-deck__chip"
        :class="{ 'is-on': active === i }"
        :aria-current="active === i ? 'true' : undefined"
        @click="goTo(i)"
      >
        <b>{{ String(i + 1).padStart(2, '0') }}</b>{{ s.label }}
      </button>
      <div class="nk-deck__rail-r">
        <div v-if="forms && forms.length > 1" class="nk-deck__forms">
          <button
            v-for="f in forms"
            :key="f.mode + f.key"
            type="button"
            class="nk-deck__form"
            :class="{ 'is-on': formMode === f.mode }"
            @click="emit('pickForm', f.mode, f.key)"
          >{{ f.label }}</button>
        </div>
        <span class="nk-deck__count"><b>{{ String(active + 1).padStart(2, '0') }}</b> / {{ String(deckScreens.length).padStart(2, '0') }}</span>
      </div>
    </div>

    <div class="nk-deck__body">
      <section class="nk-deck__scr nk-deck__scr--stage" aria-labelledby="nk-deck-t-stage">
        <div class="nk-dstage">
          <div class="nk-dstage__top">
            <CdnImage class="nk-dstage__glyph" :src="elementIconUrl(d.damage_type)" alt="" />
            <h2 id="nk-deck-t-stage" class="nk-dstage__el">{{ elementName }}</h2>
            <span class="nk-dstage__act">01</span>
          </div>
          <div class="nk-dstage__mark" aria-hidden="true">{{ elementName }}</div>
          <div class="nk-dstage__art">
            <div class="nk-dstage__art-bg" :style="bgStyle(avatarDrawCardUrl(charId))"></div>
          </div>
          <div class="nk-dstage__cap">
            <h1 class="nk-dstage__name">{{ d.name }}</h1>
            <span class="nk-dstage__meta">
              <CdnImage :src="pathIconUrl(d.base_type)" alt="" />
              {{ pathName }}
            </span>
            <span class="nk-dstage__stars" aria-hidden="true">{{ stars }}</span>
          </div>
        </div>

        <div class="nk-dstage__side">
          <div class="nk-dcard nk-dcard--id">
            <div class="nk-dstage__tags">
              <span v-if="d.chara_info && d.chara_info.camp" class="nk-dtag">{{ t('catalog.filter.camp') }} <b>{{ d.chara_info.camp }}</b></span>
              <span class="nk-dtag">{{ t('char.sec.stories') }} <b>{{ charId }}</b></span>
            </div>
          </div>
          <div v-if="heroDesc" class="nk-dcard nk-dcard--lead" tabindex="0">
            <p class="nk-dstage__lead" v-html="heroDesc"></p>
          </div>
          <div class="nk-dcard nk-dcard--stats">
            <div class="nk-dstage__statsh">
              <h3 class="nk-dcard__h">{{ t('char.sec.stats') }}</h3>
              <span v-if="sliderEnabled" class="nk-dstage__lvval">Lv.{{ level }}<i>/{{ MAX_CHAR_LEVEL }}</i></span>
            </div>
            <input
              v-if="sliderEnabled"
              class="nk-dstage__lvrange"
              type="range"
              min="1"
              :max="MAX_CHAR_LEVEL"
              :value="level"
              :aria-label="t('stat.levelAria')"
              :aria-valuetext="t('stat.levelValue', { level, stage })"
              :style="{ '--fill': fillPct + '%' }"
              @input="onSlider"
            >
            <dl class="nk-dspecs">
              <div v-for="s in specs" :key="s.k" class="nk-dspec">
                <dt>{{ s.l }}</dt>
                <dd>{{ s.v }}</dd>
              </div>
              <div class="nk-dspec nk-dspec--empty" aria-hidden="true"></div>
            </dl>
            <p class="nk-dstage__note">{{ t('stat.note') }}</p>
          </div>
        </div>
      </section>

      <DeckSkills
        :skills="skills"
        :memo-skills="memoSkills"
        :memo-name="memoName"
        :char-data="d"
        :anim-db="animDb"
        :char-id="charId"
        :abilities="abilities"
        :bonuses="bonuses"
      />

      <DeckEidolons
        :ranks="ranks"
        :char-id="charId"
        :name-cache="nameCache"
        :item-db="itemDb"
        :ex-rank="d.ex_rank"
      />

      <DeckBuild
        :cones="cones"
        :relic-main="relicMain"
        :relic-pieces="relicPieces"
        :relic-subs="relicSubs"
        :teams="teams"
        :char-id="charId"
        :char-name="d.name"
      />

      <DeckArchive v-if="hasArchive" :stories="stories" :voices="voices" />
    </div>
  </div>
</template>
