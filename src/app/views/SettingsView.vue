<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { ACCENTS, DEFAULT_ACCENT, getSavedAccent, setAccent, type AccentKey } from '../../lib/theme';
import {
  DEFAULT_TRAILBLAZER_GENDER, getSavedTrailblazerGender, setTrailblazerGender,
  type TrailblazerGender,
} from '../../lib/trailblazer';
import { LOCALES, localizedPath } from '../../lib/i18n/locales';
import { getSavedCwSeason, setSavedCwSeason } from '../../lib/cw-season';
import { loadLocalCurrencyRoles } from '../../services/api';
import { activeLocale } from '../../lib/i18n/active';
import {
  CHARACTER_STYLE_OPTIONS, getSavedCharacterStyle, setCharacterStyle, type CharacterCatalogStyle,
} from '../../lib/catalog-style';

const route = useRoute();
const { t } = useI18n();
const currentLocale = activeLocale();

function chooseLocale(code: string): void {
  if (code === currentLocale) return;
  window.location.assign(localizedPath(code, route.fullPath));
}

const current = ref<AccentKey>(getSavedAccent());

function choose(key: AccentKey): void {
  setAccent(key);
  current.value = key;
}

type SwatchKey = AccentKey;
interface SwatchSection {
  id: string;
  idx: string;
  title: string;
  listboxLabel: string;
  items: ReadonlyArray<{ key: SwatchKey; label: string; swatch: readonly [string, string, string] }>;
  currentValue: () => SwatchKey;
  onChoose: (key: SwatchKey) => void;
  defaultKey: SwatchKey;
  defaultHintText: string;
}

const accentSections: SwatchSection[] = [
  {
    id: 'accent-title', idx: '01', title: t('settings.accentTitle'), listboxLabel: t('settings.accentListbox'),
    items: ACCENTS.map((a) => ({ ...a, label: t(a.labelKey) })),
    currentValue: () => current.value,
    onChoose: choose,
    defaultKey: DEFAULT_ACCENT, defaultHintText: t('settings.accentDefaultHint'),
  },
];

const GENDER_OPTIONS: ReadonlyArray<{ key: TrailblazerGender; label: string; icon: string }> = [
  { key: 'female', label: t('settings.genderFemale'), icon: '♀' },
  { key: 'male', label: t('settings.genderMale'), icon: '♂' },
];

const currentGender = ref<TrailblazerGender>(getSavedTrailblazerGender());

function chooseGender(gender: TrailblazerGender): void {
  setTrailblazerGender(gender);
  currentGender.value = gender;
}

const currentSeason = ref<number | null>(getSavedCwSeason());
const seasonOptions = ref<number[]>([]);
void loadLocalCurrencyRoles()
  .then(({ roles, season }) => {
    const ids = new Set<number>();
    if (season?.id != null) ids.add(season.id);
    for (const r of roles) for (const s of r.season_ids || []) ids.add(s);
    seasonOptions.value = [...ids].sort((a, b) => a - b);
  })
  .catch(() => {});

function chooseSeason(s: number | null): void {
  setSavedCwSeason(s);
  currentSeason.value = s;
}

const currentStyle = ref<CharacterCatalogStyle>(getSavedCharacterStyle());

function chooseStyle(style: CharacterCatalogStyle): void {
  setCharacterStyle(style);
  currentStyle.value = style;
}

const activeProfile = computed(() => {
  const a = ACCENTS.find((x) => x.key === current.value) ?? ACCENTS[0];
  return { ...a, label: t(a.labelKey) };
});

const CHECK_PATH = 'M5 12.5l4.5 4.5L19 7.5';
</script>

