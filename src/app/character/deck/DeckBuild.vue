<script setup lang="ts">
import { computed } from 'vue';
import CdnImage from '../../components/CdnImage.vue';
import { avatarRoundIconUrl } from '../../../lib/format';
import { lightConeMaxFigureUrl } from '../../../lib/icons';
import { activeHref } from '../../../lib/i18n/active';
import { translate } from '../../i18n';
import '../../../styles/character-deck-build.css';

const t = translate;

const props = defineProps<{
  cones: Array<{ id: number; rank: number; name: string; img: string; stars: string; path: string; href: string }>;
  relicMain: Array<{ slot: string; prop: string; icon: string }>;
  relicPieces: Array<{ id: number; pc: number; name: string; icon: string }>;
  relicSubs: string[];
  teams: Array<{
    teamId: number;
    members: Array<{ id: number; name: string; img: string; backups: Array<{ id: number; img: string }> }>;
  }>;
  charId: string;
  charName: string;
}>();

const featured = computed(() => props.cones[0] ?? null);
const rest = computed(() => props.cones.slice(1));
const figureUrl = (id: number) => lightConeMaxFigureUrl(id);
const pad2 = (n: number) => String(n).padStart(2, '0');
</script>

<template>
  <section class="nk-deck__scr nk-deck__scr--build">
    <aside class="nk-dside">
      <div class="nk-dside__h"><h2>{{ t('char.deck.build') }}</h2><span>04</span></div>
      <div class="nk-dsub">{{ t('catalog.lightcone.title') }}<span class="nkb__n">{{ cones.length }}</span></div>
      <div class="nk-dcones">
        <a
          v-if="featured"
          class="nk-dcone nk-dcone--feat"
          :href="featured.href"
          :title="featured.name"
        >
          <span class="nk-dfeat__fig">
            <span class="nk-dfeat__box">
              <CdnImage :src="figureUrl(featured.id)" :alt="featured.name" />
            </span>
          </span>
          <span class="nk-dfeat__cap">
            <b class="nk-dfeat__name">{{ featured.name }}</b>
            <em class="nk-dfeat__meta">{{ featured.path }} · {{ featured.stars }}</em>
            <span class="nk-dfeat__rec">REC.{{ featured.rank }}</span>
          </span>
        </a>
        <div v-if="rest.length" class="nk-dcones__rest">
          <a
            v-for="c in rest"
            :key="c.id"
            class="nk-dcone nk-dcone--row"
            :href="c.href"
            :title="c.name"
          >
            <span class="nk-dcone__thumb">
              <CdnImage :src="c.img" :alt="c.name" />
              <i class="nk-dcone__idx">{{ pad2(c.rank) }}</i>
            </span>
            <span class="nk-dcone__b">
              <b>{{ c.name }}</b>
              <em>{{ c.path }} · {{ c.stars }}</em>
            </span>
          </a>
        </div>
      </div>
    </aside>
    <div class="nk-dwall">
      <div class="nkb">
        <section v-if="relicMain.length || relicPieces.length" class="nkb__band nkb__band--slot">
          <div class="nk-dsub">{{ t('catalog.relic.title') }}<span class="nkb__n">{{ pad2(relicMain.length) }}</span></div>
          <div class="nk-dslots">
            <div v-for="s in relicMain" :key="s.slot + s.prop" class="nk-dslot">
              <CdnImage class="nk-dslot__ic" :src="s.icon" alt="" />
              <span class="nk-dslot__k">{{ s.slot }}</span>
              <b class="nk-dslot__v">{{ s.prop }}</b>
            </div>
          </div>
        </section>

        <section v-if="relicPieces.length" class="nkb__band nkb__band--sets">
          <div class="nk-dsets">
            <div
              v-for="p in relicPieces"
              :key="p.id + '-' + p.pc"
              class="nk-dset"
              :class="{ 'is-4': p.pc === 4 }"
            >
              <CdnImage v-if="p.icon" class="nk-dset__ic" :src="p.icon" alt="" />
              <span class="nk-dset__b">
                <b>{{ p.name }}</b>
                <em>{{ p.pc }}PC</em>
              </span>
            </div>
          </div>
          <div v-if="relicSubs.length" class="nkb__rail">
            <div class="nkb__rail-h">{{ t('build.recommendedSub') }}</div>
            <span v-for="(s, i) in relicSubs" :key="s" class="nkb__chip">
              <b>{{ s }}</b>
              <i>{{ pad2(i + 1) }}</i>
            </span>
          </div>
        </section>

        <section
          v-if="teams.length"
          class="nkb__band nkb__band--team"
          :class="{ 'is-tall': teams.length === 3, 'is-dense': teams.length > 3 }"
        >
          <div class="nk-dsub">{{ t('char.sec.teams') }}<span class="nkb__n">{{ pad2(teams.length) }}</span></div>
          <div class="nk-dteams">
            <div v-for="(team, ti) in teams" :key="team.teamId" class="nk-dteam">
              <span class="nk-dteam__no">{{ pad2(ti + 1) }}</span>
              <div class="nk-dteam__ms">
                <a :href="activeHref(`/character/${charId}`)" class="nk-dmate nk-dmate--self">
                  <CdnImage class="nk-dmate__av" :src="avatarRoundIconUrl(charId)" :alt="charName" />
                  <b>{{ charName }}</b>
                </a>
                <a
                  v-for="m in team.members"
                  :key="m.id"
                  :href="activeHref(`/character/${m.id}`)"
                  class="nk-dmate"
                  :title="m.name"
                >
                  <CdnImage class="nk-dmate__av" :src="m.img" :alt="m.name" />
                  <b>{{ m.name }}</b>
                  <span v-if="m.backups.length" class="nk-dmate__alt">
                    <CdnImage v-for="b in m.backups" :key="b.id" :src="b.img" alt="" />
                  </span>
                </a>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  </section>
</template>
