<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { loadLocalLightCones, loadLocalRelicSet } from '../../services/api';
import { avatarRoundIconUrl, fmtDesc, itemIconUrl, itemName, pathIconUrl } from '../../lib/format';
import { cdnSrc } from '../../lib/image';
import CdnImage from '../components/CdnImage.vue';
import { PROP_ICON, SLOT_ICONS, SLOT_INDEX } from '../../lib/constants';
import { pathLabel, propLabel, relicSlotLabel } from '../../lib/enum-labels';
import SectionTitle from './SectionTitle.vue';
import { hasRelics } from './sections';
import type { CharacterData, ItemDb, NameCache, RelicSetData } from '../../services/types';

import { labelText } from '../../lib/messages';

type BuildSection = 'cones' | 'teams' | 'relics';

const props = withDefaults(
  defineProps<{
    d: CharacterData;
    charId: string;
    nameCache: NameCache;
    itemDb: ItemDb;
    sections?: BuildSection[];
  }>(),
  { sections: () => ['cones', 'teams', 'relics'] },
);

const lcMeta = ref<Record<string, { rarity: number; path: string }>>({});
onMounted(() => {
  if (!props.sections.includes('cones')) return;
  void loadLocalLightCones()
    .then((list) => {
      const map: Record<string, { rarity: number; path: string }> = {};
      for (const it of list) map[String(it.id)] = { rarity: it.rarity, path: it.path || '' };
      lcMeta.value = map;
    })
    .catch(() => { });
});

const cones = computed(() =>
  (props.d.lightcones || []).map((id, i) => {
    const meta = lcMeta.value[String(id)];
    const rarity = meta?.rarity;
    const path = meta ? meta.path : '';
    return {
      id,
      rank: String(i + 1).padStart(2, '0'),
      name: itemName(id, props.nameCache, props.itemDb),
      img: cdnSrc('lightconemediumicon', `${id}.webp`),
      rarity,
      stars: '★'.repeat(rarity ?? 0),
      path: path ? pathLabel(path) : '',
      pathImg: path ? pathIconUrl(path) : '',
      href: `/lightcone/${id}`,
    };
  }),
);

const desktop = typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)') : null;
const wide = ref(desktop?.matches ?? false);
function updateWidth() { wide.value = !!desktop?.matches; }
onMounted(() => desktop?.addEventListener('change', updateWidth));
onUnmounted(() => desktop?.removeEventListener('change', updateWidth));
const openTeams = ref<Record<number, boolean>>({});
watch(() => props.charId, () => { openTeams.value = {}; });

const teams = computed(() => (props.d.teams || []).map((team) => {
  const lists = [team.backup_list1, team.backup_list2, team.backup_list3];
  const members = team.member_list.map((mid, i) => ({
    mid,
    column: i + 2,
    key: `${team.team_id}-${i}`,
    name: itemName(mid, props.nameCache, props.itemDb),
    img: avatarRoundIconUrl(mid),
    backups: (lists[i] ?? []).map((id) => ({
      id,
      name: itemName(id, props.nameCache, props.itemDb),
      img: avatarRoundIconUrl(id),
    })),
  }));
  return {
    teamId: team.team_id, members, groups: members.filter(m => m.backups.length),
    backupCount: members.reduce((sum, member) => sum + member.backups.length, 0),
    open: openTeams.value[team.team_id] ?? (wide.value && props.d.teams?.length === 1),
  };
}));

const relic = computed(() => props.d.relics || null);
const relicMainStats = computed(() => {
  const r = relic.value;
  if (!r) return [];
  const options: Record<number, string[] | undefined> = {
    3: r.property_list3, 4: r.property_list4, 5: r.property_list5, 6: r.property_list6,
  };
  return (r.property_list ?? []).map(({ relic_type: type, relic_type_name, property_type }) => {
    const choices = options[SLOT_INDEX[type] ?? 0];
    return {
      type,
      label: relicSlotLabel({ type, type_name: relic_type_name }),
      icon: SLOT_ICONS[type] ? cdnSrc('relicfigures', `${SLOT_ICONS[type]}.webp`) : '',
      stats: (choices?.length ? choices : [property_type]).map(id => propLabel(id)),
    };
  });
});
const relicSubs = computed(() => (relic.value?.sub_affix_property_list ?? []).map(type => {
  const icon = type === 'AttackDelta' ? PROP_ICON.AttackAddedRatio : PROP_ICON[type];
  return { type, name: propLabel(type), icon: icon ? cdnSrc('trace', `Icon${icon}.webp`) : '' };
}));
const setGroups = computed(() => [
  { pieces: 4, ids: relic.value?.set4_id_list ?? [], effects: [2, 4] },
  { pieces: 2, ids: relic.value?.set2_id_list ?? [], effects: [2] },
].filter(group => group.ids.length));
const buildsEmpty = computed(() =>
  !cones.value.length && !teams.value.length && !hasRelics(props.d),
);