<template>
  <div class="nk-settings">
    <header class="nk-settings__head">
      <div class="nk-settings__head-copy">
        <p class="nk-settings__kicker">{{ t('settings.kicker') }}</p>
        <h1>{{ t('settings.title') }}</h1>
        <p class="nk-settings__desc">{{ t('settings.desc') }}</p>
      </div>
      <div class="nk-settings__tag" :aria-label="t('settings.currentThemeTag')">
        <span class="nk-settings__tag-label">{{ t('settings.currentThemeLabel') }}</span>
        <span class="nk-settings__tag-name">{{ activeProfile.label }}</span>
        <span class="nk-settings__tag-row">
          <span class="nk-settings__tag-swatch" v-for="(c, i) in activeProfile.swatch" :key="i" :style="{ background: c }" aria-hidden="true"></span>
          <span class="nk-settings__tag-hex">{{ activeProfile.swatch[1] }}</span>
        </span>
      </div>
    </header>

    <section
      v-for="sec in accentSections"
      :key="sec.id"
      class="nk-settings__section"
      :aria-labelledby="sec.id"
    >
      <h2 :id="sec.id" class="nk-title">
        <span class="nk-title__idx">{{ sec.idx }}</span>
        {{ sec.title }}
      </h2>
      <div class="nk-settings__grid" role="listbox" :aria-label="sec.listboxLabel">
        <button
          v-for="a in sec.items"
          :key="a.key"
          type="button"
          class="nk-swatch"
          :class="{ 'nk-swatch--on': sec.currentValue() === a.key }"
          :aria-pressed="sec.currentValue() === a.key"
          @click="sec.onChoose(a.key)"
        >
          <span class="nk-swatch__plate" :style="{ '--sw-a': a.swatch[0], '--sw-b': a.swatch[1], '--sw-c': a.swatch[2] }" aria-hidden="true">
            <span class="nk-swatch__badge">
              <svg viewBox="0 0 24 24" fill="none">
                <path :d="CHECK_PATH" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </span>
          </span>
          <span class="nk-swatch__meta">
            <span class="nk-swatch__name">{{ a.label }}</span>
            <span class="nk-swatch__hex">{{ a.swatch[1] }}</span>
          </span>
        </button>
      </div>
      <p v-if="sec.currentValue() === sec.defaultKey" class="nk-settings__hint">{{ sec.defaultHintText }}</p>
    </section>

    <section class="nk-settings__section" aria-labelledby="trailblazer-title">
      <h2 id="trailblazer-title" class="nk-title">
        <span class="nk-title__idx">02</span>
        {{ t('settings.trailblazerTitle') }}
      </h2>
      <div class="nk-seg" role="listbox" :aria-label="t('settings.trailblazerListbox')">
        <button
          v-for="g in GENDER_OPTIONS"
          :key="g.key"
          type="button"
          class="nk-seg__opt"
          :class="{ 'nk-seg__opt--on': currentGender === g.key }"
          :aria-pressed="currentGender === g.key"
          @click="chooseGender(g.key)"
        >
          <span class="nk-seg__symbol" aria-hidden="true">{{ g.icon }}</span>
          <span class="nk-seg__copy">
            <span class="nk-seg__cn">{{ g.label }}</span>
            <span class="nk-seg__en">{{ g.key.toUpperCase() }} TRAILBLAZER</span>
          </span>
          <span class="nk-seg__mark" aria-hidden="true"></span>
        </button>
      </div>
      <p class="nk-settings__hint">{{ t('settings.genderHint') }}<template v-if="currentGender === DEFAULT_TRAILBLAZER_GENDER">{{ t('settings.genderDefaultHint') }}</template></p>
    </section>

    <section class="nk-settings__section" aria-labelledby="locale-title">
      <h2 id="locale-title" class="nk-title">
        <span class="nk-title__idx">03</span>
        {{ t('settings.languageTitle') }}
      </h2>
      <div class="nk-lang" role="listbox" :aria-label="t('settings.languageListbox')">
        <button
          v-for="l in LOCALES"
          :key="l.code"
          type="button"
          class="nk-lang__opt"
          :class="{ 'nk-lang__opt--on': l.code === currentLocale }"
          :aria-pressed="l.code === currentLocale"
          :lang="l.culture"
          @click="chooseLocale(l.code)"
        >
          <span class="nk-lang__native">{{ l.native }}</span>
          <span class="nk-lang__code">{{ l.culture }}</span>
        </button>
      </div>
      <p class="nk-settings__hint">{{ t('settings.languageHint') }}</p>
    </section>

    <section class="nk-settings__section" aria-labelledby="season-title">
      <h2 id="season-title" class="nk-title">
        <span class="nk-title__idx">04</span>
        {{ t('settings.seasonTitle') }}
      </h2>
      <div class="nk-lang" role="listbox" :aria-label="t('settings.seasonListbox')">
        <button
          type="button"
          class="nk-lang__opt"
          :class="{ 'nk-lang__opt--on': currentSeason === null }"
          :aria-pressed="currentSeason === null"
          @click="chooseSeason(null)"
        >
          <span class="nk-lang__native">{{ t('settings.seasonFollow') }}</span>
        </button>
        <button
          v-for="s in seasonOptions"
          :key="s"
          type="button"
          class="nk-lang__opt"
          :class="{ 'nk-lang__opt--on': currentSeason === s }"
          :aria-pressed="currentSeason === s"
          @click="chooseSeason(s)"
        >
          <span class="nk-lang__native">{{ t('settings.seasonOptN', { n: s }) }}</span>
        </button>
      </div>
      <p class="nk-settings__hint">{{ t('settings.seasonHint') }}</p>
    </section>

    <section class="nk-settings__section" aria-labelledby="style-title">
      <h2 id="style-title" class="nk-title">
        <span class="nk-title__idx">05</span>
        {{ t('settings.styleTitle') }}
      </h2>
      <div class="nk-seg" role="listbox" :aria-label="t('settings.styleTitle')">
        <button
          v-for="opt in CHARACTER_STYLE_OPTIONS"
          :key="opt.key"
          type="button"
          class="nk-seg__opt"
          :class="{ 'nk-seg__opt--on': currentStyle === opt.key }"
          :aria-pressed="currentStyle === opt.key"
          @click="chooseStyle(opt.key)"
        >
          <span class="nk-seg__copy">
            <span class="nk-seg__cn">{{ t(opt.labelKey) }}</span>
            <span class="nk-seg__en">{{ opt.key.toUpperCase() }}</span>
          </span>
          <span class="nk-seg__mark" aria-hidden="true"></span>
        </button>
      </div>
      <p class="nk-settings__hint">{{ t('settings.styleDesc') }}</p>
    </section>
  </div>
</template>

<style scoped>
.nk-settings {
  padding: 24px;
  font-family: var(--font-body);
  color: var(--text);
}

.nk-settings__head {
  max-width: 1480px;
  margin-bottom: 30px;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}
.nk-settings__kicker {
  margin: 0 0 8px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: var(--font-hud);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.22em;
  color: var(--metric-val);
  text-transform: uppercase;
}
.nk-settings__kicker::before {
  content: '';
  width: 14px;
  height: 1px;
  background: color-mix(in srgb, var(--th-400) 85%, transparent);
}
.nk-settings__head h1 {
  margin: 0 0 8px;
  font-family: var(--font-hud);
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--text-bright);
}
.nk-settings__desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text2);
}
.nk-settings__tag {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 16px;
  min-width: 208px;
  background: var(--nk-sheet-item-bg);
  border: 1px solid var(--nk-sheet-item-border);
  border-radius: var(--nk-radius-card);
}
.nk-settings__tag-label {
  font-family: var(--font-hud);
  font-size: 0.55rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: var(--text3);
}
.nk-settings__tag-name {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-bright);
  letter-spacing: 0.02em;
}
.nk-settings__tag-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.nk-settings__tag-swatch {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.22);
}
.nk-settings__tag-hex {
  font-family: var(--font-hud);
  font-size: 0.58rem;
  letter-spacing: 0.06em;
  color: var(--text3);
}

.nk-settings__section { max-width: 1480px; }
.nk-settings__section + .nk-settings__section { margin-top: 34px; }
.nk-settings__section .nk-title { margin-bottom: 16px; }

.nk-settings__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 16px;
}
.nk-swatch {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  text-align: left;
  font-family: inherit;
  color: var(--text);
  background: color-mix(in srgb, var(--bg) 55%, transparent);
  border: 1px solid var(--line-1);
  border-radius: var(--nk-radius-card);
  cursor: pointer;
  transition: border-color 0.18s var(--nk-ease-out), background 0.18s var(--nk-ease-out);
}
.nk-swatch:hover {
  border-color: var(--line-2);
  background: color-mix(in srgb, var(--primary) 6%, transparent);
}
.nk-swatch:active { transform: scale(0.985); }
.nk-swatch--on {
  border-color: var(--nk-shell-active-border);
  background: color-mix(in srgb, var(--primary) 12%, transparent);
}
.nk-swatch__plate {
  position: relative;
  height: 56px;
  border-radius: 8px;
  overflow: hidden;
  background: linear-gradient(90deg, var(--sw-a) 0%, var(--sw-b) 45%, var(--sw-c) 100%);
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--blk-900) 30%, transparent),
    inset 0 1px 0 rgba(255, 255, 255, 0.16);
  transition: filter 0.18s ease, transform 0.18s var(--nk-ease-out);
}
.nk-swatch__plate::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.2) 0%, rgba(255, 255, 255, 0.04) 38%, transparent 62%);
  pointer-events: none;
}
.nk-swatch:hover .nk-swatch__plate { filter: brightness(1.07); }
.nk-swatch:active .nk-swatch__plate { transform: scale(0.98); }
.nk-swatch__badge {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1;
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: color-mix(in srgb, var(--blk-800) 80%, transparent);
  border: 1px solid color-mix(in srgb, var(--text-bright) 36%, transparent);
  color: var(--metric-val);
  opacity: 0;
  transform: scale(0.6);
  transition: opacity 0.2s var(--nk-ease-out), transform 0.24s var(--nk-ease-spring);
}
.nk-swatch--on .nk-swatch__badge {
  opacity: 1;
  transform: scale(1);
}
.nk-swatch__badge svg { width: 12px; height: 12px; }
.nk-swatch__badge path {
  stroke-dasharray: 24;
  stroke-dashoffset: 24;
  transition: stroke-dashoffset 0.3s var(--nk-ease-out) 0.04s;
}
.nk-swatch--on .nk-swatch__badge path { stroke-dashoffset: 0; }
.nk-swatch__meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.nk-swatch__name { font-size: 14px; font-weight: 600; }
.nk-swatch__hex {
  font-family: var(--font-hud);
  font-size: 0.58rem;
  letter-spacing: 0.04em;
  color: var(--text3);
  transition: color 0.18s;
}
.nk-swatch--on .nk-swatch__hex { color: color-mix(in srgb, var(--metric-val) 80%, transparent); }