const relicSets = ref<Record<string, RelicSetData | null>>({});
watch(
  setGroups,
  async (groups, _, onCleanup) => {
    if (!props.sections.includes('relics')) return;
    let stale = false;
    onCleanup(() => { stale = true; });
    relicSets.value = {};
    const ids = groups.flatMap(group => group.ids);
    const entries = await Promise.all(ids.map(async id => [id, await loadLocalRelicSet(id)] as const));
    if (!stale) relicSets.value = Object.fromEntries(entries);
  },
  { immediate: true },
);

function setName(id: number, data: RelicSetData | null | undefined): string {
  return (data && data.name) || itemName(id, props.nameCache, props.itemDb);
}
function isIdFallback(name: string): boolean {
  return /^#\d+$/.test(name);
}
function slotLabel(name: string, id: number): string {
  return isIdFallback(name) ? labelText('char.idFallback', { id }) : name;
}
function setDescHtml(pc: number, data: RelicSetData | null | undefined): string {
  const info = data && data.require_num && data.require_num[String(pc)];
  return info && info.desc ? fmtDesc(info.desc, info.param_list || []) : '';
}
</script>

<template>
  <template v-if="props.sections.includes('cones') && cones.length">
    <SectionTitle section="cones" />
    <div class="nk-build__cones">
      <RouterLink
        v-for="c in cones"
        :key="c.id"
        class="nk-lc-card"
        :to="c.href"
        :data-rarity="c.rarity"
      >
        <div class="nk-lc-card__img">
          <CdnImage class="lc-avatar" :src="c.img" alt="" loading="lazy" />
        </div>
        <div class="nk-build__cone-info">
          <div class="nk-build__cone-title">
            <span class="nk-lc-card__name">{{ c.name }}</span>
            <span class="nk-build__cone-rank" aria-hidden="true">{{ c.rank }}</span>
          </div>
          <span v-if="c.rarity" class="nk-lc-card__stars-row">
            <span aria-hidden="true">{{ c.stars }}</span>
            <span class="nk-sr-only">{{ labelText('catalog.filter.rarity') }} {{ c.rarity }}</span>
          </span>
          <span v-if="c.path" class="nk-build__cone-path">
            <CdnImage :src="c.pathImg" alt="" loading="lazy" />
            {{ c.path }}
          </span>
        </div>
      </RouterLink>
    </div>
  </template>
  <template v-if="props.sections.includes('teams') && teams.length">
    <SectionTitle v-if="teams.length > 1" section="teams" />
    <div class="nk-build__teams">
      <div v-for="t in teams" :key="charId + '-' + t.teamId" class="nk-build__team">
        <div class="nk-build__team-heading">
          <SectionTitle v-if="teams.length === 1" section="teams" />
          <h3 v-else class="nk-build__team-head">
            {{ labelText('build.team') }} <span class="nk-build__team-head__num">{{ String(t.teamId).padStart(2, '0') }}</span>
            <span class="nk-build__team-head__total">/ {{ String(teams.length).padStart(2, '0') }}</span>
          </h3>
          <button
            v-if="t.groups.length" type="button" class="nk-build__team-toggle"
            :aria-expanded="t.open" :aria-controls="`nk-backups-${t.teamId}`"
            @click="openTeams[t.teamId] = !t.open"
          >
            {{ labelText('build.backups') }} <span class="nk-build__count">{{ t.backupCount }}</span>
          </button>
        </div>
        <div class="nk-build__lineup">
          <div class="nk-build__team-slot nk-build__team-slot--main">
            <CdnImage :src="avatarRoundIconUrl(charId)" alt="" loading="lazy" />
            <span class="nk-build__team-name">{{ d.name }}</span>
            <span class="nk-sr-only">{{ labelText('build.currentChar') }}</span>
          </div>
          <RouterLink
            v-for="m in t.members" :key="m.mid"
            :to="`/character/${m.mid}`" class="nk-build__team-slot nk-build__team-link"
            :title="slotLabel(m.name, m.mid)"
          >
            <CdnImage :src="m.img" alt="" loading="lazy" />
            <span :id="`nk-backup-for-${m.key}`" class="nk-build__team-name">{{ m.name }}</span>
          </RouterLink>
        </div>
        <div v-if="t.groups.length" v-show="t.open" :id="`nk-backups-${t.teamId}`" class="nk-build__backups">
          <div
            v-for="m in t.groups" :key="m.key" class="nk-build__team-alt" :style="{ gridColumn: m.column }"
            role="group" :aria-labelledby="`nk-backup-for-${m.key}`"
          >
            <RouterLink
              v-for="b in m.backups" :key="b.id"
              :to="`/character/${b.id}`" class="nk-build__team-link" :title="slotLabel(b.name, b.id)"
            >
              <CdnImage :src="b.img" alt="" loading="lazy" />
              <span>{{ b.name }}</span>
            </RouterLink>
          </div>
        </div>
      </div>
    </div>
  </template>
  <template v-if="props.sections.includes('relics') && hasRelics(props.d)">
    <SectionTitle section="relics" />
    <div class="nk-build__relics">
      <div v-if="relicMainStats.length || relicSubs.length" class="nk-build__affixes">
        <div v-if="relicMainStats.length">
          <h3 class="nk-build__relic-title">{{ labelText('relic.sec.main') }}</h3>
          <dl class="nk-relic-slots">
            <div v-for="slot in relicMainStats" :key="slot.type" class="nk-relic-slot">
              <dt class="nk-relic-slot__slot">
                <CdnImage v-if="slot.icon" class="nk-relic-slot__icon" alt="" :src="slot.icon" loading="lazy" />
                {{ slot.label }}
              </dt>
              <dd v-for="stat in slot.stats" :key="stat" class="nk-relic-slot__stat">{{ stat }}</dd>
            </div>
          </dl>
        </div>
        <div v-if="relicSubs.length" class="nk-relic-sub">
          <h3 class="nk-build__relic-title">{{ labelText('build.recommendedSub') }}</h3>
          <ul class="nk-relic-sub__list">
            <li v-for="stat in relicSubs" :key="stat.type">
              <CdnImage v-if="stat.icon" :src="stat.icon" alt="" loading="lazy" />
              {{ stat.name }}
            </li>
          </ul>
        </div>
      </div>
      <div v-if="setGroups.length" class="nk-build__suits">
        <div v-for="group in setGroups" :key="group.pieces" class="nk-build__set-group">
          <h3 class="nk-build__relic-title">{{ group.pieces === 4 ? labelText('build.fourPiece') : labelText('build.twoPiece') }}</h3>
          <div class="nk-build__sets">
            <RouterLink
              v-for="id in group.ids" :key="id" :to="`/relic/${id}`" class="nk-build__set"
              :aria-labelledby="`nk-set-${group.pieces}-${id}`"
            >
              <div class="nk-build__set-head">
                <CdnImage v-if="relicSets[id]?.icon" alt="" :src="itemIconUrl(relicSets[id]?.icon)" loading="lazy" />
                <h4 :id="`nk-set-${group.pieces}-${id}`" class="nk-build__set-name">{{ setName(id, relicSets[id]) }}</h4>
              </div>
              <template v-for="pc in group.effects" :key="pc">
                <p v-if="relicSets[id]?.require_num?.[pc]?.desc" class="nk-build__set-desc">
                  <span class="nk-build__set-pieces">{{ labelText('relic.setPieces', { n: pc }) }}</span>
                  <span v-html="setDescHtml(pc, relicSets[id])"></span>
                </p>
              </template>
            </RouterLink>
          </div>
        </div>
      </div>
    </div>
  </template>
  <p v-if="buildsEmpty" style="color: var(--text3)">{{ labelText('build.empty') }}</p>
</template>