.nk-seg {
  display: grid;
  grid-template-columns: 1fr 1fr;
  max-width: 560px;
  border: 1px solid var(--nk-sheet-item-border);
  border-radius: var(--nk-radius-card);
  overflow: hidden;
  background: var(--nk-sheet-item-bg);
}
.nk-seg__opt {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  background: transparent;
  border: none;
  color: var(--text2);
  transition: background 0.18s, color 0.18s;
}
.nk-seg__opt + .nk-seg__opt { border-left: 1px solid var(--nk-sheet-item-border); }
@media (max-width: 767px) {
  .nk-seg { grid-template-columns: 1fr; max-width: none; }
  .nk-seg__opt + .nk-seg__opt { border-left: none; border-top: 1px solid var(--nk-sheet-item-border); }
}
.nk-seg__opt:hover { background: var(--nk-shell-hover); color: var(--text); }
.nk-seg__opt--on { background: var(--nk-shell-active-bg); color: var(--metric-val); }
.nk-seg__opt--on::before {
  content: '';
  position: absolute;
  left: -1px;
  top: 50%;
  transform: translateY(-50%);
  width: 2px;
  height: 62%;
  border-radius: 1px;
  background: var(--primary);
}
.nk-seg__symbol {
  flex: none;
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-size: 15px;
  background: color-mix(in srgb, var(--primary) 8%, transparent);
  color: var(--text3);
  transition: background 0.18s, color 0.18s;
}
.nk-seg__opt--on .nk-seg__symbol {
  background: color-mix(in srgb, var(--primary) 16%, transparent);
  color: var(--metric-val);
}
.nk-seg__copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.nk-seg__cn { font-size: 14px; font-weight: 600; white-space: nowrap; }
.nk-seg__en {
  font-family: var(--font-hud);
  font-size: 0.52rem;
  letter-spacing: 0.14em;
  color: var(--text3);
  white-space: nowrap;
}
.nk-seg__mark {
  margin-left: auto;
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--text3);
  opacity: 0.45;
  transition: opacity 0.18s, background 0.18s;
}
.nk-seg__opt--on .nk-seg__mark { background: var(--primary); opacity: 1; }

.nk-settings__hint {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 14px 0 0;
  font-size: 12px;
  color: var(--text3);
  line-height: 1.6;
}
.nk-settings__hint::before {
  content: '';
  flex: none;
  width: 3px;
  height: 12px;
  border-radius: 1.5px;
  background: color-mix(in srgb, var(--primary) 70%, transparent);
}

.nk-lang {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
  gap: 10px;
  max-width: 1480px;
}
.nk-lang__opt {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: flex-start;
  padding: 12px 14px;
  text-align: left;
  font-family: inherit;
  color: var(--text);
  background: var(--nk-sheet-item-bg);
  border: 1px solid var(--nk-sheet-item-border);
  border-radius: var(--nk-radius-card);
  cursor: pointer;
  transition: border-color 0.18s var(--nk-ease-out), background 0.18s var(--nk-ease-out);
}
.nk-lang__opt:hover {
  border-color: var(--line-2);
  background: color-mix(in srgb, var(--primary) 6%, transparent);
}
.nk-lang__opt--on {
  border-color: var(--nk-shell-active-border);
  background: color-mix(in srgb, var(--primary) 12%, transparent);
}
.nk-lang__native {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-bright);
}
.nk-lang__opt--on .nk-lang__native { color: var(--metric-val); }
.nk-lang__code {
  font-family: var(--font-hud);
  font-size: 0.55rem;
  letter-spacing: 0.12em;
  color: var(--text3);
  text-transform: uppercase;
}

</style>